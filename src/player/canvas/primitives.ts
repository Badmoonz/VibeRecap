import type { DailyActivityPoint, PeriodSummary } from "../../shared/stats-schema.ts";
import type { BackgroundStyle } from "../../shared/recap-schema.ts";
import type { RecapI18n } from "../../shared/i18n.ts";
import { CANVAS_H, CANVAS_W, SAFE_W, type ThemePalette } from "../themes.ts";
import { clamp01, easeOutCubic } from "../timeline.ts";

export const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, "Hiragino Sans", "Yu Gothic", Meiryo, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK JP", "Geeza Pro", "Noto Sans Arabic", sans-serif';
export const FONT_MONO =
  '"SF Mono", ui-monospace, Menlo, Consolas, "Liberation Mono", "Hiragino Sans", "Yu Gothic", Meiryo, "PingFang SC", "Noto Sans CJK JP", "Geeza Pro", "Noto Sans Arabic", monospace';

const graphemeSegmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : undefined;

function graphemes(text: string): string[] {
  return graphemeSegmenter
    ? Array.from(graphemeSegmenter.segment(text), ({ segment }) => segment)
    : Array.from(text);
}

function textAnchor(
  ctx: CanvasRenderingContext2D,
  x: number,
  width: number,
  align: CanvasTextAlign | undefined,
): number {
  ctx.textAlign = align ?? "start";
  return align === undefined && ctx.direction === "rtl" ? x + width : x;
}

