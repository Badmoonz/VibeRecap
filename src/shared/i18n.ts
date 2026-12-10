import { EN_CANVAS, RU_CANVAS } from "./i18n-canvas.ts";
import { EN_FACTS, RU_FACTS } from "./i18n-facts.ts";
import { EN_PLAYER, RU_PLAYER } from "./i18n-player.ts";
import { isBuiltinLocale, languageOf, localeDirection, resolveIntlLocale } from "./locale.ts";
import type { StatsReportV3, ToolClass } from "./stats-schema.ts";

type EngineeringTopic = NonNullable<StatsReportV3["codexBehavior"]>["engineeringTopics"][number]["topic"];

export const TOOL_CLASS_KEYS = {
  поиск: "tool.search",
  чтение: "tool.read",
  правка: "tool.edit",
  терминал: "tool.terminal",
  планирование: "tool.planning",
  скиллы: "tool.skills",
  MCP: "tool.mcp",
  агенты: "tool.agents",
  прочее: "tool.other",
} as const satisfies Record<ToolClass, string>;

export const ENGINEERING_TOPIC_KEYS = {
  "архитектура и контракты": "topic.architecture",
  "отладка и баги": "topic.debugging",
  тестирование: "topic.testing",
  "рефакторинг и ревью": "topic.refactoring",
  "инфраструктура и деплой": "topic.infrastructure",
  "планирование и спеки": "topic.planning",
  "интерфейс и визуал": "topic.interface",
  "производительность и нагрузка": "topic.performance",
} as const satisfies Record<EngineeringTopic, string>;

const EN_ENUMS = {
  "tool.search": "search",
  "tool.read": "reading",
  "tool.edit": "editing",
  "tool.terminal": "terminal",
  "tool.planning": "planning",
  "tool.skills": "skills",
  "tool.mcp": "MCP",
  "tool.agents": "agents",
  "tool.other": "other",
  "topic.architecture": "architecture and contracts",
  "topic.debugging": "debugging and bugs",
  "topic.testing": "testing",
  "topic.refactoring": "refactoring and review",
  "topic.infrastructure": "infrastructure and deployment",
  "topic.planning": "planning and specs",
  "topic.interface": "interfaces and visuals",
  "topic.performance": "performance and load",
} as const;

const RU_ENUMS = {
  "tool.search": "поиск",
  "tool.read": "чтение",
  "tool.edit": "правка",
  "tool.terminal": "терминал",
  "tool.planning": "планирование",
  "tool.skills": "скиллы",
  "tool.mcp": "MCP",
  "tool.agents": "агенты",
  "tool.other": "прочее",
  "topic.architecture": "архитектура и контракты",
  "topic.debugging": "отладка и баги",
  "topic.testing": "тестирование",
  "topic.refactoring": "рефакторинг и ревью",
  "topic.infrastructure": "инфраструктура и деплой",
  "topic.planning": "планирование и спеки",
  "topic.interface": "интерфейс и визуал",
  "topic.performance": "производительность и нагрузка",
} satisfies Record<keyof typeof EN_ENUMS, string>;

export const EN_LABELS = { ...EN_ENUMS, ...EN_FACTS, ...EN_CANVAS, ...EN_PLAYER };
export type UiLabelKey = keyof typeof EN_LABELS;
export type UiLabels = Partial<Record<UiLabelKey, string>>;
export const RU_LABELS: Record<UiLabelKey, string> = { ...RU_ENUMS, ...RU_FACTS, ...RU_CANVAS, ...RU_PLAYER };
export const UI_LABEL_KEYS = Object.keys(EN_LABELS) as UiLabelKey[];

export const OPTIONAL_UI_LABELS = new Set<UiLabelKey>(["canvas.models.quarterLead", "canvas.persona.sessionFocus"]);
const slotPattern = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g;

export interface TextRange {
  start: number;
  end: number;
}

function slots(value: string): string[] {
  return [...new Set(Array.from(value.matchAll(slotPattern), (match) => match[1]!))].sort();
}

function uiLabelError(key: UiLabelKey, value: unknown): string | undefined {
  if (typeof value !== "string" || value.trim().length === 0) return "Expected a non-empty string.";
  const template = EN_LABELS[key];
  const limit = Math.min(280, Math.max(48, Array.from(template).length * 3));
  if (Array.from(value).length > limit) return `Label exceeds ${limit} characters.`;
  const required = slots(template);
  if (/[{}]/.test(value.replace(slotPattern, "")) || slots(value).join(",") !== required.join(",")) {
    const expected = required.length ? required.map((name) => `{${name}}`).join(", ") : "none";
    return `Expected named placeholders: ${expected}.`;
  }
}

export function validatedUiLabelSlotRanges(key: string, value: string): TextRange[] {
  if (!Object.hasOwn(EN_LABELS, key) || uiLabelError(key as UiLabelKey, value)) return [];
  return Array.from(value.matchAll(slotPattern), ({ index, 0: slot }) => ({ start: index, end: index + slot.length }));
}

