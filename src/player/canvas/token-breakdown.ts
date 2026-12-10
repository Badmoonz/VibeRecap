import type { TokenBreakdownFields } from "../../shared/stats-schema.ts";
import type { RecapI18n } from "../../shared/i18n.ts";

export const TOKEN_COLORS = {
  inputTokens: "#00D4FF",
  outputTokens: "#00E676",
  cacheReadTokens: "#B87BFF",
  cacheCreationTokens: "#FFB74D",
  unattributed: "#64748B",
} as const;

export const TOKEN_CATEGORIES = [
  { key: "inputTokens", label: "canvas.scale.input" },
  { key: "outputTokens", label: "canvas.scale.output" },
  { key: "cacheReadTokens", label: "canvas.scale.cacheRead" },
  { key: "cacheCreationTokens", label: "canvas.scale.cacheWrite" },
] as const;

export function formatTokenShare(part: number, total: number, i18n: RecapI18n): string | null {
  if (total <= 0) return null;
  return i18n.percent((part / total) * 100);
}

export function formatCacheHitRate(
  value: number | null,
  { inputTokens, cacheReadTokens, cacheCreationTokens }: TokenBreakdownFields,
  i18n: RecapI18n,
): string | null {
  if (value === null) return null;
  if (value === 0 && cacheReadTokens > 0) {
    return formatTokenShare(cacheReadTokens, inputTokens + cacheCreationTokens + cacheReadTokens, i18n);
  }
  return i18n.percent(value);
}

export function tokenSegments(
  breakdown: TokenBreakdownFields,
  total: number,
): Array<{ tokens: number; color: string }> {
  if (breakdown.breakdownInconsistent || total <= 0) return [];
  const segments = TOKEN_CATEGORIES.map(({ key }) => ({ tokens: breakdown[key], color: TOKEN_COLORS[key] }));
  const remainder = total - segments.reduce((sum, segment) => sum + segment.tokens, 0);
  if (remainder < 0) return [];
  return [...segments, { tokens: remainder, color: TOKEN_COLORS.unattributed }].filter(({ tokens }) => tokens > 0);
}

export function formatTokenBreakdown(breakdown: TokenBreakdownFields, i18n: RecapI18n, fullCacheLabel = false): string {
  const { inputTokens, outputTokens, cacheReadTokens, cacheCreationTokens } = breakdown;
  const parts = [
    i18n.t("canvas.tokens.inputShort", { count: i18n.compact(inputTokens) }),
    i18n.t("canvas.tokens.outputShort", { count: i18n.compact(outputTokens) }),
    i18n.t(fullCacheLabel ? "canvas.tokens.cacheReadShort" : "canvas.tokens.cacheShort", { count: i18n.compact(cacheReadTokens) }),
  ];
  if (cacheCreationTokens > 0) parts.push(i18n.t("canvas.tokens.writeShort", { count: i18n.compact(cacheCreationTokens) }));
  return parts.join(" · ");
}
