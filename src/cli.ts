import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildStandaloneHtml, preparePublicPayload } from "./builder/build-html.ts";
import { generateDefaultRecapConfig } from "./builder/default-recap.ts";
import { CliError, parseFlags, parseScannerArgs, runScanner, writeParseOutputs } from "./parser/index.ts";
import { isBuiltinLocale, normalizeLocale, selectLocale } from "./shared/locale.ts";
import { runStatsPrivacyLintGuard } from "./shared/privacy-lint.ts";
import { VALID_SLIDE_TYPES, type RecapConfig } from "./shared/recap-schema.ts";
import {
  deriveMetrics,
  validateStatsReport,
  validateStatsAndBlocklist,
  type LintBlocklist,
  type StatsReportV3,
} from "./shared/stats-schema.ts";

const REPO_ROOT = fileURLToPath(new URL("../", import.meta.url));
const DEFAULT_OUTPUT_DIRNAME = "viberecap-output";

const HELP = `VibeRecap CLI — personal coding-agent recap (100% local, zero network)

Quick start (one command: parse all detected agents -> init-recap -> build):
  npx @badmoonz/viberecap [--period auto|YYYY|last-365d|all] [--source all|codex|id1,id2]
                          [--locale <bcp47>] [--output-dir <dir>] [--out <path>]

Commands:
  parse [--source codex|all|id1,id2] [--period auto|YYYY|last-365d|all]
        [--timezone <IANA>] [--now <RFC3339>] [--no-enrich] [--force-unlock]
        [--codex-home <dir> | --sessions-dir <dir>] [--extra-sessions-dir <dir>]
  init-recap [--locale <tag>] [--force]
  validate
  build [--out <path>] [--locale <tag>]
  skill [--reference]
  --version

Default --output-dir is ./${DEFAULT_OUTPUT_DIRNAME} in your current directory.
Existing recap.json files keep their saved meta.locale and authored edits.`;

function readPackageVersion(): string {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8")) as { version?: unknown };
    return typeof pkg.version === "string" ? pkg.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function readJsonFile(filePath: string): unknown {
  let content: Buffer;
  try {
    content = fs.readFileSync(filePath);
  } catch {
    const file = path.basename(filePath);
    if (file === ".lint-blocklist.json") {
      throw new Error("Не удалось прочитать обязательный файл .lint-blocklist.json. Повторите parse.");
    }
    throw new Error(`Не удалось прочитать ${file}.`);
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(content));
  } catch {
    throw new Error(`Некорректный JSON в ${path.basename(filePath)}.`);
  }
}

function outputDirectory(value: string | undefined): { dir: string; isDefault: boolean } {
  if (value !== undefined) {
    return { dir: path.resolve(value), isDefault: false };
  }
  return { dir: path.resolve(process.cwd(), DEFAULT_OUTPUT_DIRNAME), isDefault: true };
}

function ensurePrivateDefaultOutputDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") {
    try {
      fs.chmodSync(dir, 0o700);
    } catch {
      // Ignore chmod failures on restricted filesystems.
    }
  }
  const gitignorePath = path.join(dir, ".gitignore");
  if (!fs.existsSync(gitignorePath)) {
    try {
      fs.writeFileSync(gitignorePath, "*\n", { mode: 0o600 });
    } catch {
      // Non-fatal if directory is read-only.
    }
  }
}

function readParseOutputs(outputDir: string): { stats: StatsReportV3; blocklist: LintBlocklist } {
  const stats = readJsonFile(path.join(outputDir, "stats.json"));
  const [statsIssue] = validateStatsReport(stats, outputDir);
  if (statsIssue) throw new Error(statsIssue.message);
  const blocklist = readJsonFile(path.join(outputDir, ".lint-blocklist.json"));
  const [pairIssue] = validateStatsAndBlocklist(stats, blocklist);
  if (pairIssue) throw new Error(`[${pairIssue.field}] ${pairIssue.message}`);
  const pair = { stats: stats as StatsReportV3, blocklist: blocklist as LintBlocklist };
  const [violation] = runStatsPrivacyLintGuard(pair.stats, pair.blocklist);
  if (violation) throw new Error(`Privacy Lint Guard: [${violation.field}] ${violation.reason}.`);
  return pair;
}

