import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { build } from "esbuild";
import { mixedFixture, repoRoot } from "./mock-scanner.mjs";

const { outputFiles } = await build({
  platform: "node",
  define: { "import.meta.url": JSON.stringify(import.meta.url) },
  stdin: {
    contents: `
      export { preparePublicPayload } from "./src/builder/build-html.ts";
      export { generateDefaultRecapConfig } from "./src/builder/default-recap.ts";
      export { renderFrame } from "./src/player/canvas/engine.ts";
      export { SAFE_LEFT, SAFE_RIGHT } from "./src/player/themes.ts";
      export { buildTimeline } from "./src/player/timeline.ts";
      export { EN_LABELS } from "./src/shared/i18n.ts";
    `,
    resolveDir: repoRoot,
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { buildTimeline, EN_LABELS, generateDefaultRecapConfig, preparePublicPayload, renderFrame, SAFE_LEFT, SAFE_RIGHT } =
  await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);

const { stats, blocklist } = JSON.parse(readFileSync(mixedFixture, "utf8"));

function publicPayload(locale, translatedText, customize = () => {}) {
  const recap = generateDefaultRecapConfig(stats, locale);
  if (translatedText) {
    recap.meta.generatedBy = "agent";
    recap.uiLabels = Object.fromEntries(Object.entries(EN_LABELS).map(([key, value]) => [
      key, [translatedText, ...value.matchAll(/\{[A-Za-z][A-Za-z0-9_]*\}/g)].join(" "),
    ]));
    for (const slide of recap.slides) {
      slide.eyebrow = translatedText;
      slide.headline = translatedText;
      slide.subline = translatedText;
      delete slide.callout;
    }
    recap.persona = { title: translatedText, proofTemplate: translatedText };
    recap.callback = { openingHook: translatedText, closingLine: translatedText };
  }
  customize(recap);
  const result = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(result.validationIssues, []);
  assert.deepEqual(result.privacyViolations, []);
  assert.ok(result.payload);
  return result.payload;
}

function paintFrame(payload, type) {
  const text = [];
  const bars = [];
  const states = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const ctx = {
    direction: "ltr",
    globalAlpha: 1,
    save() { states.push({ ...this }); },
    restore() { Object.assign(this, states.pop()); },
    measureText(value) {
      const size = Number(this.font?.match(/(\d+)px/)?.[1] ?? 10);
      const chars = Array.from(value.replace(/[\u2066\u2069\p{Mark}]/gu, ""));
      return { width: chars.reduce((sum, char) => sum + (/\p{Script=Han}|\p{Script=Hiragana}/u.test(char) ? size : size * 0.53), 0) };
    },
    fillText(value, x) { text.push({ value, x, width: this.measureText(value).width, align: this.textAlign, direction: this.direction }); },
    fillRect(x, y, width, height) {
      if (typeof this.fillStyle === "string") bars.push({ x, width, height, color: this.fillStyle });
    },
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    clearRect: noop,
    translate: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
  };
  const timeline = buildTimeline(payload.slides);
  const segment = timeline.segments.find(({ slide }) => slide.type === type);
  assert.ok(segment);
  renderFrame(ctx, payload, timeline, segment.posterTimeSec, 0, { bgImage: null });
  assert.equal(ctx.direction, "ltr");
  return { text, bars };
}

test("Japanese poster wraps an unspaced headline within the safe area without splitting a grapheme", () => {
  const headline = "継続的な検証で小さな修正を積み重ねて安心して次の改善に進める開発環境を整えた記録が続く";
  const payload = publicPayload("ja", "表示", (recap) => {
    recap.slides.find(({ type }) => type === "hook").headline = headline;
  });
  const { text } = paintFrame(payload, "hook");
  const lines = text.filter(({ value }) => value.length >= 4 && headline.includes(value));
  assert.ok(lines.length > 1);
  assert.equal(lines.map(({ value }) => value).join(""), headline);
  for (const line of lines) {
    assert.ok(line.x >= SAFE_LEFT && line.x + line.width <= SAFE_RIGHT);
    assert.doesNotMatch(line.value, /^\p{Mark}/u);
  }
});

test("Arabic poster uses RTL, Arabic numbers and isolated Latin model IDs", () => {
  const payload = publicPayload("ar-EG", "التقرير", (recap) => {
    recap.uiLabels["canvas.models.top"] = "النموذج الأعلى";
  });
  const { text } = paintFrame(payload, "models");
  const title = text.find(({ value }) => value === "النموذج الأعلى");
  assert.equal(title?.direction, "rtl");
  assert.equal(title?.align, "start");
  assert.ok(title.x <= SAFE_RIGHT && title.x - title.width >= SAFE_LEFT);
  assert.ok(text.some(({ value }) => /[٠-٩]/u.test(value)));
  assert.ok(text.some(({ value, direction }) => value.includes("\u2066gpt-5.4\u2069") && direction === "rtl"));
});

test("English and Russian posters localize their labels while keeping quantities, seed and series colors", () => {
  const english = publicPayload("en");
  const russian = publicPayload("ru");
  for (const field of ["totalTokens", "inputTokens", "outputTokens", "cacheReadTokens", "cacheCreationTokens", "seedHash"]) {
    assert.equal(english.stats[field], russian.stats[field], field);
  }
  const en = paintFrame(english, "models");
  const ru = paintFrame(russian, "models");
  assert.ok(en.text.some(({ value }) => value === "TOKENS BY QUARTER"));
  assert.ok(ru.text.some(({ value }) => value === "ТОКЕНЫ ПО КВАРТАЛАМ"));
  assert.ok(en.bars.length > 2);
  assert.deepEqual(en.bars, ru.bars);
});
