import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { runStatsPrivacyLintGuard } from "../shared/privacy-lint.ts";
import { isIanaTimezone, isRfc3339, SOURCE_IDS, validateScannerEnvelope, type ScannerEnvelopeV1 } from "../shared/stats-schema.ts";
import { createScanProgress, parseProgressLine, type ScanProgressReporter } from "./progress.ts";

export class CliError extends Error {
  constructor(message: string, readonly exitCode: 1 | 2 = 2) {
    super(message);
  }
}

export function parseFlags(
  argv: string[],
  valueFlags: readonly string[],
  repeatableFlags: readonly string[] = [],
  switches: readonly string[] = [],
): Map<string, string[]> {
  if (argv.some((arg) => arg === "--exclude-cwd" || arg.startsWith("--exclude-cwd="))) {
    throw new CliError("Флаг --exclude-cwd удалён. VibeRecap больше не исключает проекты при сканировании.");
  }

  const flags = new Map<string, string[]>();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]!;
    if (!token.startsWith("--")) throw new CliError("Позиционные аргументы не поддерживаются.");
    const separator = token.indexOf("=");
    const name = token.slice(2, separator === -1 ? undefined : separator);
    const isSwitch = switches.includes(name);
    if (!isSwitch && !valueFlags.includes(name)) {
      throw new CliError("Неизвестный флаг. Список флагов доступен через --help.");
    }
    if (flags.has(name) && !repeatableFlags.includes(name)) {
      throw new CliError(`Флаг --${name} можно указать только один раз.`);
    }
    if (isSwitch) {
      if (separator !== -1) throw new CliError(`Флаг --${name} не принимает значение.`);
      flags.set(name, []);
      continue;
    }
    const value = separator === -1 ? argv[++index] : token.slice(separator + 1);
    if (!value?.trim() || (separator === -1 && value.startsWith("--"))) {
      throw new CliError(`Для флага --${name} требуется значение.`);
    }
    const values = flags.get(name) ?? [];
    values.push(value);
    flags.set(name, values);
  }
  return flags;
}

const CODEX_LOG_SUBDIRS = ["sessions", "archived_sessions"];
const ROOT_FLAGS = ["codex-home", "sessions-dir", "extra-sessions-dir"] as const;
type RootFlag = (typeof ROOT_FLAGS)[number];

