import type {
  AgentShare,
  DailyActivityPoint,
  IntensityProgress,
  ModelShare,
  MonthlyActivityPoint,
  NamedCount,
  PeakDaySummary,
  PeriodSummary,
  QuarterlyModelBreakdown,
  SkillCount,
  TokenBreakdownFields,
  ToolClass,
  ToolClassCount,
} from "./stats-schema.ts";
import { validateUiLabels, type UiLabels } from "./i18n.ts";
import { normalizeLocale } from "./locale.ts";

export type ThemePreset =
  | "vibe-dark"
  | "cyber-violet"
  | "minimal-mono"
  | "neon-wrapped";

export type BackgroundStyle = "grid" | "particles" | "waves" | "image";

export type AudioMode = "procedural" | "custom" | "mute";

export type SlideType =
  | "hook"
  | "scale"
  | "growth"
  | "models"
  | "rhythm"
  | "arsenal"
  | "spotlight"
  | "persona"
  | "summary";

export const VALID_THEME_PRESETS: readonly ThemePreset[] = [
  "vibe-dark",
  "cyber-violet",
  "minimal-mono",
  "neon-wrapped",
];

export const VALID_BACKGROUND_STYLES: readonly BackgroundStyle[] = [
  "grid",
  "particles",
  "waves",
  "image",
];

export const VALID_AUDIO_MODES: readonly AudioMode[] = [
  "procedural",
  "custom",
  "mute",
];

export const VALID_SLIDE_TYPES: readonly SlideType[] = [
  "hook",
  "scale",
  "growth",
  "models",
  "rhythm",
  "arsenal",
  "spotlight",
  "persona",
  "summary",
];

export const MAX_TOTAL_DURATION_SEC = 90;
export const MAX_TEXT_LENGTH = {
  eyebrow: 48,
  headline: 84,
  subline: 140,
  callout: 140,
  title: 48,
  proof: 140,
  engineeringTheme: 90,
  closingLine: 110,
} as const;

export interface RecapSlideConfig {
  id: string;
  type: SlideType;
  enabled: boolean;
  durationSec: number;
  posterTimeRatio: number;
  eyebrow: string;
  headline: string;
  subline: string;
  callout?: string;
}

export interface RecapThemeConfig {
  preset: ThemePreset;
  accent?: string;
  bgStart?: string;
  bgEnd?: string;
  backgroundStyle: BackgroundStyle;
  backgroundImagePath?: string;
}

export interface RecapAudioConfig {
  mode: AudioMode;
  customAudioPath?: string;
  audioStartSec: number;
  fadeInSec: number;
  fadeOutSec: number;
  beatSync: boolean;
}

export interface RecapConfig {
  schemaVersion: 1;
  meta: {
    yearLabel: string;
    locale: string;
    generatedBy: "codex" | "agent" | "init-recap";
    autoStory?: { id: string; version: number; locale: string };
  };
  uiLabels?: UiLabels;
  theme: RecapThemeConfig;
  audio: RecapAudioConfig;
  slides: RecapSlideConfig[];
  callback: {
    openingHook: string;
    closingLine: string;
  };
  persona: {
    title: string;
    proofTemplate: string;
    engineeringTheme?: string;
  };
}

export interface PublicResolvedSlide {
  id: string;
  type: SlideType;
  durationSec: number;
  posterTimeRatio: number;
  eyebrow: string;
  headline: string;
  subline: string;
  callout?: string;
}

export interface BundledAudioTrack {
  id: string;
  label: string;
  dataUrl: string;
  defaultStartSec: number;
}

export type PublicCodexBehavior =
  | { source: "codex"; status: "disabled" | "unavailable" }
  | {
      source: "codex";
      status: "complete" | "partial";
      label: string;
      observedSessions: number;
      totalToolCalls: number;
      humanPromptsCount: number;
      delegationRatio: number | null;
      compactionsCount: number;
      topToolClassesSummary: string | null;
      hourlyStarts24: number[] | null;
      peakWindowLabel: string | null;
      firstMoveClass: ToolClass | null;
      signaturePair: [ToolClass, ToolClass] | null;
      signatureSessions: number;
      totalMcpCalls: number;
      topMcpServers: NamedCount[];
      topSkills: SkillCount[];
      toolClassCounts: ToolClassCount[];
      peakDay: PeakDaySummary | null;
    };