export function validateUiLabels(locale: string, labels: unknown, requireComplete = true) {
  const issues: { field: string; message: string }[] = [];
  if (labels !== undefined && (!labels || typeof labels !== "object" || Array.isArray(labels))) {
    return [{ field: "uiLabels", message: "Expected an object of translated labels." }];
  }
  const values = (labels ?? {}) as Record<string, unknown>;
  for (const [key, value] of Object.entries(values)) {
    if (!Object.hasOwn(EN_LABELS, key)) {
      issues.push({ field: "uiLabels", message: "Unknown label key. See the EN_LABELS registry." });
      continue;
    }
    const message = uiLabelError(key as UiLabelKey, value);
    if (message) issues.push({ field: `uiLabels.${key}`, message });
  }
  if (requireComplete && !isBuiltinLocale(locale)) {
    const missing = UI_LABEL_KEYS.filter((key) => !OPTIONAL_UI_LABELS.has(key) && !Object.hasOwn(values, key));
    if (missing.length > 0) {
      issues.push({
        field: `uiLabels.${missing[0]}`,
        message: `Translate the full uiLabels dictionary for this locale. Missing labels: ${missing.length}.`,
      });
    }
  }
  return issues;
}

export function createI18n(locale = "en", overrides: UiLabels = {}) {
  const intlLocale = resolveIntlLocale(locale);
  const language = languageOf(locale);
  const labels = language === "ru" ? RU_LABELS : EN_LABELS;
  const direction = localeDirection(locale);
  const numbers = new Map<string, Intl.NumberFormat>();
  const dates = new Map<string, Intl.DateTimeFormat>();

  function number(value: number, options: Intl.NumberFormatOptions = {}): string {
    const key = JSON.stringify(options);
    let format = numbers.get(key);
    if (!format) {
      format = new Intl.NumberFormat(intlLocale, options);
      numbers.set(key, format);
    }
    return format.format(value);
  }

  function date(value: Date, options: Intl.DateTimeFormatOptions = {}): string {
    const key = JSON.stringify(options);
    let format = dates.get(key);
    if (!format) {
      format = new Intl.DateTimeFormat(intlLocale, { ...options, timeZone: "UTC", calendar: "gregory" });
      dates.set(key, format);
    }
    return format.format(value);
  }

  const isBuiltin = (key: UiLabelKey) => !Object.hasOwn(overrides, key);

  function t(
    key: UiLabelKey,
    params: Readonly<Record<string, string | number>> = {},
    onSlot?: (range: TextRange, name: string) => void,
  ): string {
    const label = Object.hasOwn(overrides, key) ? overrides[key]! : labels[key];
    let offsetDelta = 0;
    return label.replace(slotPattern, (slot: string, name: string, offset: number) => {
      if (!Object.hasOwn(params, name)) return slot;
      const value = params[name]!;
      const rendered = typeof value === "number" ? number(value) : value;
      const start = offset + offsetDelta;
      offsetDelta += rendered.length - slot.length;
      onSlot?.({ start, end: start + rendered.length }, name);
      return rendered;
    });
  }

  // A template and its inserted values can have different provenance.
  function generated(
    key: UiLabelKey,
    params?: Readonly<Record<string, string | number>>,
    untrustedSlots: readonly string[] = [],
  ) {
    const ranges: TextRange[] = [];
    const builtinTemplate = isBuiltin(key);
    const builtin = builtinTemplate && untrustedSlots.length === 0;
    let start = 0;
    const text = t(key, params, builtin ? undefined : (range, name) => {
      if (untrustedSlots.includes(name)) {
        if (builtinTemplate && start < range.start) ranges.push({ start, end: range.start });
        start = range.end;
      } else if (!builtinTemplate) {
        ranges.push(range);
      }
    });
    if (builtinTemplate && start < text.length) ranges.push({ start, end: text.length });
    return { text, builtin, ranges };
  }

  const compact = (value: number) => number(value, { notation: "compact", maximumFractionDigits: 1 }).replace(/\u00a0/g, " ");
  const percent = (value: number) => {
    const tiny = value > 0 && value < 0.1;
    return (tiny ? "<" : "") + number((tiny ? 0.1 : value) / 100, { style: "percent", maximumFractionDigits: 1 });
  };

  return {
    locale, intlLocale, direction, language, t, generated, number, date, compact, percent, isBuiltin,
    hasTranslation: (key: UiLabelKey) => language === "en" || language === "ru" || !isBuiltin(key),
    toolClass: (value: ToolClass) => t(TOOL_CLASS_KEYS[value]),
    engineeringTopic: (value: EngineeringTopic) => t(ENGINEERING_TOPIC_KEYS[value]),
  };
}

export type RecapI18n = ReturnType<typeof createI18n>;

const payloadI18n = new WeakMap<object, RecapI18n>();

export function getPayloadI18n(payload: { meta?: { locale?: string }; uiLabels?: UiLabels }): RecapI18n {
  const cached = payloadI18n.get(payload);
  if (cached) return cached;
  const locale = createI18n(payload.meta?.locale ?? "ru", payload.uiLabels);
  payloadI18n.set(payload, locale);
  return locale;
}
