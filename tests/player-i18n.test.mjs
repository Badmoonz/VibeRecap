import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { repoRoot, tempDirectory } from "./mock-scanner.mjs";

const { outputFiles } = await build({
  platform: "node",
  stdin: {
    contents: `
      export { buildStandaloneHtml } from "./src/builder/build-html.ts";
      export { exportSingleSlidePng } from "./src/player/export/png.ts";
      export { detectVideoExportCapability } from "./src/player/export/video-webcodecs.ts";
      export { buildTimeline } from "./src/player/timeline.ts";
      export { createI18n } from "./src/shared/i18n.ts";
    `,
    resolveDir: repoRoot,
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { buildStandaloneHtml, buildTimeline, createI18n, detectVideoExportCapability, exportSingleSlidePng } =
  await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);

function samplePayload(locale, { headline, eyebrow, subline, uiLabels }) {
  return {
    meta: { locale, yearLabel: "2026" },
    uiLabels,
    slides: [{ id: "hook", type: "hook", headline, eyebrow, subline, durationSec: 65, posterTimeRatio: 0.4 }],
    stats: { seedHash: "c7d6e2436c81b623" },
    theme: { preset: "vibe-dark", backgroundStyle: "gradient" },
    audio: { mode: "mute", beatSync: false },
  };
}

test("standalone RTL controls use escaped labels, locale digits and mirrored arrows", async (t) => {
  const payload = samplePayload("ar", {
    headline: "عام في البرمجة", eyebrow: "مراجعة", subline: "رحلة من الفكرة إلى الكود",
    uiLabels: {
      "player.title": "المراجعة <{period}>",
      "player.controls.previous": 'السابق "شريحة"',
      "player.controls.slideCounter": "الشريحة {current}/{total} · {elapsed}/{duration}",
      "player.export.ready": "جاهز للعرض والتصدير",
    },
  });
  const outHtmlPath = path.join(tempDirectory(t), "recap.html");
  await buildStandaloneHtml({ repoRoot, payload, outHtmlPath });
  const html = fs.readFileSync(outHtmlPath, "utf8");
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /<title>المراجعة &lt;2026&gt;<\/title>/);
  assert.match(html, /id="btn-prev" title="السابق &quot;شريحة&quot;" aria-label="السابق &quot;شريحة&quot;">→<\/button>/);
  const digits = new Intl.NumberFormat("ar");
  const duration = `\u2066${digits.format(1)}:${digits.format(0)}${digits.format(5)}\u2069`;
  assert.ok(html.includes(`id="slide-counter">الشريحة ${digits.format(1)}/${digits.format(1)} · `));
  assert.ok(html.includes(duration));
  assert.match(html, /id="export-status" role="status">جاهز للعرض والتصدير<\/div>/);
});

test("localized video capability changes labels without changing the export format", async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "MediaRecorder");
  const mime = "video/webm;codecs=vp9,opus";
  Object.defineProperty(globalThis, "MediaRecorder", {
    value: { isTypeSupported: (type) => type === mime }, configurable: true,
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "MediaRecorder", original);
    else delete globalThis.MediaRecorder;
  });
  const ru = createI18n("ru");
  const cap = await detectVideoExportCapability({ forceMediaRecorder: true }, ru);
  assert.equal(cap.mode, "mediarecorder-webm");
  assert.equal(cap.extension, "webm");
  assert.equal(cap.mediaRecorderMime, mime);
  assert.equal(cap.buttonLabel, "Скачать ролик для сторис (WebM)");
  assert.ok(cap.detail.includes(`(${mime}, запись в реальном времени)`));
  assert.ok(cap.detail.includes("Причина:"));
});

test("PNG export uses the same Japanese and Arabic text and direction as the player", async (t) => {
  const drawn = [];
  const stack = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const ctx = {
    direction: "ltr",
    font: "16px sans-serif",
    globalAlpha: 1,
    save() { stack.push([this.direction, this.font, this.globalAlpha]); },
    restore() { [this.direction, this.font, this.globalAlpha] = stack.pop(); },
    clearRect: noop, fillRect: noop, translate: noop, fill: noop, stroke: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop, arcTo: noop,
    createLinearGradient: gradient, createRadialGradient: gradient,
    measureText(label) {
      const size = Number(this.font.match(/(\d+)px/)[1]);
      return { width: Array.from(label).length * size };
    },
    fillText(label) { drawn.push({ label, direction: this.direction }); },
  };
  const downloads = [];
  globalThis.document = {
    body: { appendChild: noop },
    createElement(tag) {
      if (tag === "canvas") return {
        getContext: () => ctx,
        toBlob: (callback, type) => callback(new Blob(["simulated PNG"], { type })),
      };
      assert.equal(tag, "a");
      return { click() { downloads.push(this.download); }, remove: noop };
    },
  };
  t.after(() => { delete globalThis.document; });
  const setTimeout = globalThis.setTimeout;
  t.mock.method(globalThis, "setTimeout", (fn, delay, ...args) => setTimeout(fn, delay, ...args).unref());

  for (const [locale, direction, headline, eyebrow, subline] of [
    ["ja", "ltr", "今年はコードに向き合う日々が続いた記録を振り返ってもう一度見てみよう", "振り返り", "コードの記録"],
    ["ar", "rtl", "عام في البرمجة", "مراجعة", "رحلة من الفكرة إلى الكود"],
  ]) {
    drawn.length = 0;
    const payload = samplePayload(locale, { headline, eyebrow, subline, uiLabels: { "canvas.hook.prompt": "{period}" } });
    const timeline = buildTimeline(payload.slides);
    const file = await exportSingleSlidePng(payload, timeline, timeline.segments[0], { bgImage: null });
    assert.equal(file, "vibe-recap-2026-01-hook.png");
    assert.equal(downloads.at(-1), file);
    assert.ok(drawn.some((item) => item.label === eyebrow && item.direction === direction));
    const headlineLines = drawn.filter(({ label }) => label && headline.includes(label));
    if (locale === "ja") assert.ok(headlineLines.length > 1);
    assert.ok(headlineLines.every(({ direction: actual }) => actual === direction));
    assert.equal(headlineLines.map(({ label }) => label).join(locale === "ja" ? "" : " "), headline);
  }
});
