import { languageOf } from "../shared/locale.ts";
import type { RecapConfig, RecapSlideConfig } from "../shared/recap-schema.ts";
import { deriveMetrics, type StatsReportV3 } from "../shared/stats-schema.ts";
import { resolveTemplateString } from "../shared/template-resolve.ts";

type DerivedMetrics = ReturnType<typeof deriveMetrics>["metrics"];

function codexEvidence(m: DerivedMetrics) {
  return [
    { count: m.totalToolCalls, text: "{{totalToolCallsFormatted}} вызовов инструментов Codex" },
    { count: m.humanPromptsCount, text: "{{humanPromptsCount}} промптов в наблюдениях Codex" },
    { count: m.compactionsCount, text: "{{compactionsCountFormatted}} компакций в наблюдениях Codex" },
    { count: m.topSkillMentions, text: "{{topSkillMentions}} упоминаний ведущего скилла Codex" },
    { count: m.peakDayEvents, text: "{{peakDayEvents}} событий Codex в пиковый день" },
    { count: m.topEngineeringTopicSessions, text: "{{topEngineeringTopicSessions}} сессий Codex по ведущей теме" },
  ];
}

function codexProof(m: DerivedMetrics): string | undefined {
  return codexEvidence(m).find(({ count }) => (count ?? 0) > 0)?.text;
}

function legacyStoryOptions(m: DerivedMetrics, outputTokens: number) {
  const hasToolEvidence = (m.totalToolCalls ?? 0) >= 5;
  return [
    {
      supported: hasToolEvidence && m.topToolClass === "агенты" && (m.topToolClassSharePct ?? 0) >= 40,
      openingHook: "ИИ-флот в деле: {{topToolClassSharePct}}% вызовов Codex — класс «агенты»",
      closingLine: "ИИ-флот отработал этот заход. До следующего вылета!",
      personaTitle: "Дирижёр ИИ-флота",
      proofTemplate: "{{topToolClassSharePct}}% из {{totalToolCallsFormatted}} вызовов Codex пришлись на класс «агенты»",
    },
    {
      supported: (m.intensityGrowthPct ?? 0) >= 30,
      openingHook: "Режим разгона: +{{intensityGrowthPct}}% токенов на активный день",
      closingLine: "Разгон засчитан. Посмотрим, какой будет следующая передача.",
      personaTitle: "Инженер на разгоне",
      proofTemplate: "В поздние активные месяцы токенов на день было на {{intensityGrowthPct}}% больше",
    },
    {
      supported: m.longestStreakDays >= 5,
      openingHook: "Календарь в ритме: {{longestStreakDays}} активных дней подряд",
      closingLine: "Серия осталась на календаре. До следующего ритма!",
      personaTitle: "Архитектор ритма",
      proofTemplate: "{{longestStreakDays}} дней с токенами без разрыва календаря",
    },
    {
      supported: outputTokens >= 1_000_000,
      openingHook: "Генератор в ударе: {{outputTokensFormatted}} выходных токенов",
      closingLine: "Генератор закончил этот эпизод. Продолжение следует.",
      personaTitle: "Укротитель генерации",
      proofTemplate: "Модели сгенерировали {{outputTokensFormatted}} выходных токенов",
    },
    {
      supported: (m.firstMoveSessionsTotal ?? 0) >= 3 && (m.firstMoveSharePct ?? 0) >= 35 &&
        (m.firstMoveClass === "поиск" || m.firstMoveClass === "чтение"),
      openingHook: "Сначала разведка: {{firstMoveSharePct}}% первых ходов — {{firstMoveClass}}",
      closingLine: "Разведка закончена. Следующая история начинается с контекста.",
      personaTitle: "Сначала контекст",
      proofTemplate: "Первый ход «{{firstMoveClass}}» в {{firstMoveCount}} из {{firstMoveSessionsTotal}} сессий Codex с первым ходом",
    },
    {
      supported: hasToolEvidence && m.topToolClass === "терминал" && (m.topToolClassSharePct ?? 0) >= 50,
      openingHook: "Терминал в главной роли: {{topToolClassSharePct}}% вызовов Codex",
      closingLine: "Занавес в терминале. Следующий эпизод — на новой строке.",
      personaTitle: "Мастер терминала",
      proofTemplate: "Терминал занял {{topToolClassSharePct}}% из {{totalToolCallsFormatted}} вызовов Codex",
    },
    {
      supported: m.activeDays === 1,
      openingHook: "Один день в кадре: {{totalTokensFormatted}} токенов",
      closingLine: "На этом календарь закрывает кадр. До следующего эпизода!",
      personaTitle: "Герой одного эпизода",
      proofTemplate: "{{activeDays}} дн. с токенами · {{totalTokensFormatted}} токенов всего",
    },
    {
      supported: m.activeDays > 1,
      openingHook: "Календарь вспыхнул: {{activeDays}} дн. с токенами",
      closingLine: "На этом календарь закрывает кадр. До следующего эпизода!",
      personaTitle: "Режиссёр итераций",
      proofTemplate: "{{activeDays}} дн. с токенами · {{totalTokensFormatted}} токенов всего",
    },
    {
      supported: m.reportedSessions > 0,
      openingHook: "Монтаж из {{reportedSessions}} отчётных сессий",
      closingLine: "Монтаж закончен. Встретимся в следующем эпизоде.",
      personaTitle: "Монтажёр сессий",
      proofTemplate: "{{reportedSessions}} сессий по отчётам источников",
    },
    ...codexEvidence(m).map(({ count, text }) => ({
      supported: (count ?? 0) > 0,
      openingHook: `Кадр Codex · ${text}`,
      closingLine: "Кадр закрыт. До следующей сессии!",
      personaTitle: "Хранитель рабочего следа",
      proofTemplate: text,
    })),
    {
      supported: m.activeDays === 0,
      openingHook: "Этот кадр пока ждёт твоего кода",
      closingLine: "Кадр закрыт. До следующей сессии!",
      personaTitle: "Новый эпизод",
      proofTemplate: "Активных дней с токенами за период: 0",
    },
  ];
}