async function cmdParse(
  argv: string[],
  defaultSource: "codex" | "all" = "codex",
): Promise<{ code: number; empty: boolean; outputDir: string; periodLabel: string }> {
  const { outputDir, forceUnlock, scannerArgs } = parseScannerArgs(argv, process.env, defaultSource);
  const target = outputDirectory(outputDir);
  const envelope = await runScanner(REPO_ROOT, scannerArgs, process.env, { progress: true });
  if (target.isDefault) ensurePrivateDefaultOutputDir(target.dir);
  writeParseOutputs(target.dir, envelope, { forceUnlock });

  const { stats } = envelope;
  const { periodLabel, reportedSessionsLabel, metrics } = deriveMetrics(stats);
  console.log(`Статистика сохранена в ${path.join(target.dir, "stats.json")} (generationId: ${stats.generationId}).`);
  console.log(`Период: ${periodLabel} (${stats.period.startDate}…${stats.period.endDate}, ${stats.timezone}).`);
  if (stats.period.empty) {
    console.log(`За период ${periodLabel} нет данных об использовании токенов. Попробуйте --period all.`);
  } else {
    console.log(`Активных дней: ${metrics.activeDays} · ${reportedSessionsLabel}: ${metrics.reportedSessions} · Токенов: ${metrics.totalTokensFormatted}`);
  }
  const { readErrorsCount, malformedLinesCount, skippedFilesCount } = stats.diagnostics;
  if (readErrorsCount || malformedLinesCount || skippedFilesCount) {
    console.warn(`Чтение источников: ошибок — ${readErrorsCount}, повреждённых строк — ${malformedLinesCount}, пропущено файлов — ${skippedFilesCount}.`);
  }
  return { code: 0, empty: stats.period.empty, outputDir: target.dir, periodLabel };
}

function writeRecapConfig(recapPath: string, recap: RecapConfig): void {
  try {
    fs.writeFileSync(recapPath, `${JSON.stringify(recap, null, 2)}\n`, { mode: 0o600 });
  } catch {
    throw new Error("Не удалось записать recap.json.");
  }
}

function requestedLocale(flags: Map<string, string[]>): string | undefined {
  const tag = flags.get("locale")?.[0];
  if (tag === undefined) return;
  const locale = normalizeLocale(tag);
  if (!locale) throw new CliError("Укажите действительный языковой тег BCP 47 в --locale, например en, ru или pt-BR.");
  return locale;
}

function savedLocale(recapPath: string): string | undefined {
  try {
    const saved = readJsonFile(recapPath) as Partial<RecapConfig> | null;
    const locale = saved?.meta?.locale;
    return typeof locale === "string" ? normalizeLocale(locale) : undefined;
  } catch {
    // Force can regenerate an unreadable or malformed config using the normal locale priority.
    return undefined;
  }
}

function writeDefaultRecapConfig(recapPath: string, stats: StatsReportV3, locale: string): void {
  writeRecapConfig(recapPath, generateDefaultRecapConfig(stats, locale));
  if (!isBuiltinLocale(locale)) {
    console.warn("Для этой локали создана английская заготовка. Переведите сценарий и заполните весь словарь uiLabels перед validate и build.");
  }
}

