import { createI18n, type RecapI18n } from "./i18n.ts";
import type { MetricValue } from "./stats-schema.ts";
import type { ValidationIssue } from "./recap-schema.ts";

const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function resolveTemplateString(
  template: string,
  metrics: Record<string, MetricValue>,
  fieldPath: string,
  issues: ValidationIssue[],
  onMetric?: (key: string, start: number, end: number) => void,
  i18n?: RecapI18n,
): string {
  let offsetDelta = 0;
  return template.replace(PLACEHOLDER_RE, (full: string, key: string, offset: number) => {
    if (!Object.prototype.hasOwnProperty.call(metrics, key)) {
      issues.push({
        field: fieldPath,
        message: "Неизвестный шаблон метрики.",
      });
      return full;
    }
    const val = metrics[key];
    if (val === undefined || val === null) {
      issues.push({
        field: fieldPath,
        message: "Для указанной метрики нет значения.",
      });
      offsetDelta -= full.length;
      return "";
    }
    const rendered = typeof val === "number" && i18n
      ? i18n.number(val, { maximumFractionDigits: 3 })
      : String(val);
    const start = offset + offsetDelta;
    onMetric?.(key, start, start + rendered.length);
    offsetDelta += rendered.length - full.length;
    return rendered;
  });
}

const compactNumber = new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 });
const percentage = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });

export function formatCompactNumber(n: number, i18n?: RecapI18n): string {
  return (i18n ? i18n.compact(n) : compactNumber.format(n)).replace(/\u00a0/g, " ");
}

export function formatCompactionsCount(count: number, i18n?: RecapI18n): string {
  if (count >= 100_000) return formatCompactNumber(count, i18n);
  return i18n ? i18n.number(count) : count.toLocaleString("ru-RU");
}

export function formatPercentage(value: number, i18n?: RecapI18n): string {
  const format = (n: number) => i18n ? i18n.number(n, { maximumFractionDigits: 1 }) : percentage.format(n);
  return value > 0 && value < 0.1 ? `<${format(0.1)}` : format(value);
}

export function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.trunc(n));
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 19) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

export function tokenVolumeDescription(totalTokens: number, i18n: RecapI18n) {
  if (!Number.isFinite(totalTokens) || totalTokens <= 0) {
    return { text: "", builtin: true, ranges: [] };
  }
  const warAndPeace = totalTokens / 700_000;
  if (warAndPeace >= 0.8 && warAndPeace < 2) return i18n.generated("facts.metaphor.singleEpic");

  const kind = warAndPeace >= 2 ? "epics" : totalTokens >= 120_000 ? "books" : "pages";
  const divisor = kind === "epics" ? 700_000 : kind === "books" ? 120_000 : 500;
  const count = Math.max(1, Math.round(totalTokens / divisor));
  const plural = new Intl.PluralRules(i18n.intlLocale).select(count);
  return i18n.generated(`facts.metaphor.${kind}.${plural}`, { count });
}

export function tokenVolumeMetaphor(totalTokens: number, i18n = createI18n("ru")): string {
  return tokenVolumeDescription(totalTokens, i18n).text;
}

export function localizedDurationMinutes(minutes: number, i18n: RecapI18n) {
  if (minutes < 1) return i18n.generated("facts.duration.lessThanOneMinute", { value: 1 });
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return i18n.generated("facts.duration.minutes", { value: mins });
  if (mins === 0) return i18n.generated("facts.duration.hours", { value: hours });
  return i18n.generated("facts.duration.hoursMinutes", { hours, minutes: mins });
}

export function formatDurationMinutesRu(minutes: number): string {
  return localizedDurationMinutes(minutes, createI18n("ru")).text;
}