const STORY_LANGUAGES = ["en", "ru"] as const;
type StoryLanguage = typeof STORY_LANGUAGES[number];
type StoryText = {
  hookEyebrow: string;
  openingHook: string;
  hookSubline: string;
  personaTitle: string;
  proofTemplate: string;
  closingLine: string;
};

interface StoryRule {
  id: string;
  retired?: boolean;
  supports: (m: DerivedMetrics, stats: StatsReportV3) => boolean;
  en: StoryText;
  ru: StoryText;
}

const STORY_VERSION = 1;
const storyLanguage = (locale: string): StoryLanguage => languageOf(locale) === "ru" ? "ru" : "en";
const hasToolEvidence = (m: DerivedMetrics) => (m.totalToolCalls ?? 0) >= 5;
const ORIGINAL_COMPACTION_PROOFS: Record<StoryLanguage, string> = {
  en: "Calls per Codex prompt: {{delegationRatio}}. Logged compactions: {{compactionsCountFormatted}}.",
  ru: "Вызовов на промпт в Codex — {{delegationRatio}}. Компакций за период — {{compactionsCountFormatted}}.",
};

function hasGrowthEvidence(m: DerivedMetrics, stats: StatsReportV3): boolean {
  if ((m.intensityGrowthPct ?? 0) < 30) return false;
  // Use the same active-month windows as the intensity comparison in deriveMetrics.
  const months = stats.usage.months
    .filter(({ activeDays, tokens }) => activeDays > 0 && tokens > 0)
    .sort((a, b) => a.month.localeCompare(b.month));
  const midpoint = Math.floor(months.length / 2);
  const activeDays = (window: typeof months) => window.reduce((days, month) => days + month.activeDays, 0);
  return activeDays(months.slice(0, midpoint)) >= 3 && activeDays(months.slice(midpoint)) >= 3;
}

