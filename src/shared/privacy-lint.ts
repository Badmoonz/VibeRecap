import { displayPeriodDetails, SOURCE_IDS, type LintBlocklist, type StatsReportV3 } from "./stats-schema.ts";
import type { PublicRecapPayload, RecapConfig } from "./recap-schema.ts";
import { EN_LABELS, getPayloadI18n, TOOL_CLASS_KEYS, validatedUiLabelSlotRanges, type TextRange } from "./i18n.ts";
import { standardLocaleRanges } from "./locale.ts";
import { isRegisteredSourceLabel } from "./source-labels.ts";

export interface PrivacyViolation {
  field: string;
  reason: string;
}

const PATH_PATTERNS: Array<{ reason: string; regex: RegExp }> = [
  {
    reason: "local POSIX filesystem path",
    regex: /(?:^|[^A-Za-z0-9_])\/(?:Users|home|Volumes|private|var|opt|etc|tmp)\/[^\s"'`)]+/i,
  },
  {
    reason: "local Windows filesystem path",
    regex: /(?:^|[^A-Za-z0-9_])[A-Za-z]:\\[^\s"'`)]+/,
  },
  { reason: "tilde home path", regex: /(?:^|[^A-Za-z0-9_])~\/[^\s"'`)]+/ },
  { reason: "raw MCP tool slug", regex: /\bmcp__[a-zA-Z0-9_-]+__[a-zA-Z0-9_-]+\b/ },
];

const SECRET_PATTERNS: Array<{ reason: string; regex: RegExp }> = [
  { reason: "URL with credentials", regex: /\bhttps?:\/\/[^/\s:@]+:[^/\s@]+@[^\s]+/i },
  { reason: "Bearer/Auth token", regex: /\bBearer\s+[A-Za-z0-9._-]{16,}\b/i },
  {
    reason: "API key prefix",
    regex: /\b(?:sk-|ghp_|gho_|glpat-|xox[baprs]-|AKIA)[A-Za-z0-9_-]{8,}\b/,
  },
  { reason: "PEM private key", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  {
    reason: "secret assignment",
    regex: /\b(?:password|passwd|secret|api_key|apikey|access_token|private_key)\s*[:=]\s*["']?[^\s"']{6,}/i,
  },
];

export function detectSensitivePattern(value: string): string | null {
  for (const rule of PATH_PATTERNS) {
    if (rule.regex.test(value)) return rule.reason;
  }
  for (const rule of SECRET_PATTERNS) {
    if (rule.regex.test(value)) return rule.reason;
  }
  return null;
}

const PRODUCT_BRAND_TOKENS = new Set(["viberecap", "vibe-recap", "codex", "recap"]);

function isClosedSchemaField(fieldPath: string): boolean {
  return (
    fieldPath === "theme.preset" ||
    fieldPath === "theme.backgroundStyle" ||
    fieldPath === "audio.mode" ||
    fieldPath === "meta.generatedBy" ||
    fieldPath === "period.mode" ||
    fieldPath === "stats.timezone" ||
    /^slides\[\d+\]\.type$/.test(fieldPath)
  );
}

function isStructuredCalendarValue(field: string, value: string): boolean {
  if (
    /^(?:period\.(?:startDate|endDate)|stats\.(?:dailyActivity\[\d+\]\.date|(?:codexBehavior\.)?peakDay\.date))$/.test(field)
  ) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value);
  }
  if (/^stats\.(?:monthlyActivity\[\d+\]\.month|intensityProgress\.peakMonth)$/.test(field)) {
    return /^\d{4}-\d{2}$/.test(value);
  }
  return /^stats\.quarterlyModels\[\d+\]\.quarter$/.test(field) && /^\d{4}-Q[1-4]$/.test(value);
}

function isGeneratedAlias(field: string, value: string, blocklist: LintBlocklist): boolean {
  if (/^custom-model-[1-9]\d*$/.test(value) && blocklist.allowedModelNames.includes(value)) {
    return field === "stats.topModel" ||
      /^scanner\.allowedModelNames\[\d+\]$/.test(field) ||
      /^(?:scanner\.usage\.models|stats\.modelsBreakdown)\[\d+\]\.model$/.test(field) ||
      /^(?:scanner\.usage|stats)\.quarterlyModels\[\d+\]\.(?:topModel|models\[\d+\]\.model)$/.test(field);
  }
  if (/^private-mcp-[1-9]\d*$/.test(value) && blocklist.allowedMcpNames.includes(value)) {
    return /^(?:(?:scanner|stats)\.codexBehavior\.topMcpServers\[\d+\]\.name|scanner\.allowedMcpNames\[\d+\])$/.test(field);
  }
  return /^private-skill-[1-9]\d*$/.test(value) && blocklist.allowedSkillNames.includes(value) &&
    /^(?:(?:scanner|stats)\.codexBehavior\.topSkills\[\d+\]\.name|scanner\.allowedSkillNames\[\d+\])$/.test(field);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildProjectTokenMatcher(token: string): RegExp | null {
  const cleaned = token.trim();
  if (cleaned.length < 3) return null;
  if (PRODUCT_BRAND_TOKENS.has(cleaned.toLowerCase())) return null;
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(cleaned)}(?![A-Za-z0-9])`, "gi");
}

function inspectString(
  fieldPath: string,
  value: string,
  projectMatchers: Array<{ token: string; regex: RegExp }>,
  violations: PrivacyViolation[],
  closedValue: boolean,
  generatedAlias: boolean,
  generatedText: readonly TextRange[],
): void {
  if (
    (fieldPath === "theme.backgroundImageDataUrl" ||
      fieldPath === "audio.customAudioDataUrl" ||
      /^audio\.bundledTracks\[\d+\]\.dataUrl$/.test(fieldPath)) &&
    value.startsWith("data:")
  ) {
    return;
  }

  const reason = detectSensitivePattern(value);
  if (reason) violations.push({ field: fieldPath, reason });
  if (closedValue || isClosedSchemaField(fieldPath)) return;

  for (const { token, regex } of projectMatchers) {
    // The alias prefix is reserved by the scanner. A full alias collision still blocks.
    if (generatedAlias && !/\d/.test(token)) continue;
    const matchesAuthorText = Array.from(value.matchAll(regex)).some(({ index, 0: match }) =>
      !generatedText.some(({ start, end }) => index >= start && index + match.length <= end)
    );
    if (matchesAuthorText) {
      violations.push({
        field: fieldPath,
        reason: `blocked project/branch token (len=${token.length})`,
      });
    }
  }
}

function walkStrings(
  node: unknown,
  pathPrefix: string,
  visit: (fieldPath: string, value: string) => void,
): void {
  if (typeof node === "string") {
    visit(pathPrefix, node);
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item, idx) => walkStrings(item, `${pathPrefix}[${idx}]`, visit));
    return;
  }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      const nextPath = pathPrefix ? `${pathPrefix}.${k}` : k;
      walkStrings(v, nextPath, visit);
    }
  }
}

function inspectStrings(
  value: unknown,
  blocklist: LintBlocklist,
  root: string,
  closedValue: (field: string, value: string) => boolean,
  generatedText: ReadonlyMap<string, readonly TextRange[]> = new Map(),
): PrivacyViolation[] {
  const violations: PrivacyViolation[] = [];
  const projectMatchers: Array<{ token: string; regex: RegExp }> = [];

  for (const token of blocklist.projectTokens) {
    const regex = buildProjectTokenMatcher(token);
    if (regex) projectMatchers.push({ token, regex });
  }

  walkStrings(value, root, (fieldPath, value) => {
    const ranges = fieldPath === "meta.locale" ? standardLocaleRanges(value)
      : fieldPath.startsWith("uiLabels.") ? validatedUiLabelSlotRanges(fieldPath.slice("uiLabels.".length), value)
      : generatedText.get(fieldPath) ?? [];
    inspectString(
      fieldPath, value, projectMatchers, violations, closedValue(fieldPath, value),
      isGeneratedAlias(fieldPath, value, blocklist), ranges,
    );
  });

  return violations;
}

export function runRecapInputPrivacyLintGuard(recap: RecapConfig, blocklist: LintBlocklist): PrivacyViolation[] {
  const rawLocale = recap?.meta?.locale;
  const rawLabels = recap?.uiLabels;
  const uiLabels = rawLabels && typeof rawLabels === "object" && !Array.isArray(rawLabels)
    ? Object.fromEntries(Object.entries(rawLabels).filter(([key, value]) =>
        Object.hasOwn(EN_LABELS, key) && typeof value === "string"))
    : undefined;
  const locale = typeof rawLocale === "string" ? rawLocale : undefined;
  return inspectStrings({ meta: { locale }, uiLabels }, blocklist, "", () => false);
}

export function runPrivacyLintGuard(
  payload: PublicRecapPayload,
  blocklist: LintBlocklist,
  generatedText?: ReadonlyMap<string, readonly TextRange[]>,
): PrivacyViolation[] {
  const i18n = getPayloadI18n(payload);
  const period = displayPeriodDetails(payload.period, i18n);
  const textRanges = new Map(generatedText);
  if (payload.period.label === period.text) textRanges.set("period.label", period.ranges);
  return inspectStrings(payload, blocklist, "", (field, value) => {
    if (isStructuredCalendarValue(field, value)) return true;
    if (/^stats\.codexBehavior\.(?:firstMoveClass|signaturePair\[\d+\]|toolClassCounts\[\d+\]\.toolClass|peakDay\.(?:topClass|timelineClasses\[\d+\]))$/.test(field)) {
      return Object.hasOwn(TOOL_CLASS_KEYS, value);
    }
    if (/^stats\.agentsBreakdown\[\d+\]\.id$/.test(field)) return SOURCE_IDS.some((id) => id === value);
    const index = /^stats\.agentsBreakdown\[(\d+)\]\.label$/.exec(field)?.[1];
    const agent = index === undefined ? undefined : payload.stats.agentsBreakdown[Number(index)];
    return agent !== undefined && isRegisteredSourceLabel(agent.id, value);
  }, textRanges);
}

export function runStatsPrivacyLintGuard(
  stats: StatsReportV3,
  blocklist: LintBlocklist,
): PrivacyViolation[] {
  const { sources, usage: { agents } } = stats;
  return inspectStrings({
    sources: sources.map(({ label }) => ({ label })),
    usage: {
      agents: agents.map(({ label }) => ({ label })),
      models: stats.usage.models.map(({ model }) => ({ model })),
      quarterlyModels: stats.usage.quarterlyModels.map(({ topModel, models }) => ({
        topModel,
        models: models.map(({ model }) => ({ model })),
      })),
    },
    codexBehavior: {
      topMcpServers: stats.codexBehavior?.topMcpServers.map(({ name }) => ({ name })),
      topSkills: stats.codexBehavior?.topSkills.map(({ name }) => ({ name })),
    },
    allowedModelNames: blocklist.allowedModelNames,
    allowedMcpNames: blocklist.allowedMcpNames,
    allowedSkillNames: blocklist.allowedSkillNames,
  }, blocklist, "scanner", (field, value) => {
    const match = /^scanner\.(sources|usage\.agents)\[(\d+)\]\.label$/.exec(field);
    if (!match) return false;
    const source = (match[1] === "sources" ? sources : agents)[Number(match[2])];
    return source !== undefined && isRegisteredSourceLabel(source.id, value);
  });
}