export function hasObservedCodexBehavior(
  behavior: PublicCodexBehavior | null,
): behavior is Extract<PublicCodexBehavior, { status: "complete" | "partial" }> {
  return behavior?.status === "complete" || behavior?.status === "partial";
}

export interface PublicRecapPayload {
  schemaVersion: 1;
  meta: {
    yearLabel: string;
    locale: string;
  };
  uiLabels?: UiLabels;
  period: PeriodSummary & { label: string };
  theme: {
    preset: ThemePreset;
    accent?: string;
    bgStart?: string;
    bgEnd?: string;
    backgroundStyle: BackgroundStyle;
    backgroundImageDataUrl?: string;
  };
  audio: {
    mode: AudioMode;
    customAudioDataUrl?: string;
    customAudioLabel?: string;
    bundledTracks?: BundledAudioTrack[];
    defaultBundledTrackId?: string;
    audioStartSec: number;
    fadeInSec: number;
    fadeOutSec: number;
    beatSync: boolean;
  };
  slides: PublicResolvedSlide[];
  callback: {
    openingHook: string;
    closingLine: string;
  };
  persona: {
    title: string;
    proof: string;
    engineeringTheme?: string;
  };
  stats: TokenBreakdownFields & {
    usageLabel: string;
    reportedSessionsLabel: string;
    activeDays: number;
    reportedSessions: number;
    totalTokens: number;
    cacheHitRatePct: number | null;
    reasoningOutputTokens: number | null;
    longestStreakDays: number;
    topModel: string | null;
    topModelTokens: number;
    topModelSharePct: number | null;
    distinctModelsCount: number;
    topEngineeringTopicsSummary?: string | null;
    modelAttributionStatus: "complete" | "partial" | "inconsistent";
    unattributedModelTokens: number;
    dailyActivity: DailyActivityPoint[];
    modelsBreakdown: ModelShare[];
    quarterlyModels: QuarterlyModelBreakdown[];
    monthlyActivity: MonthlyActivityPoint[];
    intensityProgress: IntensityProgress | null;
    agentsBreakdown: AgentShare[];
    codexBehavior: PublicCodexBehavior | null;
    seedHash: string;
  };
}