function isDirectory(file: string): boolean {
  return fs.statSync(file, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

function resolveRoot(value: string, flag: RootFlag): string {
  if (value.includes(",")) throw new CliError(`Путь для --${flag} не может содержать запятую.`);
  if (value !== value.trim()) throw new CliError(`Путь для --${flag} не может начинаться или заканчиваться пробелом.`);
  let resolved: string;
  try {
    resolved = fs.realpathSync(value);
    if (!isDirectory(resolved)) throw new Error();
    fs.accessSync(resolved, fs.constants.R_OK | fs.constants.X_OK);
    if (flag !== "codex-home" && CODEX_LOG_SUBDIRS.some(
      (name) => isDirectory(path.join(resolved, name)),
    )) {
      throw new CliError(`Для --${flag} нужен каталог журналов. Для домашнего каталога Codex используйте --codex-home.`);
    }
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError(`Для --${flag} укажите существующий доступный каталог.`);
  }
  if (resolved.includes(",")) throw new CliError(`Канонический путь для --${flag} не может содержать запятую.`);
  if (resolved !== resolved.trim()) {
    throw new CliError(`Канонический путь для --${flag} не может начинаться или заканчиваться пробелом.`);
  }
  return resolved;
}

function inheritedHomes(env: NodeJS.ProcessEnv): string[] {
  const userHome = env.HOME || env.USERPROFILE ||
    (env.HOMEDRIVE && env.HOMEPATH ? env.HOMEDRIVE + env.HOMEPATH : os.homedir());
  const configured = (env.CODEX_HOME ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
  const homes = configured.length ? configured : [path.join(userHome, ".codex")];
  const resolved = new Set<string>();
  for (const home of homes) {
    const directory = home === "~" || home.startsWith("~/") ? path.join(userHome, home.slice(2)) : home;
    try {
      const canonical = fs.realpathSync(directory);
      if (isDirectory(canonical)) resolved.add(canonical);
    } catch {
      // Implicit roots remain the scanner's responsibility.
    }
  }
  return [...resolved];
}

function homeScanRoots(home: string): string[] {
  const children = CODEX_LOG_SUBDIRS.flatMap((name) => {
    const candidate = path.join(home, name);
    try {
      return isDirectory(candidate) ? [fs.realpathSync(candidate)] : [];
    } catch {
      return [];
    }
  });
  return children.length ? children : [home];
}

function containsDirectory(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return relative !== "" && relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function areSplitHomeRoots(first: string, second: string): boolean {
  const names = [path.basename(first), path.basename(second)];
  return path.dirname(first) === path.dirname(second) &&
    names.includes("sessions") && names.includes("archived_sessions");
}

function validateRoots(flags: Map<string, string[]>, env: NodeJS.ProcessEnv): string[] {
  if (flags.has("codex-home") && flags.has("sessions-dir")) {
    throw new CliError("Флаги --codex-home и --sessions-dir несовместимы.");
  }

  const homes = [...new Set(flags.get("codex-home")?.map((value) => resolveRoot(value, "codex-home")))];
  const sessions = [...new Set(flags.get("sessions-dir")?.map((value) => resolveRoot(value, "sessions-dir")))];
  const requestedExtras = [...new Set(flags.get("extra-sessions-dir")?.map(
    (value) => resolveRoot(value, "extra-sessions-dir"),
  ))];
  const selectedHomes = homes.length || sessions.length || !requestedExtras.length ? homes : inheritedHomes(env);
  // When a canonical direct root is already the base, preserve its existing dedupe scope.
  const baseRoots = new Set([...selectedHomes, ...sessions]);
  const extras = requestedExtras.filter((root) => !baseRoots.has(root));
  const roots = [
    ...selectedHomes.map((root) => ({ root, direct: false, scanRoots: homeScanRoots(root) })),
    ...[...sessions, ...extras].map((root) => ({ root, direct: true, scanRoots: [root] })),
  ];
  for (let index = 0; index < roots.length; index += 1) {
    const first = roots[index]!;
    for (const second of roots.slice(index + 1)) {
      if (
        containsDirectory(first.root, second.root) ||
        containsDirectory(second.root, first.root) ||
        (first.direct && second.direct && areSplitHomeRoots(first.root, second.root)) ||
        first.scanRoots.some((a) => second.scanRoots.some(
          (b) => a === b || containsDirectory(a, b) || containsDirectory(b, a),
        ))
      ) {
        throw new CliError("Каталоги Codex пересекаются. Для sessions и archived_sessions одного дома передайте общий родитель через --codex-home.");
      }
    }
  }

  return [
    ...homes.flatMap((root) => ["--codex-home", root]),
    ...sessions.flatMap((root) => ["--sessions-dir", root]),
    ...extras.flatMap((root) => ["--extra-sessions-dir", root]),
  ];
}

export function parseScannerArgs(
  argv: string[],
  env: NodeJS.ProcessEnv = process.env,
  defaultSource: "codex" | "all" = "codex",
): { outputDir?: string; forceUnlock: boolean; scannerArgs: string[] } {
  const flags = parseFlags(
    argv,
    ["source", "period", "timezone", "now", "output-dir", ...ROOT_FLAGS],
    ["source", ...ROOT_FLAGS],
    ["no-enrich", "force-unlock"],
  );
  const sources = [...new Set((flags.get("source") ?? [defaultSource]).flatMap(
    (value) => value.split(",").map((source) => source.trim()),
  ))];
  if (
    sources.some((source) => source !== "all" && !SOURCE_IDS.some((id) => id === source)) ||
    (sources.includes("all") && sources.length > 1)
  ) {
    throw new CliError(`Некорректный --source. Укажите all или идентификаторы через запятую: ${SOURCE_IDS.join(", ")}.`);
  }
  if (ROOT_FLAGS.some((flag) => flags.has(flag)) && !sources.includes("codex") && !sources.includes("all")) {
    throw new CliError("Флаги каталогов Codex требуют --source codex или all.");
  }
  const period = flags.get("period")?.[0] ?? "auto";
  if (!/^(?:auto|last-365d|all|[0-9]{4})$/.test(period) || period === "0000") {
    throw new CliError("Некорректный --period. Используйте auto, YYYY, last-365d или all.");
  }
  const timezone = flags.get("timezone")?.[0];
  if (timezone !== undefined && !isIanaTimezone(timezone)) {
    throw new CliError("Для --timezone требуется часовой пояс IANA, например Europe/Moscow.");
  }
  const now = flags.get("now")?.[0];
  if (now !== undefined && !isRfc3339(now)) {
    throw new CliError("Для --now требуется дата и время RFC3339 с часовым поясом.");
  }
  return {
    outputDir: flags.get("output-dir")?.[0],
    forceUnlock: flags.has("force-unlock"),
    scannerArgs: [
      "--source", sources.join(","), "--period", period,
      ...(timezone === undefined ? [] : ["--timezone", timezone]),
      ...(now === undefined ? [] : ["--now", now]),
      ...validateRoots(flags, env),
      ...(flags.has("no-enrich") ? ["--no-enrich"] : []),
    ],
  };
}

export interface ScannerPackageSpec {
  readonly pkg: string;
  readonly bin: string;
  readonly os: NodeJS.Platform;
  readonly cpu: string;
  readonly libc?: "glibc";
  readonly targetTriple: string;
}

export const SCANNER_PACKAGE_BY_PLATFORM: Readonly<Record<string, ScannerPackageSpec>> = {
  "darwin-arm64": {
    pkg: "@badmoonz/viberecap-scanner-darwin-arm64",
    bin: "bin/viberecap-scanner",
    os: "darwin",
    cpu: "arm64",
    targetTriple: "aarch64-apple-darwin",
  },
  "darwin-x64": {
    pkg: "@badmoonz/viberecap-scanner-darwin-x64",
    bin: "bin/viberecap-scanner",
    os: "darwin",
    cpu: "x64",
    targetTriple: "x86_64-apple-darwin",
  },
  "linux-x64": {
    pkg: "@badmoonz/viberecap-scanner-linux-x64-gnu",
    bin: "bin/viberecap-scanner",
    os: "linux",
    cpu: "x64",
    libc: "glibc",
    targetTriple: "x86_64-unknown-linux-gnu",
  },
  "linux-arm64": {
    pkg: "@badmoonz/viberecap-scanner-linux-arm64-gnu",
    bin: "bin/viberecap-scanner",
    os: "linux",
    cpu: "arm64",
    libc: "glibc",
    targetTriple: "aarch64-unknown-linux-gnu",
  },
  "win32-x64": {
    pkg: "@badmoonz/viberecap-scanner-win32-x64-msvc",
    bin: "bin/viberecap-scanner.exe",
    os: "win32",
    cpu: "x64",
    targetTriple: "x86_64-pc-windows-msvc",
  },
};

function isExecutable(file: string): boolean {
  try {
    fs.accessSync(file, fs.constants.X_OK);
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

function isLinuxMusl(): boolean {
  if (process.platform !== "linux") return false;
  try {
    const report = process.report?.getReport?.() as { header?: { glibcVersionRuntime?: string } } | undefined;
    return report?.header !== undefined && !report.header.glibcVersionRuntime;
  } catch {
    return false;
  }
}

function resolveOptionalScannerBin(repoRoot: string, spec: ScannerPackageSpec): string | undefined {
  try {
    const requireFromRoot = createRequire(path.join(repoRoot, "package.json"));
    const resolved = requireFromRoot.resolve(`${spec.pkg}/${spec.bin}`);
    return isExecutable(resolved) ? resolved : undefined;
  } catch {
    return undefined;
  }
}

export function resolveScannerBin(
  repoRoot: string,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): string {
  const override = env.VIBERECAP_SCANNER_BIN;
  if (override !== undefined) {
    if (override.trim() && isExecutable(path.resolve(override))) return path.resolve(override);
    throw new CliError("VIBERECAP_SCANNER_BIN должен указывать на существующий исполняемый файл.", 1);
  }

  const key = `${platform}-${arch}`;
  const spec = SCANNER_PACKAGE_BY_PLATFORM[key];
  const suffix = platform === "win32" ? ".exe" : "";
  const optionalBinary = spec ? resolveOptionalScannerBin(repoRoot, spec) : undefined;
  const binary = optionalBinary ?? [
    path.join(repoRoot, "prebuilt", "bin", `viberecap-scanner-${platform}-${arch}${suffix}`),
    path.join(repoRoot, "scanner", "target", "release", `viberecap-scanner${suffix}`),
    path.join(repoRoot, "scanner", "target", "debug", `viberecap-scanner${suffix}`),
  ].find(isExecutable);

  if (!binary) {
    const sourceDocs = "https://github.com/Badmoonz/VibeRecap#build-from-source";
    if (!spec) {
      throw new CliError(
        `Prebuilt viberecap-scanner is not published for ${key}. Build from source (npm run build:scanner) or set VIBERECAP_SCANNER_BIN. See ${sourceDocs}`,
        1,
      );
    }
    if (platform === "linux" && isLinuxMusl()) {
      throw new CliError(
        `Prebuilt Linux scanner (${spec.pkg}) requires glibc (musl/Alpine is not supported yet). Build from source (npm run build:scanner) or set VIBERECAP_SCANNER_BIN. See ${sourceDocs}`,
        1,
      );
    }
    throw new CliError(
      `Не найден viberecap-scanner (${spec.pkg}). Если ставили с --omit=optional, переустановите без этого флага, либо соберите через npm run build:scanner / задайте VIBERECAP_SCANNER_BIN. Подробнее: ${sourceDocs}`,
      1,
    );
  }
  return binary;
}

const SCANNER_DIAGNOSTICS = new Map<string, { exitCode: 1 | 2; message: string }>([
  ["VIBERECAP_ERR:invalid_args", { exitCode: 2, message: "Сканер отклонил аргументы. Проверьте параметры команды." }],
  ["VIBERECAP_ERR:invalid_path", { exitCode: 2, message: "Сканер не может открыть указанный каталог Codex." }],
  ["VIBERECAP_ERR:source_read_failed", { exitCode: 1, message: "Сканер не смог прочитать данные выбранных источников." }],
  ["VIBERECAP_ERR:safe_int_overflow", { exitCode: 1, message: "Значение в статистике превышает допустимый диапазон целых чисел." }],
  ["VIBERECAP_ERR:internal", { exitCode: 1, message: "Внутренняя ошибка viberecap-scanner." }],
]);

export async function runScanner(
  repoRoot: string,
  scannerArgs: string[],
  env: NodeJS.ProcessEnv = process.env,
  options?: { progress?: boolean | ScanProgressReporter },
): Promise<ScannerEnvelopeV1> {
  const binary = resolveScannerBin(repoRoot, env);
  const reporter = options?.progress === true
    ? createScanProgress({ env })
    : options?.progress || undefined;
  const childEnv: NodeJS.ProcessEnv = { ...env };
  if (reporter && childEnv.VIBERECAP_PROGRESS === undefined) {
    childEnv.VIBERECAP_PROGRESS = "1";
  }

  let stdout: Buffer;
  reporter?.start();
  try {
    stdout = await new Promise<Buffer>((resolve, reject) => {
      const child = spawn(binary, scannerArgs, { env: childEnv, stdio: ["ignore", "pipe", "pipe"] });
      const chunks: Buffer[] = [];
      const diagnosticMessages = new Map<number, string>();
      child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
      createInterface({ input: child.stderr, crlfDelay: Infinity }).on("line", (line) => {
        const progressEvent = parseProgressLine(line);
        if (progressEvent) {
          reporter?.update(progressEvent);
          return;
        }
        const diagnostic = SCANNER_DIAGNOSTICS.get(line);
        if (diagnostic) diagnosticMessages.set(diagnostic.exitCode, diagnostic.message);
      });
      child.on("error", () => reject(new CliError("Не удалось запустить viberecap-scanner.", 1)));
      child.on("close", (code) => {
        if (code === 0) resolve(Buffer.concat(chunks));
        else if (code === null) reject(new CliError("viberecap-scanner был прерван.", 1));
        else {
          const message = diagnosticMessages.get(code) ?? (code === 2
            ? "viberecap-scanner отклонил аргументы (код 2)."
            : `Ошибка выполнения viberecap-scanner (код ${code}).`);
          reject(new CliError(message, code === 2 ? 2 : 1));
        }
      });
    });
  } catch (error) {
    reporter?.finish(false);
    throw error;
  }
  reporter?.finish(true);

  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(stdout));
  } catch {
    throw new CliError("viberecap-scanner должен вернуть один корректный JSON-объект в UTF-8.", 1);
  }

  const [issue] = validateScannerEnvelope(value);
  if (issue) throw new CliError(`Некорректный ответ viberecap-scanner. ${issue.field}: ${issue.message}`, 1);
  return value as ScannerEnvelopeV1;
}

function existingRegularFile(file: string): boolean {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return false;
  if (!stat.isFile()) throw new Error();
  return true;
}

function tryCreatePublishLock(file: string): boolean {
  const temporary = `${file}.${process.pid}.${randomUUID()}`;
  const fd = fs.openSync(temporary, "wx", 0o600);
  try {
    try {
      fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, createdAtMs: Date.now() }));
    } finally {
      fs.closeSync(fd);
    }
    try {
      fs.linkSync(temporary, file);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
      throw error;
    }
  } finally {
    fs.unlinkSync(temporary);
  }
}

function publishLockState(file: string): "missing" | "occupied" | "stale" | "legacy-empty" {
  let lock: unknown;
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > 1024) return "occupied";
    const contents = fs.readFileSync(file, "utf8");
    if (stat.size === 0 && contents === "") return "legacy-empty";
    lock = JSON.parse(contents);
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "occupied";
  }
  if (!lock || typeof lock !== "object" || !("pid" in lock) || !("createdAtMs" in lock)) return "occupied";
  const { pid, createdAtMs } = lock;
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0 || pid > 0x7fffffff ||
    typeof createdAtMs !== "number" || !Number.isSafeInteger(createdAtMs) || createdAtMs <= 0) {
    return "occupied";
  }
  try {
    process.kill(pid, 0);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ESRCH") return "stale";
  }
  return "occupied";
}

