export { parseScannerArgs, resolveScannerBin, runScanner, SCANNER_PACKAGE_BY_PLATFORM, writeParseOutputs } from "./parser/index.ts";
export { createScanProgress, parseProgressLine } from "./parser/progress.ts";
export { generateDefaultRecapConfig } from "./builder/default-recap.ts";
export {
  buildStandaloneHtml,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  preparePublicPayload,
} from "./builder/build-html.ts";
export { runPrivacyLintGuard, runStatsPrivacyLintGuard } from "./shared/privacy-lint.ts";
export { createI18n, EN_LABELS, OPTIONAL_UI_LABELS, RU_LABELS } from "./shared/i18n.ts";
export { validateRecapConfig } from "./shared/recap-schema.ts";
export { deriveMetrics, SOURCE_IDS, validateScannerEnvelope, validateStatsAndBlocklist, validateStatsReport } from "./shared/stats-schema.ts";
export {
  formatCompactNumber,
  resolveTemplateString,
  tokenVolumeMetaphor,
} from "./shared/template-resolve.ts";
export { buildTimeline, locateSlide } from "./player/timeline.ts";
export { crc32, createZipStore } from "./player/export/zip-store.ts";