const STORY_RULES: readonly StoryRule[] = [
  {
    id: "search-and-streak",
    supports: (m) => m.firstMoveClass === "поиск" && (m.firstMoveSessionsTotal ?? 0) >= 5 &&
      (m.firstMoveSharePct ?? 0) >= 50 && m.longestStreakDays >= 5,
    en: {
      hookEyebrow: "FIRST MOVE",
      openingHook: "What was the first move?",
      hookSubline: "Search opened {{firstMoveSharePct}}% of Codex sessions with a known first move.",
      personaTitle: "The Where-Is-It Desk",
      proofTemplate: "First move: {{firstMoveClass}} in {{firstMoveSharePct}}% of known Codex openers. Calendar streak: {{longestStreakDays}} days.",
      closingLine: "Now we know who to ask, “Where does this live?”",
    },
    ru: {
      hookEyebrow: "ПЕРВЫЙ ХОД",
      openingHook: "Угадай первый ход.",
      hookSubline: "Поиск открывал {{firstMoveSharePct}}% сессий Codex с известным первым ходом.",
      personaTitle: "Дежурный по «где это?»",
      proofTemplate: "Первый ход — {{firstMoveClass}} в {{firstMoveSharePct}}% сессий Codex с известным ходом. Серия по календарю — {{longestStreakDays}} дн.",
      closingLine: "Теперь знаем, кому адресовать «А где это лежит?».",
    },
  },
  {
    id: "cache-and-output",
    retired: true,
    supports: (m, { usage }) => (m.totalCacheReadSharePct ?? 0) >= 65 && usage.outputTokens > 0 &&
      usage.outputTokens / m.totalTokens <= 0.15,
    en: {
      hookEyebrow: "INPUT / OUTPUT",
      openingHook: "How many of {{totalTokensFormatted}} tokens were generated?",
      hookSubline: "New output: {{outputTokensFormatted}}. Cache reads: {{cacheReadTokensFormatted}}.",
      personaTitle: "The Cache Print Shop",
      proofTemplate: "Read from cache: {{cacheReadTokensFormatted}} tokens. Generated: {{outputTokensFormatted}}.",
      closingLine: "The reading room closes. Print run: {{outputTokensFormatted}} tokens.",
    },
    ru: {
      hookEyebrow: "ВХОД / ВЫХОД",
      openingHook: "Сколько из {{totalTokensFormatted}} токенов сгенерировано?",
      hookSubline: "На выходе — {{outputTokensFormatted}}. Из кэша прочитано {{cacheReadTokensFormatted}}.",
      personaTitle: "Читальный зал с типографией",
      proofTemplate: "Из кэша прочитано {{cacheReadTokensFormatted}} токенов. Сгенерировано {{outputTokensFormatted}}.",
      closingLine: "Читальный зал закрывается. Тираж — {{outputTokensFormatted}} токенов.",
    },
  },
  {
    id: "calls-and-compactions",
    supports: (m) => (m.humanPromptsCount ?? 0) >= 5 && (m.delegationRatio ?? 0) >= 5 &&
      (m.compactionsCount ?? 0) >= 2,
    en: {
      hookEyebrow: "THE TOOL BILL",
      openingHook: "Can I ask one quick question?",
      hookSubline: "Codex averaged {{delegationRatio}} tool calls per observed prompt.",
      personaTitle: "The Quick Question Desk",
      proofTemplate: "Calls per Codex prompt: {{delegationRatio}}. Codex logs recorded {{compactionsCountFormatted}} compactions.",
      closingLine: "Question closed. Keep the receipt for the tools?",
    },
    ru: {
      hookEyebrow: "ЦЕНА В ВЫЗОВАХ",
      openingHook: "Можно один короткий вопрос?",
      hookSubline: "Вызовов инструментов на наблюдаемый промпт Codex — {{delegationRatio}}.",
      personaTitle: "Бюро коротких вопросов",
      proofTemplate: "Вызовов на промпт в Codex — {{delegationRatio}}. В журналах Codex отмечено {{compactionsCountFormatted}} компакций.",
      closingLine: "Вопрос закрыт. Чек за инструменты оставить?",
    },
  },
  {
    id: "agent-fleet",
    supports: (m) => hasToolEvidence(m) && m.topToolClass === "агенты" && (m.topToolClassSharePct ?? 0) >= 40,
    en: {
      hookEyebrow: "THE TOOL QUEUE",
      openingHook: "What took over the tool queue?",
      hookSubline: "Agent tools accounted for {{topToolClassSharePct}}% of observed Codex calls.",
      personaTitle: "Flight Deck Lead",
      proofTemplate: "Agent tools made up {{topToolClassSharePct}}% of {{totalToolCallsFormatted}} observed Codex calls.",
      closingLine: "The tool queue is clear. The flight deck can stand down.",
    },
    ru: {
      hookEyebrow: "ОЧЕРЕДЬ ВЫЗОВОВ",
      openingHook: "Кто занял очередь инструментов?",
      hookSubline: "На класс «агенты» пришлось {{topToolClassSharePct}}% наблюдаемых вызовов Codex.",
      personaTitle: "Диспетчер ИИ-флота",
      proofTemplate: "{{topToolClassSharePct}}% из {{totalToolCallsFormatted}} наблюдаемых вызовов Codex — класс «агенты».",
      closingLine: "Очередь вызовов опустела. Диспетчерская закрывается.",
    },
  },
  {
    id: "activity-growth",
    supports: hasGrowthEvidence,
    en: {
      hookEyebrow: "TOKENS PER DAY",
      openingHook: "When did each active day get bigger?",
      hookSubline: "In the later active months, tokens per active day rose {{intensityGrowthPct}}%.",
      personaTitle: "The Second-Half Surge",
      proofTemplate: "Later active months used {{intensityGrowthPct}}% more tokens per active day than earlier ones.",
      closingLine: "That answers when the days got bigger.",
    },
    ru: {
      hookEyebrow: "ТОКЕНЫ НА ДЕНЬ",
      openingHook: "Когда токенов на день стало больше?",
      hookSubline: "В поздние активные месяцы — на {{intensityGrowthPct}}%.",
      personaTitle: "Разгон во втором акте",
      proofTemplate: "В поздние активные месяцы токенов на день было на {{intensityGrowthPct}}% больше, чем в ранние.",
      closingLine: "Теперь понятно, в каком акте прибавили темп.",
    },
  },
  {
    id: "calendar-streak",
    supports: (m) => m.longestStreakDays >= 5,
    en: {
      hookEyebrow: "CALENDAR STREAK",
      openingHook: "The calendar kept lighting up.",
      hookSubline: "The longest streak ran for {{longestStreakDays}} active days.",
      personaTitle: "The Unbroken Run",
      proofTemplate: "Tokens on {{longestStreakDays}} consecutive calendar days.",
      closingLine: "The last square is lit. That's a wrap.",
    },
    ru: {
      hookEyebrow: "СЕРИЯ ДНЕЙ",
      openingHook: "Календарь загорался день за днём.",
      hookSubline: "Самая длинная серия — {{longestStreakDays}} активных дн.",
      personaTitle: "Серия без паузы",
      proofTemplate: "Дней с токенами без разрыва календаря — {{longestStreakDays}}.",
      closingLine: "Последняя клетка загорелась. Серию можно закрывать.",
    },
  },
  {
    id: "generation-volume",
    supports: (_m, { usage }) => usage.outputTokens >= 1_000_000,
    en: {
      hookEyebrow: "THE PRINT RUN",
      openingHook: "How big was the print run?",
      hookSubline: "Models generated {{outputTokensFormatted}} output tokens.",
      personaTitle: "The Print Run",
      proofTemplate: "Models generated {{outputTokensFormatted}} output tokens in the report.",
      closingLine: "The press stops here. That's the print run.",
    },
    ru: {
      hookEyebrow: "ТИРАЖ МОДЕЛЕЙ",
      openingHook: "Какой вышел тираж?",
      hookSubline: "Модели сгенерировали {{outputTokensFormatted}} выходных токенов.",
      personaTitle: "Большой тираж",
      proofTemplate: "Выходных токенов в отчёте — {{outputTokensFormatted}}.",
      closingLine: "Печатный станок остановился. Тираж у тебя.",
    },
  },
  {
    id: "terminal-lead",
    retired: true,
    supports: (m) => hasToolEvidence(m) && m.topToolClass === "терминал" && (m.topToolClassSharePct ?? 0) >= 50,
    en: {
      hookEyebrow: "TOOL CALLS",
      openingHook: "The terminal took the lead.",
      hookSubline: "It handled {{topToolClassSharePct}}% of observed Codex tool calls.",
      personaTitle: "Console Headliner",
      proofTemplate: "Terminal tools took {{topToolClassSharePct}}% of {{totalToolCallsFormatted}} observed Codex calls.",
      closingLine: "The console gets the last line, too.",
    },
    ru: {
      hookEyebrow: "ВЫЗОВЫ ИНСТРУМЕНТОВ",
      openingHook: "В главной роли — терминал.",
      hookSubline: "Его доля в наблюдаемых вызовах Codex — {{topToolClassSharePct}}%.",
      personaTitle: "Терминал крупным планом",
      proofTemplate: "Терминал занял {{topToolClassSharePct}}% из {{totalToolCallsFormatted}} наблюдаемых вызовов Codex.",
      closingLine: "Последняя строка тоже за терминалом.",
    },
  },
  {
    id: "one-day-output",
    supports: (m, { usage }) => m.activeDays === 1 && usage.outputTokens > 0,
    en: {
      hookEyebrow: "ONE WORKDAY",
      openingHook: "What fit into one day?",
      hookSubline: "Models generated {{outputTokensFormatted}} tokens.",
      personaTitle: "One Day in the Edit",
      proofTemplate: "One active day. {{outputTokensFormatted}} output tokens in the report.",
      closingLine: "One day, one cut. That's the wrap.",
    },
    ru: {
      hookEyebrow: "ОДИН ДЕНЬ",
      openingHook: "Что уместилось в один день?",
      hookSubline: "На выходе у моделей — {{outputTokensFormatted}} токенов.",
      personaTitle: "Один день в кадре",
      proofTemplate: "Один активный день. Генерация по отчёту — {{outputTokensFormatted}} токенов.",
      closingLine: "Один день, один кадр. Можно ставить точку.",
    },
  },
  {
    id: "one-day-total",
    supports: (m) => m.activeDays === 1,
    en: {
      hookEyebrow: "ONE WORKDAY",
      openingHook: "What fit into one day?",
      hookSubline: "The report counted {{totalTokensFormatted}} tokens.",
      personaTitle: "One Day in the Edit",
      proofTemplate: "One active day. {{totalTokensFormatted}} tokens across the report.",
      closingLine: "One day, one cut. That's the wrap.",
    },
    ru: {
      hookEyebrow: "ОДИН ДЕНЬ",
      openingHook: "Что уместилось в один день?",
      hookSubline: "В отчёте — {{totalTokensFormatted}} токенов.",
      personaTitle: "Один день в кадре",
      proofTemplate: "Один активный день. Общий объём — {{totalTokensFormatted}} токенов.",
      closingLine: "Один день, один кадр. Можно ставить точку.",
    },
  },
  {
    id: "working-calendar",
    supports: (m) => m.activeDays > 1,
    en: {
      hookEyebrow: "WORKING DAYS",
      openingHook: "Which days made the cut?",
      hookSubline: "Tokens appeared on {{activeDays}} days. Total: {{totalTokensFormatted}}.",
      personaTitle: "Calendar Cut Editor",
      proofTemplate: "{{activeDays}} active days and {{totalTokensFormatted}} tokens in the report.",
      closingLine: "The calendar has its final cut.",
    },
    ru: {
      hookEyebrow: "РАБОЧИЕ ДНИ",
      openingHook: "Какие дни попали в кадр?",
      hookSubline: "Дней с токенами — {{activeDays}}. Общий объём — {{totalTokensFormatted}}.",
      personaTitle: "Монтажёр рабочих дней",
      proofTemplate: "{{activeDays}} дн. с токенами · {{totalTokensFormatted}} токенов всего.",
      closingLine: "Последний кадр календаря встал на место.",
    },
  },
  {
    id: "session-count",
    supports: (m) => m.reportedSessions > 0,
    en: {
      hookEyebrow: "SESSION LOG",
      openingHook: "How many sessions made it into the cut?",
      hookSubline: "The sources reported {{reportedSessions}} sessions.",
      personaTitle: "The Session Cut",
      proofTemplate: "{{reportedSessions}} sessions reported by the selected sources.",
      closingLine: "Every reported session has its place in the cut.",
    },
    ru: {
      hookEyebrow: "ОТЧЁТНЫЕ СЕССИИ",
      openingHook: "Сколько сессий вошло в монтаж?",
      hookSubline: "Источники сообщили о сессиях: {{reportedSessions}}.",
      personaTitle: "Сессии в монтаже",
      proofTemplate: "Сессий по отчётам выбранных источников — {{reportedSessions}}.",
      closingLine: "Все отчётные сессии разложены по кадрам.",
    },
  },
  {
    id: "observed-tools",
    supports: (m) => (m.totalToolCalls ?? 0) > 0,
    en: {
      hookEyebrow: "OBSERVED CALLS",
      openingHook: "How busy was the tool log?",
      hookSubline: "It captured {{totalToolCallsFormatted}} Codex tool calls.",
      personaTitle: "The Tool Log",
      proofTemplate: "{{totalToolCallsFormatted}} tool calls in the observed Codex events.",
      closingLine: "The log has its closing line.",
    },
    ru: {
      hookEyebrow: "СОБЫТИЯ CODEX",
      openingHook: "Что записал журнал инструментов?",
      hookSubline: "Наблюдаемых вызовов Codex — {{totalToolCallsFormatted}}.",
      personaTitle: "Журнал вызовов",
      proofTemplate: "Вызовов инструментов в наблюдаемых событиях Codex — {{totalToolCallsFormatted}}.",
      closingLine: "Журнал дописал последнюю строку.",
    },
  },
  {
    id: "empty-calendar",
    supports: (m) => m.activeDays === 0,
    en: {
      hookEyebrow: "THE CALENDAR",
      openingHook: "The calendar stayed dark.",
      hookSubline: "The selected period has zero recorded active days.",
      personaTitle: "An Empty Frame",
      proofTemplate: "Active days with recorded tokens: {{activeDays}}.",
      closingLine: "The frame stays open for the next run.",
    },
    ru: {
      hookEyebrow: "КАЛЕНДАРЬ",
      openingHook: "Календарь остался тёмным.",
      hookSubline: "За выбранный период дней с токенами — {{activeDays}}.",
      personaTitle: "Пустой кадр",
      proofTemplate: "Активных дней с токенами за период — {{activeDays}}.",
      closingLine: "Кадр остаётся открытым для следующего запуска.",
    },
  },
];

