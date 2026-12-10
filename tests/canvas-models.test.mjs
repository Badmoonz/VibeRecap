import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { build } from "esbuild";
import { mixedFixture, repoRoot, usageFixture } from "./mock-scanner.mjs";

const { outputFiles } = await build({
  platform: "node",
  define: { "import.meta.url": JSON.stringify(import.meta.url) },
  stdin: {
    contents: [
      'export { preparePublicPayload } from "./src/builder/build-html.ts";',
      'export { generateDefaultRecapConfig } from "./src/builder/default-recap.ts";',
      'export { EN_LABELS } from "./src/shared/i18n.ts";',
      'export { renderSlideByType } from "./src/player/canvas/slides.ts";',
      'export { resolvePalette, SAFE_BOTTOM, SAFE_LEFT, SAFE_RIGHT, SAFE_TOP, SAFE_W } from "./src/player/themes.ts";',
      'export { deriveMetrics, validateScannerEnvelope } from "./src/shared/stats-schema.ts";',
    ].join("\n"),
    resolveDir: repoRoot,
  },
  bundle: true,
  format: "esm",
  write: false,
});
const {
  deriveMetrics, EN_LABELS, generateDefaultRecapConfig, preparePublicPayload, renderSlideByType, resolvePalette,
  SAFE_BOTTOM, SAFE_LEFT, SAFE_RIGHT, SAFE_TOP, SAFE_W, validateScannerEnvelope,
} = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`
);

const palette = resolvePalette("vibe-dark");
const readMixed = () => JSON.parse(readFileSync(mixedFixture, "utf8"));
const ruPercent = new Intl.NumberFormat("ru", { style: "percent", maximumFractionDigits: 1 });

function render(slide, payload, localTime = 2) {
  const text = [];
  const rectangles = [];
  const fillColors = new Set();
  const segmentWidths = [];
  const fills = [];
  const dots = [];
  let clips = 0;
  let path = [];
  let arc;
  const stack = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const props = ["font", "textAlign", "textBaseline", "globalAlpha", "fillStyle", "strokeStyle", "lineWidth"];
  const ctx = {
    font: "10px sans-serif",
    globalAlpha: 1,
    save() { stack.push(Object.fromEntries(props.map((prop) => [prop, this[prop]]))); },
    restore() { Object.assign(this, stack.pop()); },
    beginPath: () => { path = []; arc = undefined; },
    closePath: noop,
    moveTo: (x, y) => path.push([x, y]),
    lineTo: noop,
    arc: (x, y, radius) => { arc = { x, y, radius }; },
    ellipse: noop,
    translate: noop,
    rotate: noop,
    arcTo: (x1, y1, x2, y2) => path.push([x1, y1], [x2, y2]),
    fill() {
      fillColors.add(this.fillStyle);
      if (arc) dots.push({ ...arc, color: this.fillStyle });
    },
    stroke() {
      if (path.length < 9) return;
      const x = path.map(([px]) => px);
      const y = path.map(([, py]) => py);
      rectangles.push({ left: Math.min(...x), right: Math.max(...x), top: Math.min(...y), bottom: Math.max(...y) });
    },
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    measureText(value) {
      const height = Number(this.font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? 10);
      return { width: Array.from(value).length * height * 0.56, height };
    },
    fillText(label, x, y) {
      const { width, height } = this.measureText(label);
      const left = x - width * (this.textAlign === "center" ? 0.5 : this.textAlign === "right" ? 1 : 0);
      const top = y - height * (this.textBaseline === "middle" ? 0.5 : this.textBaseline === "bottom" ? 1 : 0);
      text.push({ label, left, right: left + width, top, bottom: top + height, color: this.fillStyle });
    },
    fillRect(x, y, width, height) {
      segmentWidths.push(width);
      fills.push({ x, y, width, height, color: this.fillStyle, alpha: this.globalAlpha });
    },
    clip: () => { clips += 1; },
  };
  renderSlideByType({
    ctx, payload, slide, palette, localTime,
    progress: 0.5,
    globalTime: localTime,
    audioEnergy: 0,
  });
  return { labels: text.map(({ label }) => label), text, rectangles, fillColors, segmentWidths, fills, dots, clips };
}

function renderUsage(type, stats) {
  const derived = deriveMetrics(stats);
  return render(
    { type, eyebrow: "Модели", headline: "Токены по моделям", subline: "" },
    { stats: { ...stats.usage, ...derived, ...derived.metrics } },
  );
}

function modelLegend({ dots, text }) {
  return dots.filter(({ radius }) => radius === 7).map(({ x, y, color }) => ({
    name: text.find(({ left, top, bottom }) => left === x + 14 && (top + bottom) / 2 === y)?.label,
    color,
  }));
}

test("quarter with withheld shares renders token volumes and no bar", () => {
  const { stats } = readMixed();
  stats.usage.models[0].tokens = 110;
  stats.usage.models[2].tokens = 30;
  stats.usage.quarterlyModels[0].models[0].tokens = 110;
  stats.usage.quarterlyModels[1].models[1].tokens = 30;

  const { labels, segmentWidths, clips } = renderUsage("models", stats);
  assert.ok(labels.includes("4-й кв. 2025 · gpt-5.4 (110 ток.)"));
  assert.ok(labels.includes("Доли скрыты: разбивка превышает итог квартала"));
  assert.equal(labels.filter((label) => label === "100 токенов").length, 2);
  assert.ok(labels.includes(`1-й кв. 2026 · claude-sonnet-4-5 (${ruPercent.format(0.6)})`));
  assert.equal(clips, 1);
  const barWidth = SAFE_W - 64;
  assert.deepEqual(segmentWidths, [barWidth * 0.6, 2, barWidth * 0.3, 2]);
});

test("Models lets a translation reorder the quarter, model and share", () => {
  const { slide, payload } = buildSlide("models", readMixed(), (_, recap) => {
    recap.uiLabels = { "canvas.models.quarterLead": "{model} {share} — {quarter}" };
  });
  const { labels } = render(slide, payload, 3);
  assert.ok(labels.includes(`claude-sonnet-4-5 (${ruPercent.format(0.6)}) — 1-й кв. 2026`));
});

test("an older Japanese dictionary renders Models and Persona with their existing translated parts", () => {
  const envelope = readMixed();
  envelope.stats.codexBehavior.engineeringTopics = [{ topic: "тестирование", sessions: 2 }];
  const { slide: models, payload } = buildSlide("models", envelope, (_, recap) => {
    recap.uiLabels = Object.fromEntries(Object.entries(EN_LABELS).map(([key, value]) => [
      key, `翻訳 ${value.match(/\{[a-zA-Z][a-zA-Z0-9_]*\}/g)?.join(" ") ?? ""}`.trim(),
    ]));
    delete recap.uiLabels["canvas.models.quarterLead"];
    delete recap.uiLabels["canvas.persona.sessionFocus"];
    Object.assign(recap.uiLabels, {
      "facts.quarter.withYear": "{year}年 第{quarter}四半期",
      "canvas.tokens.short": "{count}トークン",
      "canvas.persona.theme": "主な分野：{theme}",
      "topic.testing": "テスト",
    });
  }, "ja");
  const [first] = payload.stats.quarterlyModels;
  first.models[0].sharePct = first.topModelSharePct = null;
  const modelLabels = render(models, payload, 3).labels;
  assert.ok(modelLabels.includes("2025年 第4四半期 · gpt-5.4 (100トークン)"));
  assert.ok(modelLabels.includes("2026年 第1四半期 · claude-sonnet-4-5 (60%)"));
  const persona = payload.slides.find(({ type }) => type === "persona");
  const personaLabels = render(persona, payload, 3).labels;
  assert.ok(personaLabels.includes("主な分野：テスト"));
  assert.ok(!personaLabels.includes("TOP CODEX SESSION FOCUS"));
});

test("Models colors global picks and visible quarter leaders uniquely and folds each tail into Other", () => {
  const { stats } = readMixed();
  const core = [
    ["gpt-6.1-sol", 21], ["gpt-5.5", 19], ["claude-opus-4-6", 18], ["gemini-3.1-pro", 10],
    ["gpt-5.3-codex-spark", 8], ["deepseek-v3.2", 7], ["claude-haiku-4-5", 6], ["qwen3-coder", 5],
  ];
  const leaders = ["gpt-5.4", "claude-sonnet-4-5", "gemini-2.5-pro", "kimi-k2.5"];
  const qTotal = 25 + core.reduce((sum, [, tokens]) => sum + tokens, 0);
  const usage = stats.usage;
  usage.totalTokens = qTotal * leaders.length;
  usage.models = [
    ...core.map(([model, tokens]) => ({ model, tokens: tokens * leaders.length })),
    ...leaders.map((model) => ({ model, tokens: 25 })),
  ].map(({ model, tokens }) => ({
    model, tokens, inputTokens: tokens, outputTokens: 0,
    cacheReadTokens: 0, cacheCreationTokens: 0, breakdownInconsistent: false,
  })).sort((a, b) => b.tokens - a.tokens);
  usage.quarterlyModels = leaders.map((model, i) => ({
    quarter: `2025-Q${i + 1}`,
    totalTokens: qTotal,
    topModel: model,
    models: [{ model, tokens: 25 }, ...core.map(([name, tokens]) => ({ model: name, tokens }))],
  }));

  const rendered = renderUsage("models", stats);
  const legend = modelLegend(rendered);
  const selected = [core[0][0], core[1][0], ...[...leaders].sort()];
  assert.deepEqual(legend.map(({ name }) => name), [...selected, "Другие"]);
  assert.equal(new Set(legend.map(({ color }) => color)).size, selected.length + 1);
  assert.equal(legend.at(-1).color, "#64748B");

  const bars = rendered.fills.filter(({ color }) => color !== "rgba(6, 12, 18, 0.55)");
  const tailTokens = core.slice(2).reduce((sum, [, tokens]) => sum + tokens, 0);
  const expectedTailWidth = (SAFE_W - 64) * tailTokens / qTotal;
  const colors = new Map(legend.map(({ name, color }) => [name, color]));
  const rows = [...new Set(bars.map(({ y }) => y))];
  assert.equal(rows.length, leaders.length);
  rows.forEach((y, index) => {
    const row = bars.filter((bar) => bar.y === y);
    assert.deepEqual(row.map(({ color }) => color), [
      colors.get(leaders[index]), colors.get(core[0][0]), colors.get(core[1][0]), "#64748B",
    ]);
    assert.ok(Math.abs(row.at(-1).width - expectedTailWidth) < 1e-10);
  });
});

test("Models highlights the period leader alongside six different visible quarter leaders", () => {
  const { stats } = readMixed();
  const { usage } = stats;
  const leaders = ["gpt-5.4", "claude-sonnet-4-5", "gemini-2.5-pro", "kimi-k2.5", "gpt-5.5", "gpt-6.1-sol"];
  const global = "claude-opus-4-6";
  const rare = "deepseek-v3.2";
  usage.totalTokens = 100 * leaders.length;
  usage.models = [
    { model: global, tokens: 40 * leaders.length },
    ...leaders.map((model) => ({ model, tokens: 55 })),
    { model: rare, tokens: 5 * leaders.length },
  ].map(({ model, tokens }) => ({
    model, tokens, inputTokens: tokens, outputTokens: 0,
    cacheReadTokens: 0, cacheCreationTokens: 0, breakdownInconsistent: false,
  }));
  usage.quarterlyModels = leaders.map((model, i) => ({
    quarter: `${2025 + Math.floor(i / 4)}-Q${i % 4 + 1}`,
    totalTokens: 100,
    topModel: model,
    models: [{ model, tokens: 55 }, { model: global, tokens: 40 }, { model: rare, tokens: 5 }],
  }));

  const rendered = renderUsage("models", stats);
  const legend = modelLegend(rendered);
  assert.deepEqual(legend.map(({ name }) => name), [global, ...[...leaders].sort(), "Другие"]);
  assert.equal(new Set(legend.map(({ color }) => color)).size, 8);
  assert.equal(legend.at(-1).color, "#64748B");
  const globalColor = legend[0].color;
  const globalBars = rendered.fills.filter(({ color }) => color === globalColor);
  assert.equal(globalBars.length, leaders.length);
  assert.ok(globalBars.every(({ width }) => width === (SAFE_W - 64) * 0.4));
});

test("growth slide labels peak month by token volume", () => {
  const { stats } = readMixed();
  const { labels } = renderUsage("growth", stats);
  assert.ok(labels.includes("ПИК ПО ОБЪЁМУ ТОКЕНОВ"));
});

function arsenalEnvelope() {
  const envelope = readMixed();
  const behavior = envelope.stats.codexBehavior;
  Object.assign(behavior, {
    totalToolCalls: 24,
    humanPromptsCount: 4,
    compactionsCount: 12,
    toolClassCounts: [
      { toolClass: "терминал", calls: 12, sessions: 1 },
      { toolClass: "агенты", calls: 8, sessions: 1 },
      { toolClass: "чтение", calls: 3, sessions: 1 },
      { toolClass: "MCP", calls: 1, sessions: 1 },
    ],
    firstMoveClass: "агенты",
    signaturePairFrom: "агенты",
  });
  behavior.peakDay.timelineClasses[0] = "агенты";
  return envelope;
}

function buildSlide(type, envelope, customize = () => {}, locale = "ru") {
  const { stats, blocklist } = envelope;
  const recap = generateDefaultRecapConfig(stats, locale);
  customize(recap.slides.find((slide) => slide.type === type), recap);
  const result = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(result.validationIssues, []);
  assert.deepEqual(result.privacyViolations, []);
  const { payload } = result;
  assert.ok(payload);
  const slide = payload.slides.find((item) => item.type === type);
  assert.ok(slide);
  return { slide, payload };
}

const buildArsenal = (envelope, customize) => buildSlide("arsenal", envelope, customize);

const KPI_LABELS = ["вызовов тулов", "тулов / промпт", "компакций"];

function contains(outer, inner) {
  return outer.left <= inner.left && inner.right <= outer.right &&
    outer.top <= inner.top && inner.bottom <= outer.bottom;
}

test("scanner accepts the agents class and the timeline paints it in indigo", () => {
  const envelope = arsenalEnvelope();
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  const { payload } = buildArsenal(envelope);
  assert.deepEqual(payload.stats.codexBehavior.signaturePair, ["агенты", "правка"]);
  const { labels, fillColors } = render(payload.slides.find(({ type }) => type === "spotlight"), payload);
  assert.ok(labels.includes("агенты"));
  assert.ok(fillColors.has("#818CF8"));
});

test("Arsenal paints the delegation KPIs, class summary and existing lower cards", () => {
  const { slide, payload } = buildArsenal(arsenalEnvelope());
  const { labels, text } = render(slide, payload, 3);
  assert.equal(slide.eyebrow, "АРСЕНАЛ CODEX");
  assert.equal(slide.headline, "Вызовов на промпт — 6");
  for (const label of [
    "ГЛУБИНА ДЕЛЕГИРОВАНИЯ", ...KPI_LABELS,
    "Главные классы: терминал · агенты · чтение", "ПОПУЛЯРНЫЕ MCP-СЕРВЕРЫ", "СКИЛЛЫ CODEX",
  ]) assert.ok(labels.includes(label), label);
  assert.ok(labels.some((label) => /^по активности Codex$/iu.test(label)));
  for (const [value, color] of [["24", palette.text], ["6×", palette.accent], ["12", palette.accentAlt]]) {
    assert.ok(text.some((item) => item.label === value && item.color === color), value);
  }
  assert.doesNotMatch(labels.join(" "), /Связка|Первый ход/iu);
});

test("Arsenal shows a dash for an unavailable ratio and retains observed values", () => {
  const envelope = arsenalEnvelope();
  Object.assign(envelope.stats.codexBehavior, {
    status: "partial", humanPromptsCount: 0, topMcpServers: [], topSkills: [],
  });
  const { slide, payload } = buildArsenal(envelope, (card) => { delete card.callout; });
  assert.equal(payload.stats.codexBehavior.delegationRatio, null);
  assert.equal(slide.headline, "24 вызовов инструментов");
  const { labels } = render(slide, payload, 3);
  for (const label of [...KPI_LABELS, "—", "24", "12", "ГЛАВНЫЕ КЛАССЫ ДЕЙСТВИЙ", "агенты"]) {
    assert.ok(labels.includes(label), label);
  }
  assert.ok(labels.some((label) => /^неполные наблюдения$/iu.test(label)));
  assert.doesNotMatch(labels.join(" "), /Связка|0×/iu);
});

test("Arsenal fits long KPI values and supporting cards within the safe area", () => {
  const envelope = arsenalEnvelope();
  const behavior = envelope.stats.codexBehavior;
  behavior.totalToolCalls = 987_654_321;
  behavior.toolClassCounts[0].calls = 987_654_309;
  behavior.humanPromptsCount = 1;
  behavior.compactionsCount = 123_456_789;
  const { slide, payload } = buildArsenal(envelope, (card) => {
    card.callout = "Наблюдаемые действия за выбранный период включают работу с инструментами, выполнение команд и запуск агентов";
  });
  const { text, rectangles } = render(slide, payload, 3);
  const safeArea = { left: SAFE_LEFT, right: SAFE_RIGHT, top: SAFE_TOP, bottom: SAFE_BOTTOM };
  assert.ok(rectangles.every((rect) => contains(safeArea, rect)));
  assert.ok(text.every((item) => contains(safeArea, item)));

  const kpis = KPI_LABELS.map((name) => {
    const label = text.find(({ label }) => label === name);
    assert.ok(label, name);
    const tile = rectangles.filter((rect) => contains(rect, label))
      .sort((a, b) => (a.right - a.left) - (b.right - b.left))[0];
    assert.ok(tile, name);
    assert.ok(text.some((item) => item.top < label.top && contains(tile, item) && /\d/u.test(item.label)));
    return tile;
  });
  assert.ok(kpis[0].right < kpis[1].left && kpis[1].right < kpis[2].left);
  assert.ok(kpis.every((tile) => tile.top === kpis[0].top && tile.bottom === kpis[0].bottom));
});

function oneDayBreakdown(totalTokens, categories, reasoningOutputTokens = null, breakdownInconsistent = false) {
  const envelope = JSON.parse(readFileSync(usageFixture, "utf8"));
  const { usage } = envelope.stats;
  const parts = { ...categories, breakdownInconsistent };
  const { inputTokens, cacheReadTokens, cacheCreationTokens } = parts;
  const denominator = inputTokens + cacheReadTokens + cacheCreationTokens;
  Object.assign(usage, parts, {
    totalTokens,
    reasoningOutputTokens,
    cacheHitRatePct: denominator ? Math.round(cacheReadTokens / denominator * 100) : null,
  });
  for (const group of [usage.days, usage.months, usage.models, usage.agents]) {
    Object.assign(group[0], parts, { tokens: totalTokens });
  }
  usage.quarterlyModels[0].totalTokens = totalTokens;
  usage.quarterlyModels[0].models[0].tokens = totalTokens;
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  return envelope;
}

function renderedSlide(type, envelope) {
  const { slide, payload } = buildSlide(type, envelope);
  return render(slide, payload, 3);
}

test("Scale keeps 97% cache, tiny input and the original widths of all four categories", () => {
  const total = 111_500_000_000;
  const envelope = oneDayBreakdown(total, {
    inputTokens: 1,
    outputTokens: 254_000_000,
    cacheReadTokens: 108_000_000_000,
    cacheCreationTokens: 3_245_999_999,
  });
  const { labels, fills } = renderedSlide("scale", envelope);
  for (const label of ["АНАТОМИЯ ТОКЕНОВ", "Новый ввод", "Генерация", "Чтение кэша", "Запись кэша", "КЭШ И РИТМ"]) {
    assert.ok(labels.includes(label), label);
  }
  assert.ok(labels.some((label) => label.includes(`<${ruPercent.format(0.001)} от всего`)));
  assert.ok(labels.some((label) => label.includes(`${ruPercent.format(0.97)} от входа`) && label.includes(`${ruPercent.format(0.969)} от всего`)));
  assert.ok(labels.some((label) => label.includes(`${ruPercent.format(0.002)} от всего`)));
  assert.doesNotMatch(labels.join(" "), /вызовов инструментов|промптов Codex/u);
  const band = fills.filter(({ height }) => height === 17);
  const bandW = band.reduce((sum, segment) => sum + segment.width, 0);
  assert.deepEqual(band.map(({ color }) => color), ["#00D4FF", "#00E676", "#B87BFF", "#FFB74D"]);
  assert.ok(band[0].width > 0 && band[0].width < 0.01);
  assert.equal(band[0].width, bandW * (1 / total));
});

test("Scale paints reasoning only when reported, including a measured zero", () => {
  const categories = { inputTokens: 10, outputTokens: 40, cacheReadTokens: 30, cacheCreationTokens: 10 };
  const cases = [
    [null, undefined],
    [0, "из них reasoning: 0"],
    [10, `из них reasoning: 10 (${ruPercent.format(0.25)})`],
    [41, "reasoning: 41 (расхождение)"],
  ];
  for (const [reasoning, expected] of cases) {
    const { slide, payload } = buildSlide("scale", oneDayBreakdown(100, categories, reasoning));
    assert.equal(payload.stats.reasoningOutputTokens, reasoning);
    const { labels, fills } = render(slide, payload, 3);
    assert.deepEqual(labels.filter((label) => label.includes("reasoning")), expected === undefined ? [] : [expected]);
    assert.ok(labels.includes("Без разбивки: 10 токенов"));
    const band = fills.filter(({ height }) => height === 17);
    assert.equal(band.length, 5);
    assert.equal(band.at(-1).color, "#64748B");
  }
  const inconsistent = oneDayBreakdown(80, categories, null, true);
  const { labels, fills } = renderedSlide("scale", inconsistent);
  assert.ok(labels.some((label) => /состав скрыт.*расхождение/i.test(label)));
  assert.equal(fills.some(({ height }) => height === 17), false);
});

function mixedBreakdown() {
  const envelope = readMixed();
  const { usage } = envelope.stats;
  const peak = { inputTokens: 15, outputTokens: 5, cacheReadTokens: 70, cacheCreationTokens: 10 };
  const period = { inputTokens: 115, outputTokens: 5, cacheReadTokens: 70, cacheCreationTokens: 10 };
  Object.assign(usage, period, { totalTokens: 210, cacheHitRatePct: 36, breakdownInconsistent: true });
  for (const group of [usage.days, usage.months, usage.models, usage.agents]) {
    Object.assign(group[0], peak, { tokens: 110 });
  }
  usage.days[1].breakdownInconsistent = true;
  usage.months[1].breakdownInconsistent = true;
  usage.quarterlyModels[0].totalTokens = 110;
  usage.quarterlyModels[0].models[0].tokens = 110;
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  return envelope;
}

test("Growth draws one total bar per month and highlights the peak without a breakdown legend", () => {
  const { labels, fills, text } = renderedSlide("growth", mixedBreakdown());
  assert.ok(labels.includes("ДИНАМИКА АКТИВНОСТИ ПО МЕСЯЦАМ"));
  const peakCard = text.find(({ label }) => label === "ПИК ПО ОБЪЁМУ ТОКЕНОВ");
  assert.ok(peakCard);
  const chartLabels = text.filter(({ bottom }) => bottom < peakCard.top).map(({ label }) => label);
  assert.doesNotMatch(chartLabels.join(" "), /Новый ввод|Генерация|Чтение кэша|Запись кэша|Без разбивки|Расхождение в разбивке|\*/u);
  assert.match(labels.join(" "), /Чтение кэша 70 · Запись 10/);
  assert.equal(fills.length, 2);
  const [peak, other] = fills;
  assert.equal(peak.color, palette.accent);
  assert.equal(other.color, palette.accentAlt);
  assert.ok(other.alpha < peak.alpha);
  assert.ok(Math.abs(other.height / peak.height - 100 / 110) < 1e-10);
  assert.ok(text.some(({ label, color, bottom }) => label === "110" && color === palette.accent && bottom < peak.y));
});

test("Models use the current model's counters and Persona and Summary share an earned title", () => {
  const envelope = mixedBreakdown();
  envelope.stats.codexBehavior.engineeringTopics = [{ topic: "тестирование", sessions: 2 }];
  const model = renderedSlide("models", envelope);
  assert.ok(model.labels.some((label) => label.includes("Ввод 15 · Вывод 5 · Кэш 70 · Запись 10")));

  const persona = renderedSlide("persona", envelope);
  const summary = renderedSlide("summary", envelope);
  const { payload } = buildSlide("persona", envelope);
  for (const label of ["ТВОЙ АРХЕТИП", "ПОЧЕМУ ЭТОТ ТИТУЛ"]) assert.ok(persona.labels.includes(label), label);
  assert.ok(persona.labels.includes("ТОП НАПРАВЛЕНИЙ В СЕССИЯХ CODEX"));
  assert.ok(persona.labels.includes("тестирование"));
  assert.ok(persona.labels.includes(payload.persona.title));
  assert.ok(summary.labels.includes(payload.persona.title));
  for (const label of ["активных дней", "токенов генерации", "всего токенов", `Кэш-хит от входа: ${ruPercent.format(0.36)}`]) {
    assert.ok(summary.labels.includes(label), label);
  }
  assert.ok(summary.text.some(({ label, color }) => label === "5" && color === "#00E676"));
});

test("Summary keeps output and total distinct when composition conflicts", () => {
  const envelope = oneDayBreakdown(100, {
    inputTokens: 5, outputTokens: 110, cacheReadTokens: 20, cacheCreationTokens: 0,
  }, null, true);
  const summary = renderedSlide("summary", envelope);
  assert.ok(summary.labels.includes("Расхождение состава"));
  assert.ok(summary.labels.includes(`Кэш-хит от входа: ${ruPercent.format(0.8)}`));
  const valueOfTile = (caption) => {
    const label = summary.text.find(({ label }) => label === caption);
    assert.ok(label);
    return summary.text.find(({ label: value, left, right, bottom }) =>
      /^\d+$/.test(value) && Math.abs((left + right - label.left - label.right) / 2) < 1e-6 && bottom < label.top,
    )?.label;
  };
  assert.equal(valueOfTile("токенов генерации"), "110");
  assert.equal(valueOfTile("всего токенов"), "100");
});

test("Persona paints an edited proof template and lets an explicit slide subline override it", () => {
  const envelope = readMixed();
  const original = renderedSlide("persona", envelope);
  const { slide, payload } = buildSlide("persona", envelope, (_, recap) => {
    recap.persona.proofTemplate = "Сессий в отчётах: {{reportedSessions}}";
  });
  assert.equal(slide.subline, "");
  assert.equal(payload.persona.proof, "Сессий в отчётах: 3");
  assert.ok(!original.labels.includes(payload.persona.proof));
  assert.ok(render(slide, payload, 3).labels.includes(payload.persona.proof));

  const authored = buildSlide("persona", envelope, (card, recap) => {
    recap.meta.generatedBy = "codex";
    recap.persona.proofTemplate = "Сессий в отчётах: {{reportedSessions}}";
    card.subline = "Авторское доказательство";
  });
  const { labels } = render(authored.slide, authored.payload, 3);
  assert.ok(labels.includes("Авторское доказательство"));
  assert.ok(!labels.includes(authored.payload.persona.proof));
});

test("Persona shows only the first three session topics with localized headings and labels", () => {
  const envelope = readMixed();
  const { usage, codexBehavior } = envelope.stats;
  codexBehavior.observedSessions = 10;
  codexBehavior.hourlyStarts24[22] = 10;
  usage.agents.find(({ id }) => id === "codex").reportedSessions = 10;
  usage.reportedSessions = usage.agents.reduce((total, { reportedSessions }) => total + reportedSessions, 0);
  codexBehavior.engineeringTopics = [
    { topic: "планирование и спеки", sessions: 4 },
    { topic: "рефакторинг и ревью", sessions: 3 },
    { topic: "архитектура и контракты", sessions: 2 },
    { topic: "тестирование", sessions: 1 },
  ];
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  for (const [locale, heading, focus] of [
    ["en", "TOP CODEX SESSION FOCUS", "planning and specs · refactoring and review · architecture and contracts"],
    ["ru", "ТОП НАПРАВЛЕНИЙ В СЕССИЯХ CODEX", "планирование и спеки · рефакторинг и ревью · архитектура и контракты"],
  ]) {
    const { slide, payload } = buildSlide("persona", envelope, undefined, locale);
    const { text } = render(slide, payload, 3);
    const headingIndex = text.findIndex(({ label }) => label === heading);
    assert.ok(headingIndex >= 0, heading);
    const topicRows = text.slice(headingIndex + 1);
    assert.equal(topicRows.map(({ label }) => label).join(" "), focus);
    assert.ok(topicRows.every(({ top, bottom }) => top > text[headingIndex].bottom && bottom <= SAFE_BOTTOM));
  }
});

test("Persona preserves a legacy engineering theme and keeps an explicit callout ahead of it", () => {
  const envelope = readMixed();
  envelope.stats.codexBehavior.engineeringTopics = [{ topic: "тестирование", sessions: 1 }];
  for (const callout of [undefined, "Авторский акцент"]) {
    const { slide, payload } = buildSlide("persona", envelope, (personaCard, recap) => {
      delete recap.meta.autoStory;
      recap.persona.engineeringTheme = "Контракты модулей";
      personaCard.callout = callout;
    });
    const { labels } = render(slide, payload, 3);
    assert.ok(labels.includes(callout ?? "Главная инженерная тема: Контракты модулей"));
    assert.ok(!labels.includes("ТОП НАПРАВЛЕНИЙ В СЕССИЯХ CODEX"));
    assert.ok(!labels.includes("тестирование"));
    if (callout) assert.ok(!labels.includes("Главная инженерная тема: Контракты модулей"));
  }
});