export function makeSeededRng(seedHex: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedHex.length; i++) {
    h ^= seedHex.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function fillGlassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  palette: ThemePalette,
  radius = 28,
  highlight = false,
): void {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.lineWidth = highlight ? 2.5 : 1.5;
  ctx.strokeStyle = highlight ? palette.accent : palette.cardBorder;
  ctx.stroke();

  const grad = ctx.createLinearGradient(x, y, x, y + h * 0.4);
  grad.addColorStop(0, "rgba(255,255,255,0.06)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

export function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = "…";
  const chars = graphemes(text);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = chars.slice(0, mid).join("") + ellipsis;
    if (ctx.measureText(candidate).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? chars.slice(0, lo).join("") + ellipsis : ellipsis;
}

export function drawFittedSingleLine(
  ctx: CanvasRenderingContext2D,
  opts: {
    text: string;
    x: number;
    y: number;
    maxWidth: number;
    baseSize: number;
    minSize: number;
    weight?: number | string;
    fontFamily?: string;
    color: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
  },
): { fontSize: number; width: number; bottomY: number } {
  const weight = opts.weight ?? 700;
  const family = opts.fontFamily ?? FONT_SANS;
  let fontSize = opts.baseSize;

  ctx.save();
  while (fontSize > opts.minSize) {
    ctx.font = `${weight} ${fontSize}px ${family}`;
    if (ctx.measureText(opts.text).width <= opts.maxWidth) break;
    fontSize = Math.max(opts.minSize, fontSize - 2);
  }
  ctx.font = `${weight} ${fontSize}px ${family}`;
  const fitted = truncateToWidth(ctx, opts.text, opts.maxWidth);
  const measuredW = ctx.measureText(fitted).width;
  ctx.fillStyle = opts.color;
  ctx.textBaseline = opts.baseline ?? "top";
  ctx.fillText(fitted, textAnchor(ctx, opts.x, opts.maxWidth, opts.align), opts.y);
  ctx.restore();

  return {
    fontSize,
    width: measuredW,
    bottomY: opts.y + fontSize * 1.15,
  };
}

function splitLongToken(
  ctx: CanvasRenderingContext2D,
  token: string,
  maxWidth: number,
): string[] {
  if (ctx.measureText(token).width <= maxWidth) return [token];
  const chars = graphemes(token);
  const parts: string[] = [];
  let cur = "";
  for (const ch of chars) {
    const next = cur + ch;
    if (cur && ctx.measureText(next).width > maxWidth) {
      parts.push(cur);
      cur = ch;
    } else {
      cur = next;
    }
  }
  if (cur) parts.push(cur);
  return parts;
}

export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const rawWords = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of rawWords) {
    const parts = splitLongToken(ctx, word, maxWidth);
    for (const [index, part] of parts.entries()) {
      const separator = current && index === 0 ? " " : "";
      const candidate = current + separator + part;
      if (current && ctx.measureText(candidate).width > maxWidth) {
        lines.push(current);
        current = part;
      } else {
        current = candidate;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function drawAdaptiveWrappedText(
  ctx: CanvasRenderingContext2D,
  opts: {
    text: string;
    x: number;
    y: number;
    maxWidth: number;
    maxLines: number;
    maxHeight?: number;
    baseSize: number;
    minSize: number;
    weight?: number | string;
    fontFamily?: string;
    color: string;
    lineHeightRatio?: number;
    align?: CanvasTextAlign;
  },
): { bottomY: number; linesDrawn: number; fontSize: number } {
  const weight = opts.weight ?? 700;
  const family = opts.fontFamily ?? FONT_SANS;
  const ratio = opts.lineHeightRatio ?? 1.2;
  let fontSize = opts.baseSize;
  let lines: string[] = [];

  ctx.save();
  while (true) {
    ctx.font = `${weight} ${fontSize}px ${family}`;
    lines = wrapTextLines(ctx, opts.text, opts.maxWidth);
    const totalH = lines.length * fontSize * ratio;
    const widthOk = lines.every((l) => ctx.measureText(l).width <= opts.maxWidth + 0.5);
    const heightOk = opts.maxHeight === undefined || totalH <= opts.maxHeight;
    if (lines.length <= opts.maxLines && widthOk && heightOk) break;
    if (fontSize <= opts.minSize) break;
    fontSize = Math.max(opts.minSize, fontSize - 3);
  }

  ctx.font = `${weight} ${fontSize}px ${family}`;
  const maxByHeight =
    opts.maxHeight !== undefined
      ? Math.max(1, Math.floor(opts.maxHeight / (fontSize * ratio)))
      : opts.maxLines;
  const effectiveMaxLines = Math.min(opts.maxLines, maxByHeight);

  if (lines.length > effectiveMaxLines) {
    lines = lines.slice(0, effectiveMaxLines);
    lines[lines.length - 1] = truncateToWidth(ctx, `${lines[lines.length - 1]!}…`, opts.maxWidth);
  } else if (lines.length > 0) {
    lines = lines.map((l) => truncateToWidth(ctx, l, opts.maxWidth));
  }

  ctx.fillStyle = opts.color;
  ctx.textBaseline = "top";
  const x = textAnchor(ctx, opts.x, opts.maxWidth, opts.align);
  const lineH = fontSize * ratio;
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, opts.y + idx * lineH);
  });
  ctx.restore();

  return {
    bottomY: opts.y + lines.length * lineH,
    linesDrawn: lines.length,
    fontSize,
  };
}

export function drawEyebrowPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  palette: ThemePalette,
  maxWidth = SAFE_W,
): number {
  ctx.save();
  ctx.font = `700 22px ${FONT_MONO}`;
  const padX = 22;
  const h = 46;
  const fitted = truncateToWidth(ctx, text, Math.max(40, maxWidth - padX * 2));
  const tw = ctx.measureText(fitted).width;
  const w = Math.min(maxWidth, tw + padX * 2);

  const rtl = ctx.direction === "rtl";
  const pillX = rtl ? x + maxWidth - w : x;
  drawRoundedRectPath(ctx, pillX, y, w, h, 999);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.textAlign = "start";
  ctx.textBaseline = "middle";
  ctx.fillText(fitted, rtl ? pillX + w - padX : pillX + padX, y + h / 2 + 1);
  ctx.restore();
  return y + h;
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  palette: ThemePalette,
  style: BackgroundStyle,
  timeSec: number,
  audioEnergy: number,
  seedHash: string,
  bgImage: HTMLImageElement | null,
): void {
  const pulse = clamp01(audioEnergy);

  const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  if (style === "image" && bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
    const imgRatio = bgImage.naturalWidth / bgImage.naturalHeight;
    const canvasRatio = CANVAS_W / CANVAS_H;
    let dw = CANVAS_W;
    let dh = CANVAS_H;
    let dx = 0;
    let dy = 0;
    if (imgRatio > canvasRatio) {
      dw = CANVAS_H * imgRatio;
      dx = (CANVAS_W - dw) / 2;
    } else {
      dh = CANVAS_W / imgRatio;
      dy = (CANVAS_H - dh) / 2;
    }
    ctx.save();
    ctx.drawImage(bgImage, dx, dy, dw, dh);
    const scrim = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    scrim.addColorStop(0, "rgba(5, 9, 13, 0.74)");
    scrim.addColorStop(0.5, "rgba(5, 9, 13, 0.64)");
    scrim.addColorStop(1, "rgba(5, 9, 13, 0.82)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  }

  ctx.save();
  const r1 = 440 + pulse * 130;
  const ox1 = CANVAS_W * 0.2 + Math.sin(timeSec * 0.35) * 90;
  const oy1 = CANVAS_H * 0.22 + Math.cos(timeSec * 0.28) * 70;
  const g1 = ctx.createRadialGradient(ox1, oy1, 20, ox1, oy1, r1);
  g1.addColorStop(0, `${palette.accent}33`);
  g1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const r2 = 460 + pulse * 110;
  const ox2 = CANVAS_W * 0.82 + Math.cos(timeSec * 0.31) * 80;
  const oy2 = CANVAS_H * 0.78 + Math.sin(timeSec * 0.24) * 80;
  const g2 = ctx.createRadialGradient(ox2, oy2, 20, ox2, oy2, r2);
  g2.addColorStop(0, `${palette.accentAlt}26`);
  g2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();

  if (style === "grid" || style === "image") {
    ctx.save();
    const step = 72;
    const offsetY = (timeSec * 14) % step;
    ctx.strokeStyle = `rgba(255,255,255,${(0.035 + pulse * 0.035).toFixed(3)})`;
    ctx.lineWidth = 1;
    for (let x = 0; x <= CANVAS_W; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
      ctx.stroke();
    }
    for (let y = offsetY; y <= CANVAS_H; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === "waves") {
    ctx.save();
    ctx.lineWidth = 2;
    for (let w = 0; w < 5; w++) {
      ctx.beginPath();
      const baseY = 380 + w * 290;
      ctx.strokeStyle = w % 2 === 0 ? `${palette.accent}28` : `${palette.accentAlt}20`;
      for (let x = 0; x <= CANVAS_W; x += 24) {
        const y =
          baseY +
          Math.sin(x * 0.008 + timeSec * (0.9 + w * 0.15) + w) * (36 + pulse * 28);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === "particles") {
    const rng = makeSeededRng(seedHash);
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const bx = rng() * CANVAS_W;
      const by = rng() * CANVAS_H;
      const speed = 12 + rng() * 26;
      const radius = 2 + rng() * 4 + pulse * 2.5;
      const y = (by - timeSec * speed + CANVAS_H * 10) % CANVAS_H;
      const x = bx + Math.sin(timeSec * 0.8 + i) * 18;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? `${palette.accent}66` : "rgba(255,255,255,0.2)";
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawTravelingDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  palette: ThemePalette,
  glowScale = 1,
): void {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 1, x, y, radius * 4.2 * glowScale);
  g.addColorStop(0, palette.accent);
  g.addColorStop(0.35, `${palette.accent}66`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius * 4.2 * glowScale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function isoToUtcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function utcDateToIso(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

interface HeatmapLayout {
  gridStartMs: number;
  windowStartIso: string;
  windowEndIso: string;
  totalWeeks: number;
  cellSize: number;
  gap: number;
  gridW: number;
  gridH: number;
  labelLeftW: number;
  headerTopH: number;
  totalHeight: number;
  clampedMultiYear: boolean;
  activityMap: Map<string, number>;
  maxTokens: number;
  peakTokenDate: string | null;
}

const heatmapCache = new Map<string, HeatmapLayout>();

export function computeHeatmapLayout(
  period: PeriodSummary,
  dailyActivity: DailyActivityPoint[],
  availTotalW: number,
): HeatmapLayout {
  const activityFingerprint = dailyActivity
    .map((d) => `${d.date}:${d.tokens}`)
    .join(",");
  const cacheKey = `${period.startDate}|${period.endDate}|${period.shortHistory}|${availTotalW}|${activityFingerprint}`;
  const cached = heatmapCache.get(cacheKey);
  if (cached) return cached;

  const activityMap = new Map<string, number>();
  for (const pt of dailyActivity) {
    activityMap.set(pt.date, pt.tokens);
  }

  const pStart = isoToUtcDate(period.startDate);
  const pEnd = isoToUtcDate(period.endDate);
  const rawSpanDays = Math.max(
    1,
    Math.round((pEnd.getTime() - pStart.getTime()) / 86_400_000) + 1,
  );

  let gridStart = new Date(pStart.getTime());
  let gridEnd = new Date(pEnd.getTime());
  let clampedMultiYear = false;

  if (period.shortHistory && rawSpanDays < 140) {
    const activeDates = dailyActivity.map((d) => d.date).sort();
    const anchorEnd =
      activeDates.length > 0 ? isoToUtcDate(activeDates[activeDates.length - 1]!) : pEnd;
    const anchorStart = activeDates.length > 0 ? isoToUtcDate(activeDates[0]!) : pStart;
    const span = Math.round((anchorEnd.getTime() - anchorStart.getTime()) / 86_400_000) + 1;
    const weeksNeeded = Math.min(20, Math.max(8, Math.ceil(span / 7) + 2));
    gridEnd = new Date(anchorEnd.getTime());
    gridStart = new Date(anchorEnd.getTime() - (weeksNeeded * 7 - 1) * 86_400_000);
  }

  // Align gridStart back to Monday and gridEnd forward to Sunday FIRST, then check aligned column count!
  const startDow = (gridStart.getUTCDay() + 6) % 7;
  gridStart = new Date(gridStart.getTime() - startDow * 86_400_000);
  const endDow = (gridEnd.getUTCDay() + 6) % 7;
  gridEnd = new Date(gridEnd.getTime() + (6 - endDow) * 86_400_000);

  let totalDays = Math.round((gridEnd.getTime() - gridStart.getTime()) / 86_400_000) + 1;
  let totalWeeks = Math.max(1, Math.ceil(totalDays / 7));

  // If aligned span exceeds 54 weeks (e.g. multi-year or 378-day boundary), anchor on gridEnd -> 52 aligned weeks (never drops endDate!)
  if (totalWeeks > 54) {
    clampedMultiYear = true;
    totalWeeks = 52;
    gridStart = new Date(gridEnd.getTime() - (totalWeeks * 7 - 1) * 86_400_000);
    totalDays = totalWeeks * 7;
  }

  const windowStartIso = clampedMultiYear ? utcDateToIso(gridStart) : period.startDate;
  const windowEndIso = period.endDate;
  let maxTokens = 0;
  let peakTokenDate: string | null = null;
  for (const { date, tokens } of dailyActivity) {
    if (date >= windowStartIso && date <= windowEndIso && tokens > maxTokens) {
      maxTokens = tokens;
      peakTokenDate = date;
    }
  }

  const labelLeftW = 46;
  const headerTopH = 34;
  const availW = availTotalW - labelLeftW;
  const gap = totalWeeks > 35 ? 3 : 6;
  // Cap cellSize at 28 so compact mode never explodes vertically
  const cellSize = Math.min(
    28,
    Math.max(10, Math.floor((availW - gap * (totalWeeks - 1)) / totalWeeks)),
  );
  const gridW = totalWeeks * cellSize + (totalWeeks - 1) * gap;
  const gridH = 7 * cellSize + 6 * gap;
  const legendH = 36;
  const totalHeight = headerTopH + gridH + legendH;

  const layout: HeatmapLayout = {
    gridStartMs: gridStart.getTime(),
    windowStartIso: clampedMultiYear ? windowStartIso : period.startDate,
    windowEndIso: clampedMultiYear ? windowEndIso : period.endDate,
    totalWeeks,
    cellSize,
    gap,
    gridW,
    gridH,
    labelLeftW,
    headerTopH,
    totalHeight,
    clampedMultiYear,
    activityMap,
    maxTokens,
    peakTokenDate,
  };
  heatmapCache.set(cacheKey, layout);
  return layout;
}

export function drawGithubHeatmap(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    w: number;
    period: PeriodSummary;
    dailyActivity: DailyActivityPoint[];
    peakDate: string | null;
    palette: ThemePalette;
    revealProgress: number;
    timeSec: number;
    i18n: RecapI18n;
  },
): { bottomY: number; peakCellCenter: { x: number; y: number } | null; clampedMultiYear: boolean } {
  const layout = computeHeatmapLayout(opts.period, opts.dailyActivity, opts.w);
  const availW = opts.w - layout.labelLeftW;
  const startX = opts.x + layout.labelLeftW + Math.max(0, Math.floor((availW - layout.gridW) / 2));
  const startY = opts.y + layout.headerTopH;

  ctx.save();
  const baseAlpha = ctx.globalAlpha;
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = opts.palette.muted;
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  for (const row of [0, 2, 4]) {
    const date = new Date(layout.gridStartMs + row * 86_400_000);
    const label = opts.i18n.date(date, { weekday: "short" });
    const cy = startY + row * (layout.cellSize + layout.gap) + layout.cellSize / 2;
    ctx.fillText(label, startX - 10, cy, layout.labelLeftW - 12);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  let lastMonth = -1;
  let lastLabelX = -999;
  for (let w = 0; w < layout.totalWeeks; w++) {
    const colDate = new Date(layout.gridStartMs + w * 7 * 86_400_000);
    const m = colDate.getUTCMonth();
    const cx = startX + w * (layout.cellSize + layout.gap);
    if (m !== lastMonth && cx - lastLabelX >= 56 && cx + 36 <= startX + layout.gridW + 8) {
      const label = opts.i18n.date(colDate, { month: "short" });
      ctx.fillText(label, cx, opts.y, Math.min(52, startX + layout.gridW - cx + 8));
      lastMonth = m;
      lastLabelX = cx;
    }
  }

  let peakCellCenter: { x: number; y: number } | null = null;
  const revealCols = easeOutCubic(clamp01(opts.revealProgress)) * layout.totalWeeks;

  for (let w = 0; w < layout.totalWeeks; w++) {
    const colVis = clamp01(revealCols - w + 1);
    if (colVis <= 0) continue;

    for (let dow = 0; dow < 7; dow++) {
      const dt = new Date(layout.gridStartMs + (w * 7 + dow) * 86_400_000);
      const iso = utcDateToIso(dt);
      if (iso < layout.windowStartIso || iso > layout.windowEndIso) continue;

      const count = layout.activityMap.get(iso) ?? 0;
      let level = 0;
      if (count > 0) {
        const ratio = count / layout.maxTokens;
        if (ratio >= 0.75) level = 4;
        else if (ratio >= 0.45) level = 3;
        else if (ratio >= 0.2) level = 2;
        else level = 1;
      }

      const cx = startX + w * (layout.cellSize + layout.gap);
      const cy = startY + dow * (layout.cellSize + layout.gap);
      const scale = 0.5 + 0.5 * colVis;
      const drawSize = layout.cellSize * scale;
      const offset = (layout.cellSize - drawSize) / 2;

      drawRoundedRectPath(
        ctx,
        cx + offset,
        cy + offset,
        drawSize,
        drawSize,
        Math.max(2, layout.cellSize * 0.22),
      );
      ctx.fillStyle = opts.palette.heatmap[level]!;
      ctx.globalAlpha = baseAlpha * colVis;
      ctx.fill();

      if (opts.peakDate && iso === opts.peakDate) {
        peakCellCenter = { x: cx + layout.cellSize / 2, y: cy + layout.cellSize / 2 };
      }
    }
  }

  ctx.globalAlpha = baseAlpha;

  if (peakCellCenter && opts.revealProgress > 0.55) {
    const pulse = 0.5 + 0.5 * Math.sin(opts.timeSec * 5);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(peakCellCenter.x, peakCellCenter.y, layout.cellSize * 0.72 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Legend strictly inside layout.totalHeight
  const legendY = startY + layout.gridH + 16;
  const sq = 14;
  ctx.font = `500 16px ${FONT_MONO}`;
  ctx.fillStyle = opts.palette.muted;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const more = opts.i18n.t("canvas.rhythm.more");
  const less = opts.i18n.t("canvas.rhythm.less");
  const textMaxW = Math.max(40, (availW - 111) / 2);
  const fittedMore = truncateToWidth(ctx, more, textMaxW);
  const fittedLess = truncateToWidth(ctx, less, textMaxW);
  const moreW = ctx.measureText(fittedMore).width;
  const lessW = ctx.measureText(fittedLess).width;
  const legendTotalW = lessW + 10 + 5 * (sq + 5) + 6 + moreW;
  const lx = Math.max(startX, startX + layout.gridW - legendTotalW);

  ctx.fillText(fittedLess, lx, legendY + sq / 2);
  for (let i = 0; i < 5; i++) {
    drawRoundedRectPath(ctx, lx + lessW + 10 + i * (sq + 5), legendY, sq, sq, 3);
    ctx.fillStyle = opts.palette.heatmap[i]!;
    ctx.fill();
  }
  ctx.fillStyle = opts.palette.muted;
  ctx.fillText(fittedMore, lx + lessW + 10 + 5 * (sq + 5) + 6, legendY + sq / 2);

  ctx.restore();
  return {
    bottomY: opts.y + layout.totalHeight,
    peakCellCenter,
    clampedMultiYear: layout.clampedMultiYear,
  };
}

export function drawHourlyRing24(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    innerR: number;
    maxBarH: number;
    hourlyStarts24: number[];
    palette: ThemePalette;
    revealProgress: number;
    timeSec: number;
    i18n: RecapI18n;
  },
): void {
  const maxVal = Math.max(1, ...opts.hourlyStarts24);
  const progress = easeOutCubic(clamp01(opts.revealProgress));
  const segAngle = (Math.PI * 2) / 24;

  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(opts.cx, opts.cy, opts.innerR - 6, 0, Math.PI * 2);
  ctx.stroke();

  for (let h = 0; h < 24; h++) {
    const val = opts.hourlyStarts24[h] ?? 0;
    if (val === 0) continue;
    const norm = val / maxVal;
    const barH = norm * opts.maxBarH * progress;
    const a0 = -Math.PI / 2 + h * segAngle + 0.04;
    const a1 = -Math.PI / 2 + (h + 1) * segAngle - 0.04;
    const midA = (a0 + a1) / 2;

    const x0 = opts.cx + Math.cos(midA) * opts.innerR;
    const y0 = opts.cy + Math.sin(midA) * opts.innerR;
    const x1 = opts.cx + Math.cos(midA) * (opts.innerR + barH);
    const y1 = opts.cy + Math.sin(midA) * (opts.innerR + barH);

    ctx.strokeStyle =
      norm >= 0.65
        ? opts.palette.accent
        : norm >= 0.25
          ? opts.palette.accentAlt
          : "rgba(255,255,255,0.22)";
    ctx.lineWidth = norm >= 0.65 ? 12 : 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = opts.palette.muted;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const labelR = opts.innerR + opts.maxBarH + 30;
  for (const h of [0, 6, 12, 18]) {
    const angle = -Math.PI / 2 + h * segAngle;
    const txt = opts.i18n.number(h, { minimumIntegerDigits: 2, useGrouping: false });
    ctx.fillText(txt, opts.cx + Math.cos(angle) * labelR, opts.cy + Math.sin(angle) * labelR);
  }

  drawTravelingDot(ctx, opts.cx, opts.cy, 7, opts.palette, 0.8 + 0.15 * Math.sin(opts.timeSec * 3));
  ctx.restore();
}

export function drawSeedOrbits(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  seedHash: string,
  palette: ThemePalette,
  timeSec: number,
): void {
  const rng = makeSeededRng(seedHash);
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const rx = radius * (0.65 + rng() * 0.55);
    const ry = radius * (0.4 + rng() * 0.45);
    const rot = rng() * Math.PI + timeSec * (0.04 * (i % 2 === 0 ? 1 : -1));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = i % 2 === 0 ? `${palette.accent}33` : `${palette.accentAlt}26`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