function acquirePublishLock(file: string, forceUnlock: boolean): void {
  const mayRemove = (state: ReturnType<typeof publishLockState>) =>
    state === "stale" || (forceUnlock && state === "legacy-empty");
  if (tryCreatePublishLock(file)) return;
  const state = publishLockState(file);
  if (state === "missing" && tryCreatePublishLock(file)) return;
  if (state === "legacy-empty" && !forceUnlock) {
    throw new CliError(
      "Найдена пустая блокировка от старой версии VibeRecap. Убедитесь, что старые процессы parse завершены, " +
      "и повторите parse с флагом --force-unlock.",
      1,
    );
  }
  if (!mayRemove(state)) throw new Error("Publication lock is occupied");

  // Serialize stale-lock removal so a competing parse cannot unlink a new writer's lock.
  const recovery = `${file}.recover`;
  acquirePublishLock(recovery, forceUnlock);
  try {
    if (mayRemove(publishLockState(file))) fs.unlinkSync(file);
    if (!tryCreatePublishLock(file)) throw new Error("Publication lock is occupied");
  } finally {
    fs.unlinkSync(recovery);
  }
}

export function writeParseOutputs(
  outputDir: string,
  envelope: ScannerEnvelopeV1,
  { forceUnlock = false }: { forceUnlock?: boolean } = {},
): { statsPath: string } {
  const [issue] = validateScannerEnvelope(envelope);
  if (issue) throw new CliError(`Некорректная статистика. ${issue.field}: ${issue.message}`, 1);

  const [violation] = runStatsPrivacyLintGuard(envelope.stats, envelope.blocklist);
  if (violation) {
    throw new CliError(`Privacy Lint Guard: [${violation.field}] ${violation.reason}.`, 1);
  }

  const statsPath = path.join(outputDir, "stats.json");
  const blocklistPath = path.join(outputDir, ".lint-blocklist.json");
  const lockFile = path.join(outputDir, ".parse-publish.lock");

  try {
    fs.mkdirSync(outputDir, { recursive: true, mode: 0o700 });
    acquirePublishLock(lockFile, forceUnlock);
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError("Каталог вывода недоступен или занят другой публикацией.", 1);
  }

  let stagingDir: string | undefined;
  try {
    existingRegularFile(statsPath);
    const hasBlocklist = existingRegularFile(blocklistPath);
    stagingDir = fs.mkdtempSync(path.join(outputDir, ".parse-stage-"));
    const stagedStats = path.join(stagingDir, "stats.json");
    const stagedBlocklist = path.join(stagingDir, ".lint-blocklist.json");
    const backup = path.join(stagingDir, "previous-blocklist.json");
    fs.writeFileSync(stagedStats, `${JSON.stringify(envelope.stats, null, 2)}\n`, { mode: 0o600 });
    fs.writeFileSync(stagedBlocklist, `${JSON.stringify(envelope.blocklist, null, 2)}\n`, { mode: 0o600 });
    if (hasBlocklist) fs.copyFileSync(blocklistPath, backup);

    fs.renameSync(stagedBlocklist, blocklistPath);
    try {
      fs.renameSync(stagedStats, statsPath);
    } catch (error) {
      if (hasBlocklist) fs.renameSync(backup, blocklistPath);
      else fs.unlinkSync(blocklistPath);
      throw error;
    }
    return { statsPath };
  } catch {
    throw new CliError("Не удалось опубликовать пару stats.json и .lint-blocklist.json.", 1);
  } finally {
    try {
      if (stagingDir) fs.rmSync(stagingDir, { recursive: true, force: true });
    } finally {
      fs.unlinkSync(lockFile);
    }
  }
}