type StoryTextKey = Exclude<keyof StoryText, "hookEyebrow">;

export function findUnsupportedAutoStory(
  recap: RecapConfig,
  metrics: DerivedMetrics,
  stats: StatsReportV3,
): string | undefined {
  const previous = recap.meta.autoStory;
  if (!previous && (recap.meta.generatedBy !== "init-recap" || storyLanguage(recap.meta.locale) !== "ru")) return;

  const claims: Array<[field: string, key: StoryTextKey, text: string]> = [];
  recap.slides.forEach((slide, index) => {
    if (!slide.enabled) return;
    const field = `slides[${index}]`;
    if (slide.type === "hook") {
      claims.push([`${field}.subline`, "hookSubline", slide.subline]);
      claims.push([`${field}.headline`, "openingHook", slide.headline]);
    }
    if (slide.type === "persona" || slide.type === "summary") {
      const isPersona = slide.type === "persona";
      const hasSubline = Boolean(resolveTemplateString(slide.subline, metrics, `${field}.subline`, []));
      const hasHeadline = Boolean(resolveTemplateString(slide.headline, metrics, `${field}.headline`, []));
      claims.push([
        hasSubline ? `${field}.subline` : isPersona ? "persona.proofTemplate" : "callback.closingLine",
        isPersona ? "proofTemplate" : "closingLine",
        hasSubline ? slide.subline : isPersona ? recap.persona.proofTemplate : recap.callback.closingLine,
      ]);
      claims.push([
        hasHeadline ? `${field}.headline` : "persona.title",
        "personaTitle",
        hasHeadline ? slide.headline : recap.persona.title,
      ]);
    }
  });

  if (previous) {
    if (previous.version !== STORY_VERSION) return;
    const rule = STORY_RULES.find(({ id }) => id === previous.id);
    if (!rule || rule.supports(metrics, stats)) return;
    return claims.find(([, key, text]) => {
      const template = text.trim();
      return STORY_LANGUAGES.some((language) => template === rule[language][key] ||
        (rule.id === "calls-and-compactions" && key === "proofTemplate" &&
          template === ORIGINAL_COMPACTION_PROOFS[language]));
    })?.[0];
  }

  // Pre-i18n Russian recaps had no metadata. Only recognize their original strings.
  const options = legacyStoryOptions(metrics, stats.usage.outputTokens);
  return claims.find(([, key, template]) => {
    if (key === "hookSubline") return false;
    const matching = options.filter((story) => story[key] === template);
    return matching.length > 0 && !matching.some((story) => story.supported);
  })?.[0];
}