function cmdInitRecap(flags: Map<string, string[]>): number {
  const explicitLocale = requestedLocale(flags);
  const { dir: outputDir } = outputDirectory(flags.get("output-dir")?.[0]);
  const { stats } = readParseOutputs(outputDir);
  const recapPath = path.join(outputDir, "recap.json");
  if (stats.period.empty) {
    throw new Error("Невозможно создать recap.json: за выбранный период нет данных об использовании токенов.");
  }
  if (fs.existsSync(recapPath) && !flags.has("force")) {
    console.log("recap.json уже существует. Для перезаписи авторских правок используйте --force.");
    return 0;
  }
  const locale = explicitLocale ?? (flags.has("force") ? savedLocale(recapPath) : undefined) ?? selectLocale(process.env);
  writeDefaultRecapConfig(recapPath, stats, locale);
  console.log("Базовый конфиг сохранён в recap.json.");
  return 0;
}

async function cmdValidateOrBuild(command: "validate" | "build", flags: Map<string, string[]>): Promise<number> {
  const explicitLocale = requestedLocale(flags);
  const { dir: outputDir } = outputDirectory(flags.get("output-dir")?.[0]);
  const { stats, blocklist } = readParseOutputs(outputDir);
  const recapPath = path.join(outputDir, "recap.json");

  if (stats.period.empty) {
    throw new Error("За выбранный период нет данных об использовании токенов для recap.");
  }
  if (command === "build" && !fs.existsSync(recapPath)) {
    writeDefaultRecapConfig(recapPath, stats, explicitLocale ?? selectLocale(process.env));
  }

  const recap = readJsonFile(recapPath) as RecapConfig;
  const prep = preparePublicPayload(stats, recap, blocklist);
  if (!prep.payload) {
    for (const issue of prep.validationIssues) {
      const index = /^slides\[(\d+)\]/.exec(issue.field)?.[1];
      const type = index !== undefined && Array.isArray(recap?.slides)
        ? recap.slides[Number(index)]?.type
        : undefined;
      const card = type && VALID_SLIDE_TYPES.includes(type) ? `карточка ${type} · ` : "";
      console.error(`[${card}${issue.field}] ${issue.message}`);
    }
    if (prep.validationIssues.length > 0) {
      if (recap?.meta?.generatedBy === "init-recap") {
        console.error(
          "Файл recap.json сохранён. Если шаблон не редактировали, обновите его командой " +
          "npx @badmoonz/viberecap init-recap --force (или node prebuilt/cli.mjs init-recap --force). " +
          "При использовании --output-dir укажите тот же каталог.",
        );
      } else {
        console.error("Файл recap.json сохранён. Исправьте указанные поля под текущую статистику.");
      }
    }
    for (const issue of prep.privacyViolations) console.error(`Privacy Lint Guard: [${issue.field}] ${issue.reason}`);
    return 1;
  }
  for (const warning of prep.warnings) console.warn(`Предупреждение: ${warning}`);

  const { slides } = prep.payload;
  const totalSec = slides.reduce((sum, slide) => sum + slide.durationSec, 0);
  if (command === "validate") {
    console.log(`recap.json прошёл проверку формата и приватности (${slides.length} слайдов, ${totalSec} с).`);
    return 0;
  }

  const outHtmlPath = path.resolve(flags.get("out")?.[0] ?? path.join(outputDir, "recap.html"));
  const built = await buildStandaloneHtml({ repoRoot: REPO_ROOT, payload: prep.payload, outHtmlPath });
  console.log(`Готово: ${built.outHtmlPath} (${Math.round(built.bytes / 1024)} КБ, ${slides.length} слайдов, ${totalSec} с).`);
  console.log("Откройте файл в Chrome, Edge или Safari для просмотра и экспорта MP4, PNG или ZIP.");
  console.log("Делитесь только recap.html или экспортированным видео/PNG (не пересылайте .lint-blocklist.json).");
  return 0;
}

