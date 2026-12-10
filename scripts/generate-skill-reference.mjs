import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const lib = await import(new URL("../dist/lib.mjs", import.meta.url));

const { EN_LABELS, OPTIONAL_UI_LABELS, SOURCE_IDS, createI18n, deriveMetrics } = lib;

// Use a representative stats report to enumerate all deriveMetrics().metrics keys.
const mixed = JSON.parse(
  fs.readFileSync(path.join(root, "tests", "fixtures", "mixed-envelope.json"), "utf8"),
);
const metricKeys = Object.keys(deriveMetrics(mixed.stats, createI18n("en")).metrics).sort();

const slotPattern = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g;
function extractSlots(template) {
  return [...new Set(Array.from(template.matchAll(slotPattern), (m) => `{${m[1]}}`))].sort();
}

const labelEntries = Object.entries(EN_LABELS);
const requiredLabels = labelEntries.filter(([key]) => !OPTIONAL_UI_LABELS.has(key));
const optionalLabels = labelEntries.filter(([key]) => OPTIONAL_UI_LABELS.has(key));

function formatLabelRow([key, value]) {
  const slots = extractSlots(value);
  const slotText = slots.length ? slots.map((s) => `\`${s}\``).join(", ") : "—";
  const escaped = value.replace(/\|/g, "\\|").replace(/\n/g, " ");
  return `| \`${key}\` | ${slotText} | ${escaped} |`;
}

const markdown = `# VibeRecap Skill Reference

> Auto-generated from \`src/shared/stats-schema.ts\` and \`src/shared/i18n.ts\` via \`npm run generate:skill-ref\`. Do not edit by hand.

## CLI commands

\`\`\`bash
# One-command default (scans all detected sources, writes ./viberecap-output/recap.html)
npx @badmoonz/viberecap [--period auto|YYYY|last-365d|all] [--source all|codex|id1,id2] [--locale <bcp47>] [--output-dir <dir>] [--out <path>]

# Step-by-step workflow for AI personalization
npx @badmoonz/viberecap parse --source all --period auto [--output-dir <dir>]
npx @badmoonz/viberecap init-recap --locale <bcp47> [--force] [--output-dir <dir>]
npx @badmoonz/viberecap validate [--output-dir <dir>]
npx @badmoonz/viberecap build [--out <path>] [--locale <bcp47>] [--output-dir <dir>]

# Print the canonical skill or skill + this reference
npx @badmoonz/viberecap skill [--reference]
\`\`\`

Default \`--output-dir\` is \`./viberecap-output\` relative to the current working directory.

## Supported log sources (${SOURCE_IDS.length})

${SOURCE_IDS.map((id) => `\`${id}\``).join(", ")}

Pass \`--source all\` to scan every installed source, or a comma-separated list (e.g. \`--source codex,claude,opencode\`). Note: Cursor does not have a dedicated log adapter; it can still author/personalize the recap using this skill.

## Template metrics (\`{{metricKey}}\`, ${metricKeys.length} keys)

Values may be \`null\` when an observation is absent or excluded by coverage rules; drop or rewrite any claim whose metric is \`null\`.

${metricKeys.map((key) => `- \`{{${key}}}\``).join("\n")}

## \`uiLabels\` registry (${labelEntries.length} total: ${requiredLabels.length} required for third languages, ${optionalLabels.length} optional)

English (\`en\`) and Russian (\`ru\`) are built in and allow partial \`uiLabels\` overrides. Any other BCP-47 language must supply every required key below (preserving exact \`{slot}\` names) before \`validate\` / \`build\`.

### Required keys (${requiredLabels.length})

| Key | Required slots | English reference |
| --- | --- | --- |
${requiredLabels.map(formatLabelRow).join("\n")}

### Optional keys (${optionalLabels.length}, fall back to existing translated labels)

| Key | Required slots | English reference |
| --- | --- | --- |
${optionalLabels.map(formatLabelRow).join("\n")}
`;

const outDir = path.join(root, ".agents", "skills", "recap", "references");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "REFERENCE.md");
fs.writeFileSync(outPath, markdown, "utf8");
console.log(`Generated ${path.relative(root, outPath)} (${metricKeys.length} metrics, ${labelEntries.length} labels).`);