export function defaultCardCoverage(derived: ReturnType<typeof deriveMetrics>) {
  const { metrics: m } = derived;
  return {
    growth: derived.intensityProgress !== null,
    models: derived.modelsBreakdown.length > 0,
    arsenal: (m.totalToolCalls ?? 0) > 0 || (m.compactionsCount ?? 0) > 0 || m.topSkill !== null,
    spotlight: derived.peakDay !== null,
    persona: m.activeDays > 0 || m.reportedSessions > 0 || codexProof(m) !== undefined,
  };
}

export function generateDefaultRecapConfig(stats: StatsReportV3, locale = "en"): RecapConfig {
  const derived = deriveMetrics(stats);
  const { metrics: m, behaviorLabel } = derived;
  const rule = STORY_RULES.find(({ retired, supports }) => !retired && supports(m, stats))!;
  const language = storyLanguage(locale);
  const { hookEyebrow, openingHook, hookSubline, closingLine, personaTitle, proofTemplate } = rule[language];
  const ru = language === "ru";
  const hasTools = behaviorLabel !== null && (m.totalToolCalls ?? 0) > 0;
  const arsenalHeadline = hasTools
    ? m.delegationRatio === null
      ? ru ? "{{totalToolCallsFormatted}} вызовов инструментов" : "{{totalToolCallsFormatted}} tool calls"
      : ru ? "Вызовов на промпт — {{delegationRatio}}" : "Calls per observed prompt: {{delegationRatio}}"
    : ru ? "Инструменты и скиллы" : "Tools and skills";
  const coverage = defaultCardCoverage(derived);

  const slides: RecapSlideConfig[] = [
    {
      id: "hook",
      type: "hook",
      enabled: true,
      durationSec: 4,
      posterTimeRatio: 0.78,
      eyebrow: hookEyebrow,
      headline: openingHook,
      subline: hookSubline,
    },
    {
      id: "scale",
      type: "scale",
      enabled: true,
      durationSec: 6,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "ТОКЕНЫ ПОД ЛУПОЙ" : "TOKEN CLOSE-UP",
      headline: ru ? "Разбираем токены по слоям" : "Where did the tokens go?",
      subline: ru ? "Что пришло из кэша и что модели сгенерировали" : "What came from cache and what the models generated",
    },
    {
      id: "growth",
      type: "growth",
      enabled: coverage.growth,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "ТЕМП И ОБЪЁМ" : "PACE AND VOLUME",
      headline: ru ? "У каждого месяца свой темп" : "Watch the months come into focus",
      subline: m.secondHalfSharePct === null
        ? ru ? "Объём токенов по месяцам" : "Token volume by month"
        : ru ? "{{secondHalfSharePct}}% токенов пришлись на поздние активные месяцы"
          : "Later active months accounted for {{secondHalfSharePct}}% of the tokens",
      callout: ru ? "Пиковый месяц: {{peakMonthLabel}} ({{peakMonthTokensFormatted}} токенов)"
        : "Peak month: {{peakMonthLabel}} ({{peakMonthTokensFormatted}} tokens)",
    },
    {
      id: "models",
      type: "models",
      enabled: coverage.models,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "КАСТ МОДЕЛЕЙ" : "CAST LIST",
      headline: ru ? "Кто был в главной роли?" : "Who got top billing?",
      subline: m.topModelSharePct === null
        ? ru ? "Токены с разбивкой по моделям" : "Token totals by entry"
        : ru ? "{{topModelSharePct}}% всех токенов периода" : "{{topModelSharePct}}% of all tokens in the period",
      callout: ru ? "Моделей в отчёте: {{distinctModelsCount}}" : "Models in the report: {{distinctModelsCount}}",
    },
    {
      id: "rhythm",
      type: "rhythm",
      enabled: true,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "РАБОЧИЙ РИТМ" : "THE WORK RHYTHM",
      headline: ru ? "Твой календарь в токенах" : "A calendar drawn in tokens",
      subline: ru ? "Чем ярче день, тем больше токенов" : "Brighter days had more tokens",
    },
    {
      id: "arsenal",
      type: "arsenal",
      enabled: coverage.arsenal,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "АРСЕНАЛ CODEX" : "CODEX TOOLBOX",
      headline: arsenalHeadline,
      subline: stats.codexBehavior?.status === "partial"
        ? ru ? "По активности Codex · неполные наблюдения" : "Observed Codex activity · partial coverage"
        : ru ? "По активности Codex" : "Observed Codex activity",
      callout: m.topToolClassesSummary
        ? ru ? "Главные классы: {{topToolClassesSummary}}" : "Leading classes: {{topToolClassesSummary}}"
        : undefined,
    },
    {
      id: "spotlight",
      type: "spotlight",
      enabled: coverage.spotlight,
      durationSec: 6,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "КАДР СЕЗОНА" : "A DAY UP CLOSE",
      headline: ru ? "{{peakDayLabel}} — день крупным планом" : "{{peakDayLabel}} in close-up",
      subline: ru ? "Сессий Codex за день: {{peakDaySessions}} · Интервал: {{peakDaySpanFormatted}}"
        : "Codex sessions: {{peakDaySessions}} · Window: {{peakDaySpanFormatted}}",
      callout: ru ? "Событий: {{peakDayEvents}} · Главный класс действий: {{peakDayTopClass}}"
        : "Events: {{peakDayEvents}} · Leading class: {{peakDayTopClass}}",
    },
    {
      id: "persona",
      type: "persona",
      enabled: coverage.persona,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "ТВОЙ АРХЕТИП" : "YOUR ARCHETYPE",
      headline: "",
      subline: "",
    },
    {
      id: "summary",
      type: "summary",
      enabled: true,
      durationSec: 8,
      posterTimeRatio: 0.65,
      eyebrow: "VIBERECAP",
      headline: "",
      subline: "",
    },
  ];

  return {
    schemaVersion: 1,
    meta: {
      yearLabel: "{{periodLabel}}",
      locale,
      generatedBy: "init-recap",
      autoStory: { id: rule.id, version: STORY_VERSION, locale },
    },
    theme: {
      preset: "vibe-dark",
      backgroundStyle: "grid",
    },
    audio: {
      mode: "custom",
      customAudioPath: "assets/default-track.m4a",
      audioStartSec: 10,
      fadeInSec: 0.6,
      fadeOutSec: 2.2,
      beatSync: true,
    },
    slides,
    callback: {
      openingHook,
      closingLine,
    },
    persona: {
      title: personaTitle,
      proofTemplate,
    },
  };
}
