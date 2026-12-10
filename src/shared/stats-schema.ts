import {
  createI18n,
  ENGINEERING_TOPIC_KEYS,
  TOOL_CLASS_KEYS,
  type RecapI18n,
  type TextRange,
  type UiLabelKey,
} from "./i18n.ts";
import { isRegisteredSourceLabel } from "./source-labels.ts";
import {
  formatCompactNumber,
  formatCompactionsCount,
  localizedDurationMinutes,
  tokenVolumeDescription,
} from "./template-resolve.ts";

export { formatCompactNumber as formatTokens } from "./template-resolve.ts";

export interface ValidationIssue {
  field: string;
  message: string;
}

type Rule<T> = (value: unknown, field: string) => T;
type ObjectShape = Record<string, Rule<unknown>>;

class InvalidField extends Error {
  constructor(readonly field: string, message: string) {
    super(message);
  }
}

function requireField(condition: boolean, field: string, message: string): asserts condition {
  if (!condition) throw new InvalidField(field, message);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function object<S extends ObjectShape>(shape: S): Rule<{ [K in keyof S]: ReturnType<S[K]> }> {
  return (value, field) => {
    requireField(isObject(value), field, "ожидается объект");
    requireField(
      Object.keys(value).every((key) => Object.hasOwn(shape, key)),
      field,
      "неизвестные поля",
    );
    for (const [key, rule] of Object.entries(shape)) {
      rule(Object.hasOwn(value, key) ? value[key] : undefined, `${field}.${key}`);
    }
    return value as { [K in keyof S]: ReturnType<S[K]> };
  };
}

function array<T>(rule: Rule<T>): Rule<T[]> {
  return (value, field) => {
    requireField(Array.isArray(value), field, "ожидается массив");
    for (let i = 0; i < value.length; i++) rule(value[i], `${field}[${i}]`);
    return value as T[];
  };
}

function nullable<T>(rule: Rule<T>): Rule<T | null> {
  return (value, field) => value === null ? null : rule(value, field);
}

function literal<T extends string | number>(...options: readonly T[]): Rule<T> {
  return (value, field) => {
    requireField(options.some((option) => value === option), field, "недопустимое значение");
    return value as T;
  };
}

function string(value: unknown, field: string): string {
  requireField(typeof value === "string", field, "ожидается строка");
  return value;
}

function nonEmptyString(value: unknown, field: string): string {
  const parsed = string(value, field);
  requireField(parsed.trim() !== "", field, "ожидается непустая строка");
  return parsed;
}

function boolean(value: unknown, field: string): boolean {
  requireField(typeof value === "boolean", field, "ожидается логическое значение");
  return value;
}

function count(value: unknown, field: string): number {
  requireField(
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0,
    field,
    "ожидается неотрицательное целое число не больше Number.MAX_SAFE_INTEGER",
  );
  return value;
}

function percentage(value: unknown, field: string): number {
  const parsed = count(value, field);
  requireField(parsed <= 100, field, "доля вне диапазона 0–100");
  return parsed;
}

function matching(pattern: RegExp, message: string): Rule<string> {
  return (value, field) => {
    const parsed = string(value, field);
    requireField(pattern.test(parsed), field, message);
    return parsed;
  };
}

const generation = matching(/^[0-9a-f]{24}$/, "некорректный generationId");
const seedHash = matching(/^[0-9a-f]{16}$/, "некорректный seedHash");
const month = matching(/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/, "ожидается месяц YYYY-MM");
const quarter = matching(/^(?!0000)\d{4}-Q[1-4]$/, "ожидается квартал YYYY-Q1…Q4");
const dayPattern = /^(?!0000)\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const timestampPattern = /^\d{4}-\d{2}-\d{2}[Tt]([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

function isDate(value: string): boolean {
  if (!dayPattern.test(value)) return false;
  const instant = Date.parse(value);
  return Number.isFinite(instant) && new Date(instant).toISOString().slice(0, 10) === value;
}

function date(value: unknown, field: string): string {
  const parsed = string(value, field);
  requireField(isDate(parsed), field, "ожидается существующая календарная дата YYYY-MM-DD");
  return parsed;
}

export function isRfc3339(value: string): boolean {
  return timestampPattern.test(value) && isDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}

function timestamp(value: unknown, field: string): string {
  const parsed = string(value, field);
  requireField(isRfc3339(parsed), field, "ожидается RFC3339");
  return parsed;
}

export function isIanaTimezone(value: string): boolean {
  if (!value || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("ru", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function timezone(value: unknown, field: string): string {
  const parsed = string(value, field);
  requireField(isIanaTimezone(parsed), field, "ожидается часовой пояс IANA");
  return parsed;
}

export const SOURCE_IDS = [
  "codex", "claude", "opencode", "amp", "droid", "codebuff", "hermes", "pi", "goose",
  "openclaw", "kilo", "copilot", "gemini", "antigravity", "kimi", "qwen", "grok", "zcode",
  "cline", "dsh",
] as const;

export type SourceId = (typeof SOURCE_IDS)[number];
const sourceId = literal(...SOURCE_IDS);
const source = object({
  id: sourceId,
  label: nonEmptyString,
  status: literal("ok", "empty", "absent", "partial", "failed"),
  skippedItems: count,
});

export const VALID_TOOL_CLASSES = [
  "поиск", "чтение", "правка", "терминал", "планирование", "скиллы", "MCP", "агенты", "прочее",
] as const;
const toolClass = literal(...VALID_TOOL_CLASSES);
const engineeringTopic = literal(
  "архитектура и контракты", "отладка и баги", "тестирование", "рефакторинг и ревью",
  "инфраструктура и деплой", "планирование и спеки", "интерфейс и визуал",
  "производительность и нагрузка",
);
const period = object({
  mode: literal("auto", "year", "last-365d", "all"),
  year: nullable(count),
  startDate: date,
  endDate: date,
  spanDays: count,
  shortHistory: boolean,
  empty: boolean,
});
const tokenBreakdown = {
  inputTokens: count,
  outputTokens: count,
  cacheCreationTokens: count,
  cacheReadTokens: count,
  breakdownInconsistent: boolean,
};
const tokenCategories = ["inputTokens", "outputTokens", "cacheCreationTokens", "cacheReadTokens"] as const;
const dailyActivity = object({ date, tokens: count, ...tokenBreakdown });
const monthlyActivity = object({ month, activeDays: count, tokens: count, ...tokenBreakdown });
const compactModel = { model: nonEmptyString, tokens: count };
const model = object({ ...compactModel, ...tokenBreakdown });
const quarterlyModel = object(compactModel);
const quarterlyModels = object({
  quarter,
  totalTokens: count,
  topModel: nullable(string),
  models: array(quarterlyModel),
});
const agent = object({
  id: sourceId,
  label: nonEmptyString,
  tokens: count,
  reportedSessions: count,
  ...tokenBreakdown,
});
const usage = object({
  totalTokens: count,
  ...tokenBreakdown,
  cacheHitRatePct: nullable(percentage),
  reasoningOutputTokens: nullable(count),
  reportedSessions: count,
  activeDays: count,
  longestStreakDays: count,
  longestStreakStart: nullable(date),
  longestStreakEnd: nullable(date),
  modelAttributionStatus: literal("complete", "partial", "inconsistent"),
  unattributedModelTokens: count,
  days: array(dailyActivity),
  months: array(monthlyActivity),
  models: array(model),
  quarterlyModels: array(quarterlyModels),
  agents: array(agent),
});

const namedCount = object({ name: nonEmptyString, calls: count, sessions: count });
const skillCount = object({ name: nonEmptyString, mentions: count, sessions: count });
const toolClassCount = object({ toolClass, calls: count, sessions: count });
const peakDay = object({
  date,
  sessions: count,
  events: count,
  spanMinutes: count,
  timelineClasses: array(toolClass),
  topClass: toolClass,
});

const countsArray = array(count);
function hourHistogram(value: unknown, field: string): number[] {
  const parsed = countsArray(value, field);
  requireField(parsed.length === 24, field, "ожидается 24 счётчика стартов");
  return parsed;
}

const codexBehavior = object({
  source: literal("codex"),
  status: literal("complete", "partial", "disabled", "unavailable"),
  observedFiles: count,
  observedSessions: count,
  totalToolCalls: nullable(count),
  toolCallsWithoutCallId: nullable(count),
  humanPromptsCount: nullable(count),
  compactionsCount: nullable(count),
  politenessCount: nullable(count),
  hourlyStarts24: nullable(hourHistogram),
  toolClassCounts: array(toolClassCount),
  firstMoveClass: nullable(toolClass),
  firstMoveCount: nullable(count),
  firstMoveSessionsTotal: nullable(count),
  signaturePairFrom: nullable(toolClass),
  signaturePairTo: nullable(toolClass),
  signatureSessions: nullable(count),
  topMcpServers: array(namedCount),
  topSkills: array(skillCount),
  engineeringTopics: array(object({ topic: engineeringTopic, sessions: count })),
  peakDay: nullable(peakDay),
});

const statsReport = object({
  schemaVersion: literal(3),
  generationId: generation,
  generatedAt: timestamp,
  timezone,
  period,
  sources: array(source),
  usage,
  codexBehavior: nullable(codexBehavior),
  diagnostics: object({
    readErrorsCount: count,
    malformedLinesCount: count,
    skippedFilesCount: count,
  }),
  seedHash,
});
const lintBlocklist = object({
  schemaVersion: literal(1),
  generationId: generation,
  projectTokens: array(nonEmptyString),
  allowedMcpNames: array(nonEmptyString),
  allowedSkillNames: array(nonEmptyString),
  allowedModelNames: array(nonEmptyString),
});
const scannerEnvelope = object({
  protocolVersion: literal(1),
  stats: parseStats,
  blocklist: lintBlocklist,
});

export type ToolClass = ReturnType<typeof toolClass>;
export type EngineeringTopic = ReturnType<typeof engineeringTopic>;
export type PeriodSummary = ReturnType<typeof period>;
export type TokenBreakdownFields = { [K in keyof typeof tokenBreakdown]: ReturnType<(typeof tokenBreakdown)[K]> };
export type DailyActivityPoint = ReturnType<typeof dailyActivity>;
export type MonthlyActivityPoint = ReturnType<typeof monthlyActivity> & { label: string };
export type ModelShare = ReturnType<typeof model> & { sharePct: number | null };
export type QuarterlyModelBreakdown = Omit<ReturnType<typeof quarterlyModels>, "models"> & {
  label: string;
  models: (ReturnType<typeof quarterlyModel> & { sharePct: number | null })[];
  topModelSharePct: number | null;
};
export type AgentShare = ReturnType<typeof agent> & { sharePct: number | null };
export type NamedCount = ReturnType<typeof namedCount>;
export type SkillCount = ReturnType<typeof skillCount>;
export type ToolClassCount = ReturnType<typeof toolClassCount>;
export type CodexBehavior = ReturnType<typeof codexBehavior>;
export type PeakDaySummary = ReturnType<typeof peakDay> & { label: string; spanFormatted: string };
export type StatsReportV3 = ReturnType<typeof statsReport>;
export type LintBlocklist = ReturnType<typeof lintBlocklist>;
export type ScannerEnvelopeV1 = ReturnType<typeof scannerEnvelope>;

export type MetricValue = string | number | boolean | null;

function inclusiveDays(start: string, end: string): number {
  return (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
}

function roundedPercentage(numerator: bigint, denominator: bigint): number | null {
  return denominator > 0n ? Number((200n * numerator + denominator) / (2n * denominator)) : null;
}

function percentOf(numerator: number, denominator: number): number | null {
  return roundedPercentage(BigInt(numerator), BigInt(denominator));
}

function tokenSum(rows: { tokens: number }[]): bigint {
  return rows.reduce((sum, row) => sum + BigInt(row.tokens), 0n);
}

function validatePeriod(stats: StatsReportV3, field: string): void {
  const { period: p, usage: u } = stats;
  requireField(p.startDate <= p.endDate, field, "даты периода указаны в обратном порядке");

  if (p.mode === "year" || p.mode === "auto") {
    const year = String(p.year).padStart(4, "0");
    requireField(
      p.year !== null && p.year >= 1 && p.year <= 9999 &&
        p.startDate === `${year}-01-01` && p.endDate === `${year}-12-31`,
      field,
      "границы годового периода должны совпадать с указанным годом",
    );
  } else {
    requireField(p.year === null, `${field}.year`, "ожидается null вне годовых периодов");
    if (p.mode === "last-365d") {
      requireField(inclusiveDays(p.startDate, p.endDate) === 365, field, "период должен включать 365 дней");
    }
  }

  const activeDays = u.days.filter(({ tokens }) => tokens > 0);
  const firstDate = activeDays[0]?.date;
  const lastDate = activeDays.at(-1)?.date;
  const spanDays = firstDate && lastDate ? inclusiveDays(firstDate, lastDate) : 0;
  const empty = u.totalTokens === 0 && u.activeDays === 0;
  const shortHistory = !empty && (u.activeDays < 5 || (u.reportedSessions < 5 && spanDays < 30));
  requireField(empty === p.empty, `${field}.empty`, "не соответствует активности по токенам");
  requireField(
    p.mode !== "all" || !empty || u.days.length > 0 || p.startDate === p.endDate,
    field,
    "пустой период полной истории должен охватывать один день",
  );
  requireField(spanDays === p.spanDays, `${field}.spanDays`, "не соответствует охвату активных дней");
  requireField(shortHistory === p.shortHistory, `${field}.shortHistory`, "не соответствует охвату истории");
}

function quarterOfDate(date: string): string {
  return `${date.slice(0, 4)}-Q${Math.ceil(Number(date.slice(5, 7)) / 3)}`;
}

type TokenCategory = (typeof tokenCategories)[number];
type TokenBreakdownTotals = Record<TokenCategory, bigint> & { breakdownInconsistent: boolean };

function emptyBreakdownTotals(): TokenBreakdownTotals {
  return { inputTokens: 0n, outputTokens: 0n, cacheCreationTokens: 0n, cacheReadTokens: 0n, breakdownInconsistent: false };
}

function addBreakdown(
  totals: TokenBreakdownTotals,
  row: TokenBreakdownFields,
): TokenBreakdownTotals {
  for (const key of tokenCategories) totals[key] += BigInt(row[key]);
  totals.breakdownInconsistent ||= row.breakdownInconsistent;
  return totals;
}

function validateBreakdown(row: TokenBreakdownFields, total: number, field: string): void {
  const sum = tokenCategories.reduce((value, key) => value + BigInt(row[key]), 0n);
  requireField(
    sum <= BigInt(total) || row.breakdownInconsistent,
    `${field}.breakdownInconsistent`,
    "при превышении итогового объёма суммой категорий ожидается признак расхождения",
  );
}

function validateBreakdownAggregate(
  row: TokenBreakdownFields,
  expected: TokenBreakdownTotals,
  childLabel: string,
  field: string,
): void {
  for (const key of tokenCategories) {
    requireField(
      BigInt(row[key]) === expected[key],
      `${field}.${key}`,
      `не соответствует сумме токенов категории по ${childLabel}`,
    );
  }
  requireField(
    !expected.breakdownInconsistent || row.breakdownInconsistent,
    `${field}.breakdownInconsistent`,
    `признак расхождения должен сохраняться при суммировании по ${childLabel}`,
  );
}

function validateCalendarAggregates(stats: StatsReportV3, field: string): void {
  const { usage, period } = stats;
  const months = new Map<string, { tokens: bigint; activeDays: number; breakdown: TokenBreakdownTotals }>();
  const quarterTotals = new Map<string, bigint>();
  for (const day of usage.days) {
    const { date, tokens } = day;
    const month = date.slice(0, 7);
    const monthTotal = months.get(month) ?? { tokens: 0n, activeDays: 0, breakdown: emptyBreakdownTotals() };
    monthTotal.tokens += BigInt(tokens);
    if (tokens > 0) monthTotal.activeDays++;
    addBreakdown(monthTotal.breakdown, day);
    months.set(month, monthTotal);
    const quarter = quarterOfDate(date);
    quarterTotals.set(quarter, (quarterTotals.get(quarter) ?? 0n) + BigInt(tokens));
  }

  const periodBreakdown = emptyBreakdownTotals();
  for (const [index, entry] of usage.months.entries()) {
    const prefix = `${field}.months[${index}]`;
    const expected = months.get(entry.month);
    requireField(expected !== undefined, `${prefix}.month`, "ожидается уникальный месяц из дневной статистики");
    requireField(BigInt(entry.tokens) === expected.tokens, `${prefix}.tokens`, "не соответствует сумме токенов по датам месяца");
    requireField(entry.activeDays === expected.activeDays, `${prefix}.activeDays`, "не соответствует числу активных дат месяца");
    validateBreakdownAggregate(entry, expected.breakdown, "дням месяца", prefix);
    validateBreakdown(entry, entry.tokens, prefix);
    addBreakdown(periodBreakdown, entry);
    months.delete(entry.month);
  }
  requireField(months.size === 0, `${field}.months`, "отсутствуют месяцы из дневной статистики");
  validateBreakdownAggregate(usage, periodBreakdown, "месяцам", field);

  const quarters = new Set<string>();
  const firstQuarter = quarterOfDate(period.startDate);
  const lastQuarter = quarterOfDate(period.endDate);
  for (const [index, entry] of usage.quarterlyModels.entries()) {
    const prefix = `${field}.quarterlyModels[${index}]`;
    requireField(!quarters.has(entry.quarter), `${prefix}.quarter`, "ожидается уникальный квартал");
    quarters.add(entry.quarter);
    const expected = quarterTotals.get(entry.quarter);
    // Zero-token days can carry category counts or model attributions.
    requireField(
      expected !== undefined || (entry.models.length > 0 && entry.quarter >= firstQuarter && entry.quarter <= lastQuarter),
      `${prefix}.quarter`,
      "ожидается квартал с дневной статистикой или атрибуцией моделей внутри периода",
    );
    requireField(BigInt(entry.totalTokens) === (expected ?? 0n), `${prefix}.totalTokens`, "не соответствует сумме токенов по датам квартала");
    quarterTotals.delete(entry.quarter);
  }
  requireField(
    [...quarterTotals.values()].every((tokens) => tokens === 0n),
    `${field}.quarterlyModels`,
    "отсутствуют кварталы из дневной статистики",
  );
}

function validateUsage(stats: StatsReportV3, field: string): void {
  const { usage: u, period: p } = stats;
  let previousDate: string | undefined;
  let activeDays = 0;
  for (const [index, day] of u.days.entries()) {
    if (day.tokens > 0) activeDays++;
    requireField(
      day.date >= p.startDate && day.date <= p.endDate &&
        (previousDate === undefined || previousDate < day.date),
      `${field}.days[${index}].date`,
      "дата должна быть уникальной, упорядоченной и лежать в периоде",
    );
    validateBreakdown(day, day.tokens, `${field}.days[${index}]`);
    previousDate = day.date;
  }
  requireField(u.activeDays === activeDays, `${field}.activeDays`, "не соответствует числу активных дат");
  requireField(tokenSum(u.days) === BigInt(u.totalTokens), `${field}.totalTokens`, "не соответствует сумме токенов по датам");
  validateCalendarAggregates(stats, field);
  validateBreakdown(u, u.totalTokens, field);

  requireField(new Set(u.agents.map(({ id }) => id)).size === u.agents.length, `${field}.agents`, "ожидаются уникальные идентификаторы агентов");
  requireField(tokenSum(u.agents) === BigInt(u.totalTokens), `${field}.agents`, "сумма токенов по агентам не соответствует общему объёму");
  const agentSessions = u.agents.reduce((total, agent) => total + BigInt(agent.reportedSessions), 0n);
  requireField(agentSessions === BigInt(u.reportedSessions), `${field}.agents`, "сумма сессий по агентам не соответствует общему числу сессий");
  for (const [index, agent] of u.agents.entries()) {
    validateBreakdown(agent, agent.tokens, `${field}.agents[${index}]`);
  }
  validateBreakdownAggregate(u, u.agents.reduce(addBreakdown, emptyBreakdownTotals()), "агентам", field);

  const start = u.longestStreakStart;
  const end = u.longestStreakEnd;
  requireField(
    u.longestStreakDays === 0
      ? start === null && end === null
      : start !== null && end !== null && start >= p.startDate && end <= p.endDate &&
        inclusiveDays(start, end) === u.longestStreakDays && u.longestStreakDays <= u.activeDays,
    `${field}.longestStreakDays`,
    "не соответствует границам серии активных дней",
  );

  const read = BigInt(u.cacheReadTokens);
  const cacheDenominator = BigInt(u.inputTokens) + BigInt(u.cacheCreationTokens) + read;
  const cacheHitRate = roundedPercentage(read, cacheDenominator);
  requireField(cacheHitRate === u.cacheHitRatePct, `${field}.cacheHitRatePct`, "не соответствует входным токенам");

  for (const [index, model] of u.models.entries()) {
    validateBreakdown(model, model.tokens, `${field}.models[${index}]`);
  }
  requireField(
    u.breakdownInconsistent || !u.models.some(({ breakdownInconsistent }) => breakdownInconsistent),
    `${field}.breakdownInconsistent`,
    "признак расхождения должен сохраняться при наличии расхождений по моделям",
  );
  const missingModelTokens = BigInt(u.totalTokens) - tokenSum(u.models);
  const modelStatus = missingModelTokens > 0n ? "partial" : missingModelTokens < 0n ? "inconsistent" : "complete";
  requireField(modelStatus === u.modelAttributionStatus, `${field}.modelAttributionStatus`, "не соответствует сумме токенов по моделям");
  requireField(
    BigInt(u.unattributedModelTokens) === (missingModelTokens > 0n ? missingModelTokens : 0n),
    `${field}.unattributedModelTokens`,
    "не соответствует объёму токенов без модели",
  );
}

function validateBehavior(stats: StatsReportV3, field: string): void {
  const behavior = stats.codexBehavior;
  const codexRequested = stats.sources.some(({ id }) => id === "codex");
  requireField(codexRequested === (behavior !== null), field, "не соответствует выбору источника Codex");
  if (behavior === null) return;

  const counts = [
    "totalToolCalls", "toolCallsWithoutCallId", "humanPromptsCount", "compactionsCount",
    "politenessCount", "firstMoveCount", "firstMoveSessionsTotal", "signatureSessions",
  ] as const;
  const measured = behavior.status === "complete" || behavior.status === "partial";
  for (const key of counts) {
    requireField(
      measured === (behavior[key] !== null),
      `${field}.${key}`,
      measured ? "ожидается измеренный счётчик" : "ожидается null при отсутствии измерения",
    );
  }
  requireField(
    (behavior.signaturePairFrom === null) === (behavior.signaturePairTo === null),
    field,
    "обе части пары должны присутствовать вместе",
  );
  if (measured) {
    requireField(
      behavior.observedSessions === 0 || behavior.hourlyStarts24 !== null,
      `${field}.hourlyStarts24`,
      "для наблюдавшихся сессий ожидается гистограмма стартов",
    );
    if (behavior.peakDay) {
      requireField(
        behavior.peakDay.date >= stats.period.startDate && behavior.peakDay.date <= stats.period.endDate,
        `${field}.peakDay.date`,
        "дата пика должна лежать в периоде",
      );
    }
    return;
  }
  requireField(
    behavior.observedFiles === 0 && behavior.observedSessions === 0 &&
      behavior.hourlyStarts24 === null && behavior.toolClassCounts.length === 0 &&
      behavior.firstMoveClass === null && behavior.signaturePairFrom === null &&
      behavior.topMcpServers.length === 0 && behavior.topSkills.length === 0 &&
      behavior.engineeringTopics.length === 0 && behavior.peakDay === null,
    field,
    "при отсутствии измерения поведенческие данные должны быть пустыми",
  );
}

function legacyV2ParseHint(stats: Record<string, unknown>, outputDir: string): string {
  const args = ["node", "prebuilt/cli.mjs", "parse"];
  const missing: string[] = [];
  const sources: unknown[] = Array.isArray(stats.sources) ? stats.sources : [];
  const sourceIds = sources.flatMap((entry) => {
    const id = SOURCE_IDS.find((known) => isObject(entry) && entry.id === known);
    return id === undefined ? [] : [id];
  });
  if (sourceIds.length > 0) args.push("--source", [...new Set(sourceIds)].join(","));
  if (sourceIds.length === 0 || sourceIds.length !== sources.length) missing.push("--source");

  const period = isObject(stats.period) ? stats.period : {};
  if (period.mode === "all" || period.mode === "auto" || period.mode === "last-365d") {
    args.push("--period", period.mode);
  } else if (period.mode === "year" && typeof period.year === "number" &&
    Number.isInteger(period.year) && period.year >= 1 && period.year <= 9999) {
    args.push("--period", String(period.year).padStart(4, "0"));
  } else {
    missing.push("--period");
  }

  if (typeof stats.timezone === "string" && /^[A-Za-z0-9_+/-]+$/.test(stats.timezone) && isIanaTimezone(stats.timezone)) {
    args.push("--timezone", stats.timezone);
  } else {
    missing.push("--timezone");
  }

  const quotedOutputDir = process.platform === "win32"
    ? `'${outputDir.replace(/['‘’]/g, "$&$&")}'`
    : `'${outputDir.replace(/'/g, "'\\''")}'`;
  args.push("--output-dir", quotedOutputDir);
  const missingHint = missing.length ? `Проверьте параметры ${missing.join(", ")}, которые не удалось восстановить. ` : "";
  return `Повторите импорт командой\n${args.join(" ")}\n${missingHint}` +
    "v2 не сохранял флаги каталогов Codex. При необходимости добавьте прежние --sessions-dir или --codex-home и --extra-sessions-dir. " +
    "Авторский recap.json сохраняется.";
}

function parseStats(value: unknown, field: string, outputDir?: string): StatsReportV3 {
  if (isObject(value) && (value.schemaVersion === 1 || value.schemaVersion === 2)) {
    const hint = value.schemaVersion === 2 && outputDir !== undefined
      ? legacyV2ParseHint(value, outputDir)
      : "Повторите node prebuilt/cli.mjs parse с нужными --source, --period и --output-dir, при необходимости укажите каталоги Codex. " +
        "Авторский recap.json сохраняется.";
    throw new InvalidField(
      field,
      `Обнаружен устаревший формат stats.json (schemaVersion ${value.schemaVersion}). ${hint}`,
    );
  }
  const stats = statsReport(value, field);
  const sourceIds = new Set(stats.sources.map(({ id }) => id));
  requireField(
    sourceIds.size > 0 && sourceIds.size === stats.sources.length,
    `${field}.sources`,
    "ожидаются уникальные идентификаторы источников",
  );
  requireField(
    stats.usage.agents.every(({ id }) => sourceIds.has(id)),
    `${field}.usage.agents`,
    "агент должен соответствовать выбранному источнику",
  );
  validateUsage(stats, `${field}.usage`);
  validatePeriod(stats, `${field}.period`);
  validateBehavior(stats, `${field}.codexBehavior`);
  return stats;
}

function validateGeneration(stats: StatsReportV3, blocklist: LintBlocklist, field: string): void {
  requireField(
    stats.generationId === blocklist.generationId,
    field,
    "generationId в stats.json и .lint-blocklist.json различаются. Повторите parse.",
  );
}

function validate(check: () => void): ValidationIssue[] {
  try {
    check();
    return [];
  } catch (error) {
    if (!(error instanceof InvalidField)) throw error;
    return [{ field: error.field, message: error.message }];
  }
}

export function validateStatsReport(value: unknown, outputDir?: string): ValidationIssue[] {
  return validate(() => parseStats(value, "stats", outputDir));
}

export function validateStatsAndBlocklist(stats: unknown, blocklist: unknown): ValidationIssue[] {
  return validate(() => {
    const parsedStats = parseStats(stats, "stats");
    const parsedBlocklist = lintBlocklist(blocklist, "blocklist");
    validateGeneration(parsedStats, parsedBlocklist, "blocklist.generationId");
  });
}

export function validateScannerEnvelope(value: unknown): ValidationIssue[] {
  return validate(() => {
    const envelope = scannerEnvelope(value, "envelope");
    validateGeneration(envelope.stats, envelope.blocklist, "envelope.blocklist.generationId");
  });
}

function displayMonth(
  key: string,
  includeYear: boolean,
  month: "short" | "long",
  i18n: RecapI18n,
): string {
  const label = i18n.date(new Date(`${key}-01T00:00:00Z`), {
    month,
    year: includeYear ? "numeric" : undefined,
    timeZone: "UTC",
    calendar: "gregory",
  });
  return i18n.language === "ru" ? label.replace(/\s+г\.$/u, "") : label;
}

export function displayPeriodDetails(p: PeriodSummary, i18n = createI18n("ru")) {
  const yearLabel = (year: number) => i18n.number(year, { useGrouping: false });
  if (p.mode === "last-365d" && p.year === null) return i18n.generated("facts.period.rolling", { days: 365 });
  const startYear = p.startDate.slice(0, 4);
  const endYear = p.endDate.slice(0, 4);
  const start = yearLabel(p.year ?? Number(startYear));
  if (p.year === null && startYear !== endYear) {
    return i18n.generated("facts.period.range", { start, end: yearLabel(Number(endYear)) });
  }
  return { text: start, builtin: true, ranges: [{ start: 0, end: start.length }] };
}

export function displayPeriod(p: PeriodSummary, i18n = createI18n("ru")): string {
  return displayPeriodDetails(p, i18n).text;
}

export interface IntensityProgress {
  earlyPeriodLabel: string;
  recentPeriodLabel: string;
  earlyAvgTokensPerActiveDay: number;
  recentAvgTokensPerActiveDay: number;
  growthMultiplier: number;
  growthPct: number;
  secondHalfSharePct: number | null;
  peakMonth: string;
  peakMonthLabel: string;
  peakMonthTokens: number;
}

function windowTotals(months: MonthlyActivityPoint[]): { days: number; tokens: number } {
  return months.reduce(
    (total, month) => ({ days: total.days + month.activeDays, tokens: total.tokens + month.tokens }),
    { days: 0, tokens: 0 },
  );
}

function monthRange(months: MonthlyActivityPoint[]): string {
  const first = months[0]!.label;
  return months.length === 1 ? first : `${first}–${months.at(-1)!.label}`;
}

function deriveIntensity(
  months: MonthlyActivityPoint[],
  multiYear: boolean,
  showPeriodShares: boolean,
  i18n: RecapI18n,
): IntensityProgress | null {
  const activeMonths = months.filter(({ activeDays, tokens }) => activeDays > 0 && tokens > 0);
  if (activeMonths.length < 2) return null;

  const middle = Math.floor(activeMonths.length / 2);
  const earlyMonths = activeMonths.slice(0, middle);
  const recentMonths = activeMonths.slice(middle);
  const early = windowTotals(earlyMonths);
  const recent = windowTotals(recentMonths);
  const earlyAverage = early.tokens / early.days;
  const recentAverage = recent.tokens / recent.days;
  const multiplier = recentAverage / earlyAverage;
  const peak = activeMonths.reduce((best, month) => month.tokens >= best.tokens ? month : best);

  return {
    earlyPeriodLabel: monthRange(earlyMonths),
    recentPeriodLabel: monthRange(recentMonths),
    earlyAvgTokensPerActiveDay: Math.round(earlyAverage),
    recentAvgTokensPerActiveDay: Math.round(recentAverage),
    growthMultiplier: Math.round(multiplier * 10) / 10,
    growthPct: Math.round((multiplier - 1) * 100),
    secondHalfSharePct: showPeriodShares ? percentOf(recent.tokens, early.tokens + recent.tokens) : null,
    peakMonth: peak.month,
    peakMonthLabel: displayMonth(peak.month, multiYear, "long", i18n),
    peakMonthTokens: peak.tokens,
  };
}

function derivePeakWindow(histogram: number[] | null, i18n: RecapI18n) {
  if (!histogram) return null;
  const total = histogram.reduce((sum, count) => sum + count, 0);
  if (total === 0) return null;

  let bestHour = 0;
  let bestSum = -1;
  for (let hour = 0; hour < histogram.length; hour++) {
    const sum = histogram[hour]! + histogram[(hour + 1) % 24]!;
    if (sum > bestSum) {
      bestHour = hour;
      bestSum = sum;
    }
  }

  if (bestSum / total < 0.15 && total >= 8) {
    return i18n.generated("facts.peakWindow.noSchedule");
  }
  const hourLabel = (hour: number) => i18n.date(new Date((hour % 24) * 3_600_000), {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC",
  });
  return i18n.generated("facts.peakWindow.range", { start: hourLabel(bestHour), end: hourLabel(bestHour + 2) });
}

function localizedList(i18n: RecapI18n, keys: UiLabelKey[]) {
  if (keys.length === 0) return null;
  const label = i18n.generated("facts.list.separator");
  const ranges: TextRange[] = [];
  let text = "";
  for (const [index, key] of keys.entries()) {
    const item = i18n.generated(key);
    if (index > 0) {
      for (const range of label.ranges) ranges.push({ start: text.length + range.start, end: text.length + range.end });
      text += label.text;
    }
    for (const range of item.ranges) ranges.push({ start: text.length + range.start, end: text.length + range.end });
    text += item.text;
  }
  return { text, ranges, builtin: label.builtin && keys.every((key) => i18n.isBuiltin(key)) };
}

export function deriveMetrics(stats: StatsReportV3, i18n = createI18n("ru")) {
  const { usage, period, codexBehavior } = stats;
  const { totalTokens, models, modelAttributionStatus } = usage;
  const multiYear = period.startDate.slice(0, 4) !== period.endDate.slice(0, 4);
  const showPeriodShares = !usage.breakdownInconsistent;
  const eligibleModelShares = modelAttributionStatus !== "inconsistent";
  const modelsBreakdown: ModelShare[] = models.map((entry) => ({
    ...entry,
    sharePct: showPeriodShares && eligibleModelShares ? percentOf(entry.tokens, totalTokens) : null,
  }));
  const agentsBreakdown: AgentShare[] = usage.agents.map((entry) => ({
    ...entry,
    sharePct: showPeriodShares && eligibleModelShares ? percentOf(entry.tokens, totalTokens) : null,
  }));
  const quarterlyEntries = [...usage.quarterlyModels].sort((a, b) => a.quarter.localeCompare(b.quarter));
  const quarterLabels = quarterlyEntries.map((entry) => {
    const quarter = i18n.number(Number(entry.quarter.at(-1)), { useGrouping: false });
    const year = i18n.number(Number(entry.quarter.slice(0, 4)), { useGrouping: false });
    return multiYear
      ? i18n.generated("facts.quarter.withYear", { quarter, year })
      : i18n.generated("facts.quarter.name", { quarter });
  });
  const quarterlyModels: QuarterlyModelBreakdown[] = quarterlyEntries.map((entry, index) => {
    const topModel = entry.topModel || null;
    const quarterShares = eligibleModelShares && tokenSum(entry.models) <= BigInt(entry.totalTokens);
    const models = entry.models.map((model) => ({
      ...model,
      sharePct: quarterShares ? percentOf(model.tokens, entry.totalTokens) : null,
    }));
    return {
      ...entry,
      label: quarterLabels[index]!.text,
      topModel,
      topModelSharePct: models.find(({ model }) => model === topModel)?.sharePct ?? null,
      models,
    };
  });

  const monthlyActivity: MonthlyActivityPoint[] = [...usage.months]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({ ...m, label: displayMonth(m.month, multiYear, "short", i18n) }));
  const intensityProgress = deriveIntensity(monthlyActivity, multiYear, showPeriodShares, i18n);
  const behaviorMeasured = codexBehavior?.status === "complete" || codexBehavior?.status === "partial";
  const behaviorLabel = behaviorMeasured ? i18n.t("facts.behavior.codex") : null;
  const totalToolCalls = behaviorMeasured ? codexBehavior.totalToolCalls : null;
  const humanPromptsCount = behaviorMeasured ? codexBehavior.humanPromptsCount : null;
  const compactionsCount = behaviorMeasured ? codexBehavior.compactionsCount : null;
  const toolClasses = behaviorMeasured ? codexBehavior.toolClassCounts : [];
  const topToolClass = toolClasses[0];
  const leadingClasses = toolClasses.slice(0, 3).map(({ toolClass }) => toolClass);
  const peakWindow = derivePeakWindow(codexBehavior?.hourlyStarts24 ?? null, i18n);
  const delegationRatio = totalToolCalls !== null && humanPromptsCount !== null && humanPromptsCount > 0
    ? Math.round((totalToolCalls / humanPromptsCount) * 10) / 10
    : null;
  const periodProjection = displayPeriodDetails(period, i18n);
  const periodLabel = periodProjection.text;
  const reportedSessionsLabel = i18n.t("facts.sessions.reported");
  const contributor = usage.agents[0];
  const soleContributor = usage.agents.length === 1 ? contributor : undefined;
  const usageKey = soleContributor ? "facts.usage.source"
    : contributor ? "facts.usage.multiple" : "facts.usage.agents";
  const usageProjection = i18n.generated(
    usageKey,
    soleContributor ? { source: soleContributor.label } : undefined,
    soleContributor && !isRegisteredSourceLabel(soleContributor.id, soleContributor.label) ? ["source"] : [],
  );
  const usageLabel = usageProjection.text;

  const rawPeak = codexBehavior?.peakDay;
  const peakSpan = rawPeak ? localizedDurationMinutes(rawPeak.spanMinutes, i18n) : null;
  const peakDay: PeakDaySummary | null = rawPeak && peakSpan ? {
    ...rawPeak,
    label: i18n.date(new Date(rawPeak.date), {
      day: "numeric", month: "long", year: multiYear ? "numeric" : undefined, timeZone: "UTC", calendar: "gregory",
    }),
    spanFormatted: peakSpan.text,
  } : null;
  const firstMoveCount = codexBehavior?.firstMoveCount ?? null;
  const firstMoveSessionsTotal = codexBehavior?.firstMoveSessionsTotal ?? null;
  const signatureFrom = codexBehavior?.signaturePairFrom;
  const signatureTo = codexBehavior?.signaturePairTo;
  const signatureKeys = signatureFrom && signatureTo
    ? { from: TOOL_CLASS_KEYS[signatureFrom], to: TOOL_CLASS_KEYS[signatureTo] }
    : null;
  const signature = signatureKeys && i18n.generated(
    "facts.signature.pair",
    { from: i18n.t(signatureKeys.from), to: i18n.t(signatureKeys.to) },
    Object.entries(signatureKeys).filter(([, key]) => !i18n.isBuiltin(key)).map(([slot]) => slot),
  );
  const topMcp = codexBehavior?.topMcpServers[0];
  const topSkill = codexBehavior?.topSkills[0];
  const topModel = modelsBreakdown[0];
  const topTopic = codexBehavior?.engineeringTopics[0];
  const topTopics = (codexBehavior?.engineeringTopics ?? []).filter(({ sessions }) => sessions >= 2)
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, 3).map(({ topic }) => ENGINEERING_TOPIC_KEYS[topic]);
  const primaryTopics = localizedList(i18n, topTopics);
  const primaryClasses = localizedList(i18n, leadingClasses.map((key) => TOOL_CLASS_KEYS[key]));
  const firstMoveClass = codexBehavior?.firstMoveClass;
  const metaphor = tokenVolumeDescription(totalTokens, i18n);
  const compact = (n: number) => formatCompactNumber(n, i18n);

  const metrics = {
    periodLabel,
    yearLabel: periodLabel,
    usageLabel,
    behaviorLabel,
    reportedSessionsLabel,
    activeDays: usage.activeDays,
    reportedSessions: usage.reportedSessions,
    totalTokens,
    totalTokensFormatted: compact(totalTokens),
    inputTokensFormatted: compact(usage.inputTokens),
    outputTokensFormatted: compact(usage.outputTokens),
    cacheCreationTokensFormatted: compact(usage.cacheCreationTokens),
    cacheReadTokensFormatted: compact(usage.cacheReadTokens),
    reasoningOutputTokensFormatted: usage.reasoningOutputTokens === null
      ? null
      : compact(usage.reasoningOutputTokens),
    reasoningShareOfOutputPct: usage.reasoningOutputTokens !== null && usage.outputTokens > 0 &&
      usage.reasoningOutputTokens <= usage.outputTokens
      ? usage.reasoningOutputTokens / usage.outputTokens * 100
      : null,
    totalCacheReadSharePct: showPeriodShares && totalTokens > 0 ? usage.cacheReadTokens / totalTokens * 100 : null,
    freshTokensFormatted: compact(usage.inputTokens + usage.outputTokens),
    tokenMetaphor: metaphor.text,
    cacheHitRatePct: usage.cacheHitRatePct,
    longestStreakDays: usage.longestStreakDays,
    totalToolCalls,
    totalToolCallsFormatted: totalToolCalls === null ? null : compact(totalToolCalls),
    humanPromptsCount,
    delegationRatio,
    politenessCount: codexBehavior?.politenessCount ?? null,
    compactionsCount,
    compactionsCountFormatted: compactionsCount === null ? null : formatCompactionsCount(compactionsCount, i18n),
    topToolClass: topToolClass ? i18n.toolClass(topToolClass.toolClass) : null,
    topToolClassSharePct: topToolClass && totalToolCalls ? percentOf(topToolClass.calls, totalToolCalls) : null,
    topToolClassesSummary: primaryClasses?.text ?? null,
    peakWindowLabel: peakWindow?.text ?? null,
    firstMoveClass: firstMoveClass ? i18n.toolClass(firstMoveClass) : null,
    firstMoveCount,
    firstMoveSessionsTotal,
    firstMoveSharePct: firstMoveCount !== null && firstMoveSessionsTotal !== null
      ? percentOf(firstMoveCount, firstMoveSessionsTotal)
      : null,
    signaturePairLabel: signature?.text ?? null,
    signatureSessions: codexBehavior?.signatureSessions ?? null,
    totalMcpCalls: behaviorMeasured
      ? toolClasses.find(({ toolClass }) => toolClass === "MCP")?.calls ?? 0
      : null,
    topMcpServer: topMcp?.name ?? null,
    topMcpServerCalls: topMcp?.calls ?? null,
    topSkill: topSkill?.name ?? null,
    topSkillMentions: topSkill?.mentions ?? null,
    topModel: topModel?.model ?? null,
    topModelTokens: topModel?.tokens ?? null,
    topModelSharePct: topModel?.sharePct ?? null,
    distinctModelsCount: models.length,
    intensityGrowthMultiplier: intensityProgress?.growthMultiplier ?? null,
    intensityGrowthPct: intensityProgress?.growthPct ?? null,
    secondHalfSharePct: intensityProgress?.secondHalfSharePct ?? null,
    peakMonthLabel: intensityProgress?.peakMonthLabel ?? null,
    peakMonthTokensFormatted: intensityProgress ? compact(intensityProgress.peakMonthTokens) : null,
    peakDayLabel: peakDay?.label ?? null,
    peakDaySessions: peakDay?.sessions ?? null,
    peakDayEvents: peakDay?.events ?? null,
    peakDaySpanFormatted: peakDay?.spanFormatted ?? null,
    peakDayTopClass: peakDay ? i18n.toolClass(peakDay.topClass) : null,
    topEngineeringTopic: topTopic ? i18n.engineeringTopic(topTopic.topic) : null,
    topEngineeringTopicSessions: topTopic?.sessions ?? null,
    topEngineeringTopicsSummary: primaryTopics?.text ?? null,
  } satisfies Record<string, MetricValue>;

  const trustedMetricKeys = new Set(
    Object.entries(metrics).filter(([, value]) => typeof value === "number").map(([key]) => key),
  );
  const trust = (metricKey: keyof typeof metrics, ...labels: UiLabelKey[]) => {
    if (labels.every((label) => i18n.isBuiltin(label))) trustedMetricKeys.add(metricKey);
  };
  for (const key of [
    "totalTokensFormatted", "inputTokensFormatted", "outputTokensFormatted", "cacheCreationTokensFormatted",
    "cacheReadTokensFormatted", "reasoningOutputTokensFormatted", "freshTokensFormatted", "totalToolCallsFormatted",
    "compactionsCountFormatted", "peakMonthLabel", "peakMonthTokensFormatted", "peakDayLabel",
  ] as const) trust(key);
  trust("behaviorLabel", "facts.behavior.codex");
  trust("reportedSessionsLabel", "facts.sessions.reported");
  if (topToolClass) trust("topToolClass", TOOL_CLASS_KEYS[topToolClass.toolClass]);
  if (firstMoveClass) trust("firstMoveClass", TOOL_CLASS_KEYS[firstMoveClass]);
  if (peakDay) trust("peakDayTopClass", TOOL_CLASS_KEYS[peakDay.topClass]);
  if (topTopic) trust("topEngineeringTopic", ENGINEERING_TOPIC_KEYS[topTopic.topic]);
  const metricRanges: Partial<Record<keyof typeof metrics, TextRange[]>> = {};
  for (const [key, localized] of [
    ["periodLabel", periodProjection], ["yearLabel", periodProjection], ["tokenMetaphor", metaphor],
    ["peakDaySpanFormatted", peakSpan], ["peakWindowLabel", peakWindow], ["topToolClassesSummary", primaryClasses],
    ["topEngineeringTopicsSummary", primaryTopics], ["usageLabel", usageProjection], ["signaturePairLabel", signature],
  ] as const) {
    if (localized?.builtin) trust(key);
    else if (localized) metricRanges[key] = localized.ranges;
  }

  return {
    periodLabel,
    usageLabel,
    behaviorLabel,
    reportedSessionsLabel,
    metrics,
    trustedMetricKeys,
    metricRanges,
    monthlyActivity,
    modelsBreakdown,
    agentsBreakdown,
    quarterlyModels,
    quarterLabels,
    intensityProgress,
    peakDay,
  };
}
