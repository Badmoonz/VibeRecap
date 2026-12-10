import { createI18n, getPayloadI18n, type TextRange, type UiLabelKey } from "../shared/i18n.ts";
import { formatPlayerClock } from "../shared/i18n-player.ts";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  deriveMetrics,
  type LintBlocklist,
  type StatsReportV3,
  validateStatsAndBlocklist,
} from "../shared/stats-schema.ts";
import {
  type BundledAudioTrack,
  MAX_TEXT_LENGTH,
  type PublicCodexBehavior,
  type PublicRecapPayload,
  type PublicResolvedSlide,
  type RecapConfig,
  type SlideType,
  validateRecapConfig,
  type ValidationIssue,
} from "../shared/recap-schema.ts";
import { formatPercentage, resolveTemplateString } from "../shared/template-resolve.ts";
import {
  type PrivacyViolation, runPrivacyLintGuard, runRecapInputPrivacyLintGuard,
} from "../shared/privacy-lint.ts";
import { defaultCardCoverage, findUnsupportedAutoStory } from "./default-recap.ts";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AUDIO_BYTES = 12 * 1024 * 1024; // 12 MB

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const AUDIO_MIME_BY_EXT: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
};

export interface BuildPreparationResult {
  payload: PublicRecapPayload | null;
  validationIssues: ValidationIssue[];
  privacyViolations: PrivacyViolation[];
  warnings: string[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const BUNDLED_AUDIO_SPECS = [
  {
    id: "vibe-beat-1",
    label: "VibeBeat 1 · Electro Breakbeat",
    relPath: "assets/default-track.m4a",
    defaultStartSec: 10,
  },
  {
    id: "vibe-beat-2",
    label: "VibeBeat 2 · Big Beat Drive",
    relPath: "assets/default-track-2.m4a",
    defaultStartSec: 18,
  },
  {
    id: "vibe-beat-3",
    label: "VibeBeat 3 · Acid Synth Drive",
    relPath: "assets/default-track-3.m4a",
    defaultStartSec: 10,
  },
] as const;

function findPackageRoot(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 4; i++) {
    if (
      fs.existsSync(path.join(dir, "package.json")) ||
      (fs.existsSync(path.join(dir, "prebuilt", "cli.mjs")) && fs.existsSync(path.join(dir, "assets")))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

function bundledAudioSpec(resolved: string, pkgRoot: string) {
  return BUNDLED_AUDIO_SPECS.find(({ relPath }) => path.resolve(pkgRoot, relPath) === resolved);
}

function resolveMediaPath(filePath: string, pkgRoot: string): string {
  if (path.isAbsolute(filePath)) return path.resolve(filePath);
  const pkgCandidate = path.resolve(pkgRoot, filePath);
  if (bundledAudioSpec(pkgCandidate, pkgRoot) && fs.existsSync(pkgCandidate)) return pkgCandidate;

  const cwdCandidate = path.resolve(process.cwd(), filePath);
  return fs.existsSync(cwdCandidate) ? cwdCandidate : pkgCandidate;
}

function loadBundledAudioTracks(pkgRoot: string): BundledAudioTrack[] {
  const result: BundledAudioTrack[] = [];
  for (const spec of BUNDLED_AUDIO_SPECS) {
    const abs = path.resolve(pkgRoot, spec.relPath);
    if (!fs.existsSync(abs)) continue;
    const stat = fs.statSync(abs);
    if (!stat.isFile() || stat.size > MAX_AUDIO_BYTES) continue;
    const ext = path.extname(abs).toLowerCase();
    const mime = AUDIO_MIME_BY_EXT[ext];
    if (!mime) continue;
    const buf = fs.readFileSync(abs);
    result.push({
      id: spec.id,
      label: spec.label,
      dataUrl: `data:${mime};base64,${buf.toString("base64")}`,
      defaultStartSec: spec.defaultStartSec,
    });
  }
  return result;
}

function readMediaAsDataUrl(
  resolved: string,
  allowedMimes: Record<string, string>,
  maxBytes: number,
  field: string,
  issues: ValidationIssue[],
  warnings: string[],
): string | undefined {
  if (!fs.existsSync(resolved)) {
    issues.push({ field, message: "файл не найден" });
    return undefined;
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    issues.push({ field, message: "path must point to a regular file" });
    return undefined;
  }
  if (stat.size > maxBytes) {
    const mb = (stat.size / (1024 * 1024)).toFixed(1);
    const limitMb = (maxBytes / (1024 * 1024)).toFixed(0);
    issues.push({
      field,
      message: `file size ${mb} MB exceeds ${limitMb} MB embed limit`,
    });
    return undefined;
  }
  const ext = path.extname(resolved).toLowerCase();
  const mime = allowedMimes[ext];
  if (!mime) {
    issues.push({
      field,
      message: `Неподдерживаемое расширение файла. Допустимы ${Object.keys(allowedMimes).join(", ")}.`,
    });
    return undefined;
  }
  const buf = fs.readFileSync(resolved);
  const mb = (stat.size / (1024 * 1024)).toFixed(2);
  if (field === "audio.customAudioPath") {
    warnings.push(
      `Встраивается пользовательский аудиофайл (${mb} МБ, base64 целиком внутри HTML, включая метаданные).`,
    );
  } else if (field === "theme.backgroundImagePath") {
    warnings.push(
      `Встраивается пользовательское изображение (${mb} МБ, base64 целиком внутри HTML, включая EXIF/метаданные).`,
    );
  }
  return `data:${mime};base64,${buf.toString("base64")}`;
}

export function preparePublicPayload(
  stats: StatsReportV3,
  recap: RecapConfig,
  blocklist: LintBlocklist,
): BuildPreparationResult {
  const inputIssues = validateStatsAndBlocklist(stats, blocklist);
  const configIssues = validateRecapConfig(recap);
  const validationIssues = [...inputIssues, ...configIssues];
  const warnings: string[] = [];

  const privateInputs = inputIssues.length === 0 ? runRecapInputPrivacyLintGuard(recap, blocklist) : [];
  if (validationIssues.length > 0 || privateInputs.length > 0) {
    return { payload: null, validationIssues, privacyViolations: privateInputs, warnings };
  }

  const i18n = createI18n(recap.meta.locale, recap.uiLabels);
  const canonical = deriveMetrics(stats);
  const derived = deriveMetrics(stats, i18n);
  const unsupportedClaim = findUnsupportedAutoStory(recap, canonical.metrics, stats);
  if (unsupportedClaim) {
    validationIssues.push({
      field: unsupportedClaim,
      message: "Текущая статистика больше не подтверждает основание автосценария.",
    });
  }
  const { reasoningShareOfOutputPct, totalCacheReadSharePct } = derived.metrics;
  const m = {
    ...derived.metrics,
    delegationRatio: derived.metrics.delegationRatio === null ? null
      : i18n.number(derived.metrics.delegationRatio, { useGrouping: false }),
    reasoningShareOfOutputPct: reasoningShareOfOutputPct === null ? null : formatPercentage(reasoningShareOfOutputPct, i18n),
    totalCacheReadSharePct: totalCacheReadSharePct === null ? null : formatPercentage(totalCacheReadSharePct, i18n),
  };
  const generatedText = new Map<string, TextRange[]>();
  const { trustedMetricKeys, metricRanges } = derived;
  const resolveText = (template: string, field: string, publicField = field, visible = true): string => {
    const ranges: TextRange[] = [];
    const issues = visible ? validationIssues : [];
    const text = resolveTemplateString(template, m, field, issues, (key, start, end) => {
      if (trustedMetricKeys.has(key)) {
        ranges.push({ start, end });
      } else {
        for (const range of metricRanges[key as keyof typeof m] ?? []) {
          ranges.push({ start: start + range.start, end: start + range.end });
        }
      }
    }, i18n);
    if (!visible && issues.length) return "";
    if (ranges.length) generatedText.set(publicField, ranges);
    return text;
  };
  const markGenerated = (field: string, value: string) => {
    generatedText.set(field, [{ start: 0, end: value.length }]);
  };
  const markMetric = (field: string, key: keyof typeof m) => {
    const value = m[key];
    if (typeof value !== "string") return;
    if (trustedMetricKeys.has(key)) markGenerated(field, value);
    else if (metricRanges[key]) generatedText.set(field, metricRanges[key]);
  };

  const checkLen = (val: string, limit: number, field: string) => {
    if (val.length > limit) {
      validationIssues.push({
        field,
        message: `resolved text length ${val.length} exceeds ${limit} chars (risk of Canvas overflow)`,
      });
    }
  };

  const resolvedYearLabel = resolveText(recap.meta.yearLabel, "meta.yearLabel");
  if (resolvedYearLabel !== derived.periodLabel) {
    warnings.push(
      "meta.yearLabel отличается от периода в stats.json (при смене периода обновите recap.json).",
    );
  }

  const resolvedSlides: PublicResolvedSlide[] = [];
  const coverage: Partial<Record<SlideType, boolean>> = defaultCardCoverage(canonical);
  for (let i = 0; i < recap.slides.length; i++) {
    const s = recap.slides[i]!;
    if (!s.enabled) continue;
    const prefix = `slides[${i}]`;
    if (recap.meta.generatedBy === "init-recap" && coverage[s.type] === false) {
      validationIssues.push({
        field: `${prefix}.enabled`,
        message: "Для этой карточки в текущей статистике нет данных.",
      });
      continue;
    }
    const publicPrefix = `slides[${resolvedSlides.length}]`;
    const eyebrow = resolveText(s.eyebrow, `${prefix}.eyebrow`, `${publicPrefix}.eyebrow`);
    const headline = resolveText(s.headline, `${prefix}.headline`, `${publicPrefix}.headline`);
    const subline = resolveText(s.subline, `${prefix}.subline`, `${publicPrefix}.subline`);
    const callout = s.callout === undefined ? undefined
      : resolveText(s.callout, `${prefix}.callout`, `${publicPrefix}.callout`);

    checkLen(eyebrow, MAX_TEXT_LENGTH.eyebrow, `${prefix}.eyebrow`);
    checkLen(headline, MAX_TEXT_LENGTH.headline, `${prefix}.headline`);
    checkLen(subline, MAX_TEXT_LENGTH.subline, `${prefix}.subline`);
    if (callout !== undefined) {
      checkLen(callout, MAX_TEXT_LENGTH.callout, `${prefix}.callout`);
    }

    resolvedSlides.push({
      id: s.id,
      type: s.type,
      durationSec: s.durationSec,
      posterTimeRatio: s.posterTimeRatio,
      eyebrow,
      headline,
      subline,
      callout,
    });
  }

  // Validate the fallbacks Canvas will use. Preserve resolvable hidden metadata for old scenarios.
  const personaSlides = resolvedSlides.filter(({ type }) => type === "persona");
  const summarySlides = resolvedSlides.filter(({ type }) => type === "summary");
  const openingHook = resolveText(recap.callback.openingHook, "callback.openingHook", "callback.openingHook", false);
  const closingLine = resolveText(recap.callback.closingLine, "callback.closingLine", "callback.closingLine",
    summarySlides.some(({ subline }) => !subline));
  const personaTitle = resolveText(recap.persona.title, "persona.title", "persona.title",
    [...personaSlides, ...summarySlides].some(({ headline }) => !headline));
  const personaProof = resolveText(recap.persona.proofTemplate, "persona.proofTemplate", "persona.proof",
    personaSlides.some(({ subline }) => !subline));
  const personaTheme = recap.persona.engineeringTheme === undefined ? undefined
    : resolveText(recap.persona.engineeringTheme, "persona.engineeringTheme", "persona.engineeringTheme",
      personaSlides.some(({ callout }) => !callout));

  checkLen(personaTitle, MAX_TEXT_LENGTH.title, "persona.title");
  checkLen(personaProof, MAX_TEXT_LENGTH.proof, "persona.proofTemplate");
  if (personaTheme !== undefined) {
    checkLen(personaTheme, MAX_TEXT_LENGTH.engineeringTheme, "persona.engineeringTheme");
  }
  checkLen(closingLine, MAX_TEXT_LENGTH.closingLine, "callback.closingLine");

  // Embed media ONLY when its mode is explicitly active (prevents stale paths overriding theme/audio mode!)
  const pkgRoot = findPackageRoot();
  let backgroundImageDataUrl: string | undefined;
  if (recap.theme.backgroundStyle === "image" && recap.theme.backgroundImagePath) {
    backgroundImageDataUrl = readMediaAsDataUrl(
      resolveMediaPath(recap.theme.backgroundImagePath, pkgRoot),
      IMAGE_MIME_BY_EXT,
      MAX_IMAGE_BYTES,
      "theme.backgroundImagePath",
      validationIssues,
      warnings,
    );
  }

  const bundledTracks = loadBundledAudioTracks(pkgRoot);

  let customAudioDataUrl: string | undefined;
  let defaultBundledTrackId: string | undefined;
  if (recap.audio.mode === "custom" && recap.audio.customAudioPath) {
    const resolved = resolveMediaPath(recap.audio.customAudioPath, pkgRoot);
    const spec = bundledAudioSpec(resolved, pkgRoot);
    if (spec && bundledTracks.some(({ id }) => id === spec.id)) {
      defaultBundledTrackId = spec.id;
    } else {
      customAudioDataUrl = readMediaAsDataUrl(
        resolved,
        AUDIO_MIME_BY_EXT,
        MAX_AUDIO_BYTES,
        "audio.customAudioPath",
        validationIssues,
        warnings,
      );
    }
  }

  if (validationIssues.length > 0) {
    return { payload: null, validationIssues, privacyViolations: [], warnings };
  }

  const observed = stats.codexBehavior;
  let codexBehavior: PublicCodexBehavior | null = null;
  if (observed?.status === "disabled" || observed?.status === "unavailable") {
    codexBehavior = { source: observed.source, status: observed.status };
  } else if (observed && m.totalToolCalls !== null && observed.humanPromptsCount !== null &&
    m.compactionsCount !== null && observed.signatureSessions !== null) {
    const { signaturePairFrom, signaturePairTo } = observed;
    codexBehavior = {
      source: observed.source,
      status: observed.status,
      label: m.behaviorLabel!,
      observedSessions: observed.observedSessions,
      totalToolCalls: m.totalToolCalls,
      humanPromptsCount: observed.humanPromptsCount,
      delegationRatio: derived.metrics.delegationRatio,
      compactionsCount: m.compactionsCount,
      topToolClassesSummary: m.topToolClassesSummary,
      hourlyStarts24: observed.hourlyStarts24,
      peakWindowLabel: m.peakWindowLabel,
      firstMoveClass: observed.firstMoveClass,
      signaturePair: signaturePairFrom && signaturePairTo ? [signaturePairFrom, signaturePairTo] : null,
      signatureSessions: observed.signatureSessions,
      totalMcpCalls: m.totalMcpCalls ?? 0,
      topMcpServers: observed.topMcpServers.slice(0, 3),
      topSkills: observed.topSkills.slice(0, 3),
      toolClassCounts: observed.toolClassCounts,
      peakDay: derived.peakDay,
    };
  }

  // Strictly allowlisted public payload construction (no raw pass-through of arbitrary JSON fields!)
  const payload: PublicRecapPayload = {
    schemaVersion: 1,
    meta: {
      yearLabel: resolvedYearLabel,
      locale: recap.meta.locale,
    },
    uiLabels: recap.uiLabels,
    period: {
      mode: stats.period.mode,
      year: stats.period.year,
      label: derived.periodLabel,
      startDate: stats.period.startDate,
      endDate: stats.period.endDate,
      spanDays: stats.period.spanDays,
      shortHistory: stats.period.shortHistory,
      empty: stats.period.empty,
    },
    theme: {
      preset: recap.theme.preset,
      accent: recap.theme.accent,
      bgStart: recap.theme.bgStart,
      bgEnd: recap.theme.bgEnd,
      backgroundStyle: recap.theme.backgroundStyle,
      backgroundImageDataUrl,
    },
    audio: {
      mode: recap.audio.mode,
      customAudioDataUrl,
      bundledTracks: bundledTracks.length > 0 ? bundledTracks : undefined,
      defaultBundledTrackId,
      audioStartSec: recap.audio.audioStartSec,
      fadeInSec: recap.audio.fadeInSec,
      fadeOutSec: recap.audio.fadeOutSec,
      beatSync: recap.audio.beatSync,
    },
    slides: resolvedSlides,
    callback: {
      openingHook,
      closingLine,
    },
    persona: {
      title: personaTitle,
      proof: personaProof,
      engineeringTheme: personaTheme,
    },
    stats: {
      usageLabel: derived.usageLabel,
      reportedSessionsLabel: derived.reportedSessionsLabel,
      activeDays: stats.usage.activeDays,
      reportedSessions: stats.usage.reportedSessions,
      totalTokens: stats.usage.totalTokens,
      inputTokens: stats.usage.inputTokens,
      outputTokens: stats.usage.outputTokens,
      cacheCreationTokens: stats.usage.cacheCreationTokens,
      cacheReadTokens: stats.usage.cacheReadTokens,
      breakdownInconsistent: stats.usage.breakdownInconsistent,
      cacheHitRatePct: stats.usage.cacheHitRatePct,
      reasoningOutputTokens: stats.usage.reasoningOutputTokens,
      longestStreakDays: stats.usage.longestStreakDays,
      topModel: m.topModel,
      topModelTokens: m.topModelTokens ?? 0,
      topModelSharePct: m.topModelSharePct,
      distinctModelsCount: m.distinctModelsCount,
      topEngineeringTopicsSummary: m.topEngineeringTopicsSummary,
      modelAttributionStatus: stats.usage.modelAttributionStatus,
      unattributedModelTokens: stats.usage.unattributedModelTokens,
      dailyActivity: stats.usage.days,
      modelsBreakdown: derived.modelsBreakdown,
      quarterlyModels: derived.quarterlyModels,
      monthlyActivity: derived.monthlyActivity,
      intensityProgress: derived.intensityProgress,
      agentsBreakdown: derived.agentsBreakdown,
      codexBehavior,
      seedHash: stats.seedHash,
    },
  };

  markMetric("stats.usageLabel", "usageLabel");
  markMetric("stats.reportedSessionsLabel", "reportedSessionsLabel");
  markMetric("stats.topEngineeringTopicsSummary", "topEngineeringTopicsSummary");
  if (codexBehavior?.status === "complete" || codexBehavior?.status === "partial") {
    markMetric("stats.codexBehavior.label", "behaviorLabel");
    markMetric("stats.codexBehavior.peakWindowLabel", "peakWindowLabel");
    markMetric("stats.codexBehavior.topToolClassesSummary", "topToolClassesSummary");
    markMetric("stats.codexBehavior.peakDay.spanFormatted", "peakDaySpanFormatted");
  }
  derived.monthlyActivity.forEach(({ label }, index) => markGenerated(`stats.monthlyActivity[${index}].label`, label));
  derived.quarterLabels.forEach(({ ranges }, index) => {
    generatedText.set(`stats.quarterlyModels[${index}].label`, ranges);
  });
  const progress = derived.intensityProgress;
  if (progress) {
    markGenerated("stats.intensityProgress.earlyPeriodLabel", progress.earlyPeriodLabel);
    markGenerated("stats.intensityProgress.recentPeriodLabel", progress.recentPeriodLabel);
    markGenerated("stats.intensityProgress.peakMonthLabel", progress.peakMonthLabel);
  }
  if (derived.peakDay) markGenerated("stats.codexBehavior.peakDay.label", derived.peakDay.label);

  const privacyViolations = runPrivacyLintGuard(payload, blocklist, generatedText);
  if (privacyViolations.length > 0) {
    return { payload: null, validationIssues: [], privacyViolations, warnings };
  }

  return { payload, validationIssues: [], privacyViolations: [], warnings };
}

function escapeInlineJson(json: string): string {
  return json
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeInlineScript(js: string): string {
  return js.replace(/<\/script/gi, "<\\/script");
}

async function loadPlayerBrowserBundle(repoRoot: string): Promise<string> {
  const prebuiltPath = path.join(repoRoot, "prebuilt", "player.js");
  if (process.env.RECAP_DEV_REBUILD !== "1" && fs.existsSync(prebuiltPath)) {
    const prebuilt = fs.readFileSync(prebuiltPath, "utf8");
    if (prebuilt.trim().length > 0) {
      return prebuilt;
    }
  }

  // Fallback for local source development when prebuilt/player.js is absent or RECAP_DEV_REBUILD=1
  const esbuildPkg = "esbuild";
  let esbuildMod: {
    build: (opts: Record<string, unknown>) => Promise<{ outputFiles?: Array<{ text: string }> }>;
  };
  try {
    esbuildMod = (await import(esbuildPkg)) as typeof esbuildMod;
  } catch {
    throw new Error(
      "Не найден предсобранный бандл плеера и не установлен esbuild. Выполните npm run build:prebuilt.",
    );
  }

  const playerEntry = path.join(repoRoot, "src", "player", "main.ts");
  const built = await esbuildMod.build({
    entryPoints: [playerEntry],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: ["chrome120", "edge120", "safari17"],
    minify: true,
    sourcemap: false,
  });

  const jsCode = built.outputFiles?.[0]?.text;
  if (!jsCode) {
    throw new Error("esbuild produced empty browser bundle");
  }
  return jsCode;
}

export async function buildStandaloneHtml(options: {
  repoRoot: string;
  payload: PublicRecapPayload;
  outHtmlPath: string;
}): Promise<{ outHtmlPath: string; bytes: number }> {
  const jsCode = await loadPlayerBrowserBundle(options.repoRoot);

  const safePayloadJson = escapeInlineJson(JSON.stringify(options.payload));
  const safeJs = escapeInlineScript(jsCode);
  const i18n = getPayloadI18n(options.payload);
  const ui = (key: UiLabelKey, params?: Record<string, string | number>) => escapeHtml(i18n.t(key, params));
  const safeTitleHtml = ui("player.title", { period: options.payload.meta.yearLabel });
  const duration = options.payload.slides.reduce((sum, slide) => sum + slide.durationSec, 0);
  const muted = options.payload.audio.mode === "mute";

  const html = `<!DOCTYPE html>
<!-- VibeRecap (MIT License, https://github.com/Badmoonz/VibeRecap) · bundles mp4-muxer (MIT License) -->
<html lang="${escapeHtml(i18n.locale)}" dir="${i18n.direction}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${safeTitleHtml}</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #070b0f;
      --panel: #101720;
      --panel-border: rgba(255, 255, 255, 0.11);
      --text: #f3f7fa;
      --muted: #93a4b8;
      --accent: #00e676;
      --accent-soft: rgba(0, 230, 118, 0.16);
      --danger: #ff5c7a;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background: radial-gradient(circle at 20% 0%, #102027 0%, #070b0f 65%);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans CJK JP", "Yu Gothic", "Hiragino Sans", Arial, sans-serif;
    }
    .app {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 28px;
      min-height: 100vh;
      padding: 20px;
    }
    .stage-wrap {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }
    .phone-frame {
      position: relative;
      width: min(410px, calc((100vh - 70px) * 9 / 16), calc(100vw - 32px));
      aspect-ratio: 9 / 16;
      border-radius: 26px;
      overflow: hidden;
      background: #05080b;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.14);
      user-select: none;
      -webkit-user-select: none;
      touch-action: manipulation;
    }
    #recap-canvas {
      width: 100%;
      height: 100%;
      display: block;
      cursor: pointer;
    }
    .story-bars {
      position: absolute;
      top: 12px;
      left: 14px;
      right: 14px;
      display: flex;
      gap: 5px;
      pointer-events: none;
      z-index: 4;
    }
    .story-bar {
      flex: 1;
      height: 3px;
      border-radius: 99px;
      background: rgba(255, 255, 255, 0.24);
      overflow: hidden;
    }
    .story-bar-fill {
      width: 0%;
      height: 100%;
      background: #ffffff;
      border-radius: 99px;
    }
    .panel {
      width: min(360px, 100vw - 32px);
      background: var(--panel);
      border: 1px solid var(--panel-border);
      border-radius: 20px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    .panel h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .panel .subtitle {
      margin: 4px 0 0;
      font-size: 13px;
      color: var(--muted);
      line-height: 1.4;
    }
    .section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--panel-border);
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .row {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    button {
      appearance: none;
      border: 1px solid var(--panel-border);
      background: rgba(255, 255, 255, 0.06);
      color: var(--text);
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      padding: 10px 13px;
      border-radius: 12px;
      cursor: pointer;
      transition: background 0.15s ease, transform 0.1s ease, border-color 0.15s ease;
    }
    button:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.24);
    }
    button:active:not(:disabled) { transform: scale(0.98); }
    button:disabled { opacity: 0.45; cursor: not-allowed; }
    button.primary {
      background: var(--accent);
      color: #05130b;
      border-color: transparent;
      width: 100%;
    }
    button.primary:hover:not(:disabled) {
      background: #27f28e;
    }
    button.danger {
      background: rgba(255, 92, 122, 0.18);
      color: #ff99ac;
      border-color: rgba(255, 92, 122, 0.4);
    }
    .pill-group {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .pill-group button {
      padding: 6px 10px;
      font-size: 12px;
      flex: 1;
    }
    .pill-group button.active {
      background: var(--accent-soft);
      border-color: var(--accent);
      color: #d9ffe9;
    }
    select.track-select {
      width: 100%;
      appearance: none;
      background: rgba(255, 255, 255, 0.06);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 9px 32px 9px 12px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      outline: none;
      background-image: linear-gradient(45deg, transparent 50%, var(--muted) 50%), linear-gradient(135deg, var(--muted) 50%, transparent 50%);
      background-position: calc(100% - 16px) 50%, calc(100% - 11px) 50%;
      background-size: 5px 5px, 5px 5px;
      background-repeat: no-repeat;
    }
    html[dir="rtl"] select.track-select {
      padding: 9px 12px 9px 32px;
      background-position: 11px 50%, 16px 50%;
    }
    select.track-select:hover, select.track-select:focus {
      border-color: var(--accent);
    }
    select.track-select option {
      background: #101620;
      color: var(--text);
    }
    .slider-row {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .slider-row input[type="range"] {
      flex: 1;
      accent-color: var(--accent);
    }
    .status-box {
      font-size: 12px;
      line-height: 1.45;
      color: var(--muted);
      background: rgba(255, 255, 255, 0.04);
      border-radius: 10px;
      padding: 9px 11px;
      min-height: 36px;
      word-break: break-word;
    }
    .status-box strong { color: var(--text); }
    .progress-track {
      width: 100%;
      height: 6px;
      border-radius: 99px;
      background: rgba(255, 255, 255, 0.1);
      overflow: hidden;
      display: none;
    }
    .progress-track.visible { display: block; }
    .progress-fill {
      height: 100%;
      width: 0%;
      background: var(--accent);
      transition: width 0.08s linear;
    }
    .hint {
      font-size: 11px;
      color: var(--muted);
      line-height: 1.4;
    }
    @media (max-width: 860px) {
      .app { flex-direction: column; padding: 14px 10px 32px; gap: 16px; }
      .phone-frame { width: min(390px, calc(100vw - 24px)); }
    }
  </style>
</head>
<body>
  <div class="app">
    <div class="stage-wrap">
      <div class="phone-frame" id="phone-frame">
        <div class="story-bars" id="story-bars" aria-hidden="true"></div>
        <canvas id="recap-canvas" width="1080" height="1920" aria-label="${ui("player.canvas")}"></canvas>
      </div>
    </div>

    <aside class="panel">
      <div>
        <h1 id="panel-title">${safeTitleHtml}</h1>
        <p class="subtitle" id="panel-subtitle">${ui("player.subtitle")}</p>
      </div>

      <div class="section">
        <div class="section-title">${ui("player.section.playback")}</div>
        <div class="row">
          <button id="btn-prev" title="${ui("player.controls.previous")}" aria-label="${ui("player.controls.previous")}">${i18n.direction === "rtl" ? "→" : "←"}</button>
          <button id="btn-play" style="flex:1">${ui("player.controls.pause")}</button>
          <button id="btn-next" title="${ui("player.controls.next")}" aria-label="${ui("player.controls.next")}">${i18n.direction === "rtl" ? "←" : "→"}</button>
          <button id="btn-restart" title="${ui("player.controls.restart")}" aria-label="${ui("player.controls.restart")}">↺</button>
        </div>
        <div class="hint" id="slide-counter">${ui("player.controls.slideCounter", {
          current: i18n.number(Math.min(1, options.payload.slides.length)),
          total: i18n.number(options.payload.slides.length),
          elapsed: formatPlayerClock(0, i18n),
          duration: formatPlayerClock(duration, i18n),
        })}</div>
      </div>

      <div class="section">
        <div class="section-title">${ui("player.section.theme")}</div>
        <div class="pill-group" id="theme-pills"></div>
      </div>

      <div class="section">
        <div class="section-title">${ui("player.section.audio")}</div>
        <select id="select-audio-track" class="track-select" aria-label="${ui("player.audio.trackPicker")}"></select>
        <div class="row">
          <button id="btn-mute" aria-pressed="${muted}">${ui(muted ? "player.audio.muteOff" : "player.audio.muteOn")}</button>
          <button id="btn-pick-audio" style="flex:1">${ui("player.audio.pickCustom")}</button>
          <input id="input-audio" type="file" accept="audio/*" aria-label="${ui("player.audio.pickCustom")}" hidden />
        </div>
        <div class="slider-row" id="audio-start-row" style="display:none">
          <span>${ui("player.audio.start")}</span>
          <input id="input-audio-start" type="range" min="0" max="180" step="1" value="0" aria-label="${ui("player.audio.startAt")}" />
          <span id="audio-start-val">${ui("player.audio.seconds", { count: i18n.number(0) })}</span>
        </div>
        <div class="hint" id="audio-info">${ui("player.audio.loading")}</div>
      </div>

      <div class="section">
        <div class="section-title">${ui("player.section.export")}</div>
        <button id="btn-export-video" class="primary">${ui("player.export.downloadMp4")}</button>
        <div class="row" id="export-cancel-row" style="display:none">
          <button id="btn-cancel-export" class="danger" style="width:100%">${ui("player.export.cancel")}</button>
        </div>
        <div class="progress-track" id="export-progress-track" role="progressbar" aria-label="${ui("player.export.progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="progress-fill" id="export-progress-fill"></div>
        </div>
        <div class="row">
          <button id="btn-export-png" style="flex:1">${ui("player.export.currentPng")}</button>
          <button id="btn-export-zip" style="flex:1">${ui("player.export.allZip")}</button>
        </div>
        <div class="status-box" id="export-status" role="status">${ui("player.export.ready")}</div>
      </div>
    </aside>
  </div>

  <script id="recap-payload" type="application/json">${safePayloadJson}</script>
  <script>${safeJs}</script>
</body>
</html>
`;

  fs.mkdirSync(path.dirname(options.outHtmlPath), { recursive: true });
  fs.writeFileSync(options.outHtmlPath, html, "utf8");
  return { outHtmlPath: options.outHtmlPath, bytes: Buffer.byteLength(html, "utf8") };
}