export interface ValidationIssue {
  field: string;
  message: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function checkAllowedKeys(
  obj: Record<string, unknown>,
  allowed: readonly string[],
  prefix: string,
  issues: ValidationIssue[],
): void {
  const set = new Set(allowed);
  for (const k of Object.keys(obj)) {
    if (!set.has(k)) {
      issues.push({ field: prefix || "$", message: "Неизвестное поле" });
    }
  }
}

export function validateRecapConfig(config: unknown, requireCompleteUiLabels = true): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!config || typeof config !== "object") {
    return [{ field: "$", message: "recap.json must be a JSON object" }];
  }
  const c = config as Record<string, unknown>;
  checkAllowedKeys(
    c,
    ["schemaVersion", "meta", "uiLabels", "theme", "audio", "slides", "callback", "persona"],
    "",
    issues,
  );

  if (c.schemaVersion !== 1) {
    issues.push({ field: "schemaVersion", message: "must be 1" });
  }

  const meta = c.meta as Record<string, unknown> | undefined;
  if (!meta || typeof meta !== "object") {
    issues.push({ field: "meta", message: "must be an object" });
  } else {
    checkAllowedKeys(meta, ["yearLabel", "locale", "generatedBy", "autoStory"], "meta", issues);
    if (typeof meta.yearLabel !== "string" || !meta.yearLabel.trim()) {
      issues.push({ field: "meta.yearLabel", message: "must be a non-empty string" });
    }
    if (typeof meta.locale !== "string" || !normalizeLocale(meta.locale)) {
      issues.push({ field: "meta.locale", message: "must be a valid BCP 47 language tag" });
    } else {
      issues.push(...validateUiLabels(meta.locale, c.uiLabels, requireCompleteUiLabels));
    }
    if (meta.generatedBy !== "codex" && meta.generatedBy !== "agent" && meta.generatedBy !== "init-recap") {
      issues.push({
        field: "meta.generatedBy",
        message: 'must be "codex", "agent", or "init-recap"',
      });
    }
    if (meta.autoStory !== undefined) {
      if (!meta.autoStory || typeof meta.autoStory !== "object" || Array.isArray(meta.autoStory)) {
        issues.push({ field: "meta.autoStory", message: "must be an object" });
      } else {
        const story = meta.autoStory as Record<string, unknown>;
        checkAllowedKeys(story, ["id", "version", "locale"], "meta.autoStory", issues);
        if (typeof story.id !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(story.id)) {
          issues.push({ field: "meta.autoStory.id", message: "must be a rule ID" });
        }
        if (typeof story.version !== "number" || !Number.isSafeInteger(story.version) || story.version < 1) {
          issues.push({ field: "meta.autoStory.version", message: "must be a positive integer" });
        }
        if (typeof story.locale !== "string" || !normalizeLocale(story.locale)) {
          issues.push({ field: "meta.autoStory.locale", message: "must be a valid BCP 47 language tag" });
        }
      }
    }
  }

  const theme = c.theme as Record<string, unknown> | undefined;
  if (!theme || typeof theme !== "object") {
    issues.push({ field: "theme", message: "must be an object" });
  } else {
    checkAllowedKeys(
      theme,
      ["preset", "accent", "bgStart", "bgEnd", "backgroundStyle", "backgroundImagePath"],
      "theme",
      issues,
    );
    if (!VALID_THEME_PRESETS.includes(theme.preset as ThemePreset)) {
      issues.push({
        field: "theme.preset",
        message: `must be one of: ${VALID_THEME_PRESETS.join(", ")}`,
      });
    }
    if (!VALID_BACKGROUND_STYLES.includes(theme.backgroundStyle as BackgroundStyle)) {
      issues.push({
        field: "theme.backgroundStyle",
        message: `must be one of: ${VALID_BACKGROUND_STYLES.join(", ")}`,
      });
    }
    for (const colorKey of ["accent", "bgStart", "bgEnd"] as const) {
      const val = theme[colorKey];
      if (val !== undefined && (typeof val !== "string" || !HEX_COLOR_RE.test(val))) {
        issues.push({
          field: `theme.${colorKey}`,
          message: "must be a 6-digit hex color like #00E676",
        });
      }
    }
    if (
      theme.backgroundImagePath !== undefined &&
      (typeof theme.backgroundImagePath !== "string" || !theme.backgroundImagePath.trim())
    ) {
      issues.push({
        field: "theme.backgroundImagePath",
        message: "must be a non-empty string when provided",
      });
    }
    if (
      theme.backgroundStyle === "image" &&
      (typeof theme.backgroundImagePath !== "string" || !theme.backgroundImagePath.trim())
    ) {
      issues.push({
        field: "theme.backgroundImagePath",
        message: 'required when theme.backgroundStyle is "image"',
      });
    }
  }

  const audio = c.audio as Record<string, unknown> | undefined;
  if (!audio || typeof audio !== "object") {
    issues.push({ field: "audio", message: "must be an object" });
  } else {
    checkAllowedKeys(
      audio,
      ["mode", "customAudioPath", "audioStartSec", "fadeInSec", "fadeOutSec", "beatSync"],
      "audio",
      issues,
    );
    if (!VALID_AUDIO_MODES.includes(audio.mode as AudioMode)) {
      issues.push({
        field: "audio.mode",
        message: `must be one of: ${VALID_AUDIO_MODES.join(", ")}`,
      });
    }
    if (
      audio.customAudioPath !== undefined &&
      (typeof audio.customAudioPath !== "string" || !audio.customAudioPath.trim())
    ) {
      issues.push({
        field: "audio.customAudioPath",
        message: "must be a non-empty string when provided",
      });
    }
    if (
      audio.mode === "custom" &&
      (typeof audio.customAudioPath !== "string" || !audio.customAudioPath.trim())
    ) {
      issues.push({
        field: "audio.customAudioPath",
        message: 'required when audio.mode is "custom"',
      });
    }
    for (const numKey of ["audioStartSec", "fadeInSec", "fadeOutSec"] as const) {
      const val = audio[numKey];
      if (typeof val !== "number" || !Number.isFinite(val) || val < 0) {
        issues.push({
          field: `audio.${numKey}`,
          message: "must be a non-negative finite number",
        });
      }
    }
    if (typeof audio.beatSync !== "boolean") {
      issues.push({ field: "audio.beatSync", message: "must be a boolean" });
    }
  }

  const slides = c.slides;
  if (!Array.isArray(slides) || slides.length === 0) {
    issues.push({ field: "slides", message: "must be a non-empty array" });
  } else {
    let totalEnabledDuration = 0;
    let enabledCount = 0;
    const seenIds = new Set<string>();

    slides.forEach((rawSlide, idx) => {
      const prefix = `slides[${idx}]`;
      if (!rawSlide || typeof rawSlide !== "object") {
        issues.push({ field: prefix, message: "must be an object" });
        return;
      }
      const s = rawSlide as Record<string, unknown>;
      checkAllowedKeys(
        s,
        ["id", "type", "enabled", "durationSec", "posterTimeRatio", "eyebrow", "headline", "subline", "callout"],
        prefix,
        issues,
      );
      if (typeof s.id !== "string" || !s.id.trim()) {
        issues.push({ field: `${prefix}.id`, message: "must be a non-empty string" });
      } else if (seenIds.has(s.id)) {
        issues.push({ field: `${prefix}.id`, message: "Идентификатор слайда повторяется" });
      } else {
        seenIds.add(s.id);
      }

      if (!VALID_SLIDE_TYPES.includes(s.type as SlideType)) {
        issues.push({
          field: `${prefix}.type`,
          message: `Неизвестный тип слайда. Допустимы ${VALID_SLIDE_TYPES.join(", ")}.`,
        });
      }
      if (typeof s.enabled !== "boolean") {
        issues.push({ field: `${prefix}.enabled`, message: "must be a boolean" });
      }
      if (
        typeof s.durationSec !== "number" ||
        !Number.isFinite(s.durationSec) ||
        s.durationSec < 2 ||
        s.durationSec > 20
      ) {
        issues.push({
          field: `${prefix}.durationSec`,
          message: "must be a number between 2 and 20",
        });
      } else if (s.enabled === true) {
        totalEnabledDuration += s.durationSec;
        enabledCount += 1;
      }
      if (
        typeof s.posterTimeRatio !== "number" ||
        !Number.isFinite(s.posterTimeRatio) ||
        s.posterTimeRatio < 0.45 ||
        s.posterTimeRatio > 0.92
      ) {
        issues.push({
          field: `${prefix}.posterTimeRatio`,
          message: "must be a number between 0.45 and 0.92 (fully revealed card)",
        });
      }
      for (const tk of ["eyebrow", "headline", "subline"] as const) {
        if (typeof s[tk] !== "string") {
          issues.push({ field: `${prefix}.${tk}`, message: "must be a string" });
        }
      }
      if (s.callout !== undefined && typeof s.callout !== "string") {
        issues.push({ field: `${prefix}.callout`, message: "must be a string when present" });
      }
    });

    if (enabledCount === 0) {
      issues.push({ field: "slides", message: "at least one slide must be enabled" });
    }
    if (totalEnabledDuration > MAX_TOTAL_DURATION_SEC) {
      issues.push({
        field: "slides",
        message: `total enabled duration ${totalEnabledDuration.toFixed(1)}s exceeds ${MAX_TOTAL_DURATION_SEC}s Stories limit`,
      });
    }
  }

  const callback = c.callback as Record<string, unknown> | undefined;
  if (!callback || typeof callback !== "object") {
    issues.push({ field: "callback", message: "must be an object" });
  } else {
    checkAllowedKeys(callback, ["openingHook", "closingLine"], "callback", issues);
    if (typeof callback.openingHook !== "string" || !callback.openingHook.trim()) {
      issues.push({ field: "callback.openingHook", message: "must be a non-empty string" });
    }
    if (typeof callback.closingLine !== "string" || !callback.closingLine.trim()) {
      issues.push({ field: "callback.closingLine", message: "must be a non-empty string" });
    }
  }

  const persona = c.persona as Record<string, unknown> | undefined;
  if (!persona || typeof persona !== "object") {
    issues.push({ field: "persona", message: "must be an object" });
  } else {
    checkAllowedKeys(persona, ["title", "proofTemplate", "engineeringTheme"], "persona", issues);
    if (typeof persona.title !== "string" || !persona.title.trim()) {
      issues.push({ field: "persona.title", message: "must be a non-empty string" });
    }
    if (typeof persona.proofTemplate !== "string" || !persona.proofTemplate.trim()) {
      issues.push({ field: "persona.proofTemplate", message: "must be a non-empty string" });
    }
    if (persona.engineeringTheme !== undefined && typeof persona.engineeringTheme !== "string") {
      issues.push({
        field: "persona.engineeringTheme",
        message: "must be a string when provided",
      });
    }
  }

  return issues;
}
