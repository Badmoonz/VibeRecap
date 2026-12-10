export type ScanProgressEvent =
  | { phase: "usage_days" | "usage_sessions"; done: number; total: number; source: string }
  | { phase: "codex_enrich"; done: number; total: number }
  | { phase: "finalize" };

export interface ProgressStream {
  isTTY?: boolean;
  write(chunk: string): boolean;
}

export interface ScanProgressReporter {
  start(): void;
  update(event: ScanProgressEvent): void;
  finish(ok: boolean): void;
}

const PROGRESS_PREFIX = "VIBERECAP_PROGRESS:";
const SOURCE_PATTERN = /^[a-z0-9_+-]+$/;
const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

function parseNonNegInt(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}

export function parseProgressLine(line: string): ScanProgressEvent | null {
  if (!line.startsWith(PROGRESS_PREFIX)) return null;
  const fields = new Map<string, string>();
  for (const part of line.slice(PROGRESS_PREFIX.length).split(",")) {
    const eq = part.indexOf("=");
    if (eq <= 0) return null;
    fields.set(part.slice(0, eq), part.slice(eq + 1));
  }
  const phase = fields.get("phase");
  if (phase === "finalize") return { phase: "finalize" };
  if (phase === "codex_enrich") {
    const done = parseNonNegInt(fields.get("done"));
    const total = parseNonNegInt(fields.get("total"));
    if (done === null || total === null) return null;
    return { phase: "codex_enrich", done, total };
  }
  if (phase === "usage_days" || phase === "usage_sessions") {
    const done = parseNonNegInt(fields.get("done"));
    const total = parseNonNegInt(fields.get("total"));
    const source = fields.get("source");
    if (done === null || total === null || !source || !SOURCE_PATTERN.test(source)) return null;
    return { phase, done, total, source };
  }
  return null;
}

function formatElapsed(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}m ${String(rem).padStart(2, "0")}s`;
}

function renderBar(done: number, total: number, width = 20): string {
  if (total <= 0) return `[${"░".repeat(width)}]`;
  const ratio = Math.max(0, Math.min(1, done / total));
  const filled = Math.round(ratio * width);
  return `[${"█".repeat(filled)}${"░".repeat(width - filled)}]`;
}

function formatEventBody(event: ScanProgressEvent | null): string {
  if (!event) return "Scanning local agent logs…";
  switch (event.phase) {
    case "usage_days": {
      const idx = Math.min(event.total, event.done + (event.done < event.total ? 1 : 0));
      const count = event.total > 1 ? ` (${idx}/${event.total})` : "";
      return `[1/3] Scanning usage: ${event.source}${count}`;
    }
    case "usage_sessions": {
      const idx = Math.min(event.total, event.done + (event.done < event.total ? 1 : 0));
      const count = event.total > 1 ? ` (${idx}/${event.total})` : "";
      return `[2/3] Scanning sessions: ${event.source}${count}`;
    }
    case "codex_enrich": {
      const pct = event.total > 0 ? Math.min(100, Math.round((event.done / event.total) * 100)) : 0;
      const doneStr = event.done.toLocaleString("en-US");
      const totalStr = event.total.toLocaleString("en-US");
      return `[3/3] Analyzing Codex logs ${renderBar(event.done, event.total)} ${pct}% (${doneStr}/${totalStr})`;
    }
    case "finalize":
      return "Finalizing stats…";
  }
}

export function createScanProgress(options?: {
  stream?: ProgressStream;
  env?: NodeJS.ProcessEnv;
  now?: () => number;
  nonTtyDelayMs?: number;
  nonTtyHeartbeatMs?: number;
}): ScanProgressReporter {
  const stream = options?.stream ?? process.stderr;
  const env = options?.env ?? process.env;
  if (env.VIBERECAP_PROGRESS === "0") {
    return { start() {}, update() {}, finish() {} };
  }

  const now = options?.now ?? (() => Date.now());
  const isTTY = Boolean(stream.isTTY);
  const nonTtyDelayMs = options?.nonTtyDelayMs ?? 1500;
  const nonTtyHeartbeatMs = options?.nonTtyHeartbeatMs ?? 15_000;

  let startedAt = now();
  let frame = 0;
  let current: ScanProgressEvent | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let rendered = false;
  let stopped = false;

  // Non-TTY deduplication state
  let lastNonTtyAt = 0;
  let lastNonTtyPhase: string | null = null;
  let lastCodexBucket = -1;

  const drawTty = () => {
    if (stopped) return;
    const glyph = SPINNER_FRAMES[frame % SPINNER_FRAMES.length]!;
    frame += 1;
    const elapsed = formatElapsed(now() - startedAt);
    stream.write(`\r\x1b[2K${glyph} ${formatEventBody(current)} · ${elapsed}`);
    rendered = true;
  };

  const emitNonTty = (force = false) => {
    if (stopped) return;
    const t = now();
    const elapsedMs = t - startedAt;
    if (!force && elapsedMs < nonTtyDelayMs) return;

    const elapsed = formatElapsed(elapsedMs);
    if (current?.phase === "codex_enrich" && current.total > 0) {
      const pct = Math.min(100, Math.floor((current.done / current.total) * 100));
      const bucket = Math.floor(pct / 25);
      const phaseChanged = lastNonTtyPhase !== "codex_enrich";
      const heartbeatDue = lastNonTtyAt > 0 && t - lastNonTtyAt >= nonTtyHeartbeatMs;
      if (force || phaseChanged || bucket > lastCodexBucket || heartbeatDue) {
        lastNonTtyPhase = "codex_enrich";
        lastCodexBucket = Math.max(lastCodexBucket, bucket);
        lastNonTtyAt = t;
        rendered = true;
        stream.write(`[viberecap] ${formatEventBody(current)} · ${elapsed}\n`);
      }
      return;
    }

    const phaseKey = current
      ? current.phase === "usage_days" || current.phase === "usage_sessions"
        ? `${current.phase}:${current.source}`
        : current.phase
      : "start";
    const phaseChanged = phaseKey !== lastNonTtyPhase;
    const heartbeatDue = lastNonTtyAt === 0 || t - lastNonTtyAt >= nonTtyHeartbeatMs;
    if (force || (phaseChanged && (current?.phase !== "usage_days" && current?.phase !== "usage_sessions" || current.done === 0 || current.source === "codex" || current.source === "claude+opencode")) || heartbeatDue) {
      lastNonTtyPhase = phaseKey;
      lastNonTtyAt = t;
      rendered = true;
      stream.write(`[viberecap] ${formatEventBody(current)} · ${elapsed}\n`);
    }
  };

  return {
    start() {
      startedAt = now();
      if (isTTY) {
        drawTty();
        timer = setInterval(drawTty, 120);
        timer.unref?.();
      } else {
        timer = setInterval(() => emitNonTty(false), Math.min(nonTtyDelayMs, nonTtyHeartbeatMs));
        timer.unref?.();
      }
    },
    update(event) {
      current = event;
      if (isTTY) {
        drawTty();
      } else {
        emitNonTty(false);
      }
    },
    finish(ok) {
      if (stopped) return;
      stopped = true;
      if (timer) {
        clearInterval(timer);
        timer = undefined;
      }
      if (!rendered) return;
      if (isTTY) {
        if (ok) {
          stream.write(`\r\x1b[2K✔ Scan completed in ${formatElapsed(now() - startedAt)}\n`);
        } else {
          stream.write("\r\x1b[2K");
        }
      } else if (ok) {
        stream.write(`[viberecap] Scan completed in ${formatElapsed(now() - startedAt)}\n`);
      }
    },
  };
}