function cmdSkill(flags: Map<string, string[]>): number {
  const skillDir = path.join(REPO_ROOT, ".agents", "skills", "recap");
  const skillPath = path.join(skillDir, "SKILL.md");
  const writersRoomPath = path.join(skillDir, "references", "writers-room.md");
  const refPath = path.join(skillDir, "references", "REFERENCE.md");
  if (!fs.existsSync(skillPath)) {
    throw new Error("Не удалось найти встроенный файл скилла SKILL.md.");
  }
  const skillText = fs.readFileSync(skillPath, "utf8").trimEnd();
  if (flags.has("reference")) {
    if (!fs.existsSync(refPath)) {
      throw new Error("Не удалось найти справочник скилла references/REFERENCE.md.");
    }
    const sections = [skillText];
    if (fs.existsSync(writersRoomPath)) {
      sections.push(fs.readFileSync(writersRoomPath, "utf8").trimEnd());
    }
    sections.push(fs.readFileSync(refPath, "utf8").trimEnd());
    console.log(sections.join("\n\n---\n\n"));
    return 0;
  }
  console.log(skillText);
  if (fs.existsSync(refPath)) {
    console.log(`\n<!-- For the Writers Room templates and full metric/uiLabels reference, run: npx @badmoonz/viberecap skill --reference -->`);
  }
  return 0;
}

function splitOneShotArgs(argv: string[]): { parseArgv: string[]; buildFlags: Map<string, string[]> } {
  const combined = parseFlags(
    argv,
    ["source", "period", "timezone", "now", "output-dir", "codex-home", "sessions-dir", "extra-sessions-dir", "locale", "out"],
    ["source", "codex-home", "sessions-dir", "extra-sessions-dir"],
    ["no-enrich", "force-unlock"],
  );
  // Validate --locale upfront before touching disk or launching scanner.
  requestedLocale(combined);

  const parseArgv: string[] = [];
  const parseOnlyValueFlags = ["source", "period", "timezone", "now", "output-dir", "codex-home", "sessions-dir", "extra-sessions-dir"];
  for (const name of parseOnlyValueFlags) {
    for (const value of combined.get(name) ?? []) {
      parseArgv.push(`--${name}`, value);
    }
  }
  for (const flag of ["no-enrich", "force-unlock"]) {
    if (combined.has(flag)) parseArgv.push(`--${flag}`);
  }

  const buildFlags = new Map<string, string[]>();
  for (const name of ["output-dir", "out", "locale"]) {
    const values = combined.get(name);
    if (values) buildFlags.set(name, values);
  }
  return { parseArgv, buildFlags };
}

async function cmdOneShot(argv: string[]): Promise<number> {
  const { parseArgv, buildFlags } = splitOneShotArgs(argv);
  const parsed = await cmdParse(parseArgv, "all");
  if (parsed.empty) {
    return 1;
  }
  return cmdValidateOrBuild("build", buildFlags);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const [command, ...rest] = args;
  try {
    if (command === "--help" || command === "-h" || (rest.length === 1 && (rest[0] === "--help" || rest[0] === "-h"))) {
      console.log(HELP);
      return;
    }
    if (command === "--version" || command === "-v") {
      console.log(readPackageVersion());
      return;
    }
    if (command === undefined || command.startsWith("--")) {
      process.exitCode = await cmdOneShot(args);
      return;
    }
    switch (command) {
      case "parse":
        process.exitCode = (await cmdParse(rest, "codex")).code;
        break;
      case "init-recap":
        process.exitCode = cmdInitRecap(parseFlags(rest, ["output-dir", "locale"], [], ["force"]));
        break;
      case "validate":
      case "build":
        process.exitCode = await cmdValidateOrBuild(
          command, parseFlags(rest, command === "build" ? ["output-dir", "out", "locale"] : ["output-dir"]),
        );
        break;
      case "skill":
        process.exitCode = cmdSkill(parseFlags(rest, [], [], ["reference"]));
        break;
      default:
        throw new CliError("Неизвестная команда. Список команд доступен через --help.");
    }
  } catch (error) {
    const message = error instanceof Error && !("code" in error)
      ? error.message
      : "Не удалось выполнить команду.";
    console.error(`Ошибка: ${message}`);
    process.exitCode = error instanceof CliError ? error.exitCode : 1;
  }
}

void main();
