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
      'export { generateDefaultRecapConfig } from "./src/builder/default-recap.ts";',
      'export { preparePublicPayload } from "./src/builder/build-html.ts";',
      'export { renderSlideByType } from "./src/player/canvas/slides.ts";',
      'export { resolvePalette } from "./src/player/themes.ts";',
    ].join("\n"),
    resolveDir: repoRoot,
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { generateDefaultRecapConfig, preparePublicPayload, renderSlideByType, resolvePalette } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`
);

const readEnvelope = (path) => JSON.parse(readFileSync(path, "utf8"));
const card = ({ slides }, type) => slides.find((slide) => slide.type === type);

function resolveStory({ stats, blocklist }, locale = "ru") {
  const recap = generateDefaultRecapConfig(stats, locale);
  const result = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(result.validationIssues, []);
  assert.deepEqual(result.privacyViolations, []);
  assert.ok(result.payload);
  return result.payload;
}

function renderText(story, type) {
  const text = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  renderSlideByType({
    ctx: {
      globalAlpha: 1,
      save: noop, restore: noop, translate: noop, rotate: noop,
      beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
      arc: noop, arcTo: noop, ellipse: noop, fill: noop, stroke: noop,
      createLinearGradient: gradient, createRadialGradient: gradient,
      measureText(value) {
        const size = Number(this.font?.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? 10);
        return { width: [...value].length * size * 0.56 };
      },
      fillText: (value) => text.push(value),
    },
    payload: story,
    slide: card(story, type),
    palette: resolvePalette("vibe-dark"),
    localTime: 2, progress: 0.5, globalTime: 2, audioEnergy: 0,
  });
  return text;
}

test("a strong agents observation earns the fleet title and closes the hook", () => {
  const envelope = readEnvelope(mixedFixture);
  const behavior = envelope.stats.codexBehavior;
  behavior.toolClassCounts = [
    { toolClass: "агенты", calls: 4, sessions: 1 },
    { toolClass: "MCP", calls: 1, sessions: 1 },
  ];
  behavior.observedFiles = 5;
  behavior.observedSessions = 5;
  behavior.engineeringTopics = [{ topic: "тестирование", sessions: 5 }];

  const story = resolveStory(envelope);
  assert.equal(card(story, "hook").headline, "Кто занял очередь инструментов?");
  assert.match(card(story, "hook").subline, /80% наблюдаемых вызовов Codex/);
  assert.equal(card(story, "persona").eyebrow, "ТВОЙ АРХЕТИП");
  assert.equal(story.persona.title, "Диспетчер ИИ-флота");
  for (const type of ["persona", "summary"]) {
    assert.equal(card(story, type).headline, "");
    assert.equal(card(story, type).subline, "");
    assert.ok(renderText(story, type).some((line) => line.includes(story.persona.title)));
  }
  assert.match(story.persona.proof, /80% из 5 наблюдаемых вызовов Codex/);
  assert.equal(card(story, "persona").callout, undefined);
  assert.equal(story.persona.engineeringTheme, undefined);
  assert.equal(card(story, "hook").headline, story.callback.openingHook);
  assert.match(renderText(story, "summary").join(" "), /Очередь вызовов опустела/);

  const personaText = renderText(story, "persona");
  assert.ok(personaText.includes("ПОЧЕМУ ЭТОТ ТИТУЛ"));
  assert.ok(personaText.includes("ТОП НАПРАВЛЕНИЙ В СЕССИЯХ CODEX"));
  assert.ok(personaText.includes("тестирование"));
});

test("session usage can anchor an archetype without Codex or an engineering topic", () => {
  const story = resolveStory(readEnvelope(usageFixture));
  const profile = card(story, "persona");
  assert.ok(profile);
  assert.equal(profile.headline, "");
  assert.equal(story.persona.title, "Один день в кадре");
  assert.equal(profile.subline, "");
  assert.match(story.persona.proof, /Общий объём — 60 токенов/);
  assert.equal(profile.callout, undefined);
  assert.equal(card(story, "hook").headline, "Что уместилось в один день?");
  assert.match(card(story, "hook").subline, /60 токенов/);
  assert.match(story.callback.closingLine, /Один день, один кадр/);
  assert.doesNotMatch(card(story, "hook").subline, /Данные Claude Code/);
  assert.equal(card(story, "scale").callout, undefined);
  assert.equal(card(story, "arsenal"), undefined);
  assert.doesNotMatch(renderText(story, "persona").join(" "), /Главная инженерная тема/);
});

test("a supported auto story can survive the appearance of a stronger observation", () => {
  const { stats, blocklist } = readEnvelope(mixedFixture);
  const recap = generateDefaultRecapConfig(stats, "ru");
  assert.equal(recap.persona.title, "Монтажёр рабочих дней");

  stats.codexBehavior.toolClassCounts = [
    { toolClass: "агенты", calls: 4, sessions: 1 },
    { toolClass: "MCP", calls: 1, sessions: 1 },
  ];
  assert.equal(generateDefaultRecapConfig(stats, "ru").persona.title, "Диспетчер ИИ-флота");
  const result = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(result.validationIssues, []);
  assert.equal(result.payload?.persona.title, recap.persona.title);
});

test("terminal-heavy tool calls do not earn a trivial terminal title by default", () => {
  const { stats } = readEnvelope(mixedFixture);
  stats.codexBehavior.toolClassCounts = [
    { toolClass: "терминал", calls: 4, sessions: 1 },
    { toolClass: "MCP", calls: 1, sessions: 1 },
  ];
  const recap = generateDefaultRecapConfig(stats, "ru");
  assert.equal(recap.meta.autoStory?.id, "working-calendar");
  assert.notEqual(recap.persona.title, "Терминал крупным планом");
});

test("the growth story needs several active days in both comparison windows", () => {
  const { stats, blocklist } = readEnvelope(mixedFixture);
  const { usage } = stats;
  usage.totalTokens += 30;
  usage.inputTokens += 30;
  usage.cacheHitRatePct = 35;
  for (const entry of [usage.days[1], usage.months[1], usage.models[1], usage.agents[1]]) {
    entry.tokens += 30;
    entry.inputTokens += 30;
  }
  usage.quarterlyModels[1].totalTokens += 30;
  usage.quarterlyModels[1].models[0].tokens += 30;
  assert.equal(generateDefaultRecapConfig(stats, "ru").meta.autoStory.id, "working-calendar");

  const stronger = structuredClone(stats);
  const [december, january] = stronger.usage.days;
  stronger.usage.days = [
    { ...december, date: "2025-12-29", tokens: 1, inputTokens: 1, cacheReadTokens: 0 },
    { ...december, date: "2025-12-30", tokens: 1, inputTokens: 1, cacheReadTokens: 0 },
    { ...december, tokens: 98, inputTokens: 18 },
    { ...january, tokens: 128, inputTokens: 128 },
    { ...january, date: "2026-01-02", tokens: 1, inputTokens: 1 },
    { ...january, date: "2026-01-03", tokens: 1, inputTokens: 1 },
  ];
  stronger.usage.months.forEach((month) => { month.activeDays = 3; });
  Object.assign(stronger.usage, {
    activeDays: 6, longestStreakDays: 6, longestStreakStart: "2025-12-29", longestStreakEnd: "2026-01-03",
  });
  Object.assign(stronger.period, { startDate: "2025-12-29", endDate: "2026-01-03", spanDays: 6 });
  const recap = generateDefaultRecapConfig(stronger, "ru");
  assert.equal(recap.meta.autoStory.id, "activity-growth");
  const current = preparePublicPayload(stronger, recap, blocklist);
  assert.deepEqual(current.validationIssues, []);
  assert.ok(current.payload);
  const stale = preparePublicPayload(stats, recap, blocklist);
  assert.equal(stale.payload, null);
  assert.ok(stale.validationIssues.some(({ field }) => field === "slides[0].subline"));
});

test("partial Codex coverage identifies compactions as logged in both languages", () => {
  const envelope = readEnvelope(mixedFixture);
  const behavior = envelope.stats.codexBehavior;
  Object.assign(behavior, { status: "partial", totalToolCalls: 25, humanPromptsCount: 5, compactionsCount: 2 });
  behavior.toolClassCounts[0].calls += 20;

  assert.match(resolveStory(envelope, "en").persona.proof, /Codex logs recorded 2 compactions/);
  assert.match(resolveStory(envelope, "ru").persona.proof, /В журналах Codex отмечено 2 компакций/);
});

test("an override resolving to an empty string leaves the Persona proof visible", () => {
  const { stats, blocklist } = readEnvelope(mixedFixture);
  stats.codexBehavior.toolClassCounts = [{ toolClass: "агенты", calls: 5, sessions: 1 }];
  const recap = generateDefaultRecapConfig(stats);
  assert.equal(recap.meta.autoStory.id, "agent-fleet");
  recap.meta.generatedBy = "agent";
  for (const slide of recap.slides) {
    slide.enabled = ["hook", "persona", "summary"].includes(slide.type);
  }
  Object.assign(card(recap, "hook"), { headline: "Reviewing the logs", subline: "A new look at the report." });
  card(recap, "summary").subline = "That's a wrap.";
  card(recap, "persona").subline = "{{tokenMetaphor}}";

  const { usage, period, codexBehavior } = stats;
  const zeroCategories = { inputTokens: 0, outputTokens: 0, cacheCreationTokens: 0, cacheReadTokens: 0 };
  for (const entry of [...usage.days, ...usage.months, ...usage.agents]) {
    Object.assign(entry, zeroCategories, { tokens: 0 });
  }
  for (const month of usage.months) month.activeDays = 0;
  Object.assign(usage, zeroCategories, {
    totalTokens: 0, activeDays: 0, cacheHitRatePct: null, models: [], quarterlyModels: [],
    longestStreakDays: 0, longestStreakStart: null, longestStreakEnd: null,
  });
  Object.assign(period, { spanDays: 0, empty: true, shortHistory: false });
  codexBehavior.toolClassCounts = [{ toolClass: "терминал", calls: 5, sessions: 1 }];

  const result = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(result.validationIssues.map(({ field }) => field), ["persona.proofTemplate"]);
});

test("a large output count can drive the story on its own", () => {
  const envelope = readEnvelope(usageFixture);
  const { usage } = envelope.stats;
  usage.outputTokens = 2_000_000;
  usage.totalTokens += usage.outputTokens;
  for (const [row] of [usage.days, usage.months, usage.models, usage.agents]) {
    row.outputTokens = usage.outputTokens;
    row.tokens = usage.totalTokens;
  }
  usage.quarterlyModels[0].totalTokens = usage.totalTokens;
  usage.quarterlyModels[0].models[0].tokens = usage.totalTokens;

  const story = resolveStory(envelope);
  assert.equal(story.persona.title, "Большой тираж");
  assert.equal(card(story, "hook").headline, "Какой вышел тираж?");
  assert.match(card(story, "hook").subline, /2\s+млн.*выходных токенов/);
  assert.match(story.callback.closingLine, /Тираж у тебя/);
});

test("Summary keeps days, generated output and total distinct with an input cache caption", () => {
  const envelope = readEnvelope(mixedFixture);
  const { usage } = envelope.stats;
  for (const entry of [usage, usage.days[0], usage.months[0], usage.models[0], usage.agents[0]]) {
    entry.inputTokens -= 7;
    entry.outputTokens = 7;
  }
  usage.cacheHitRatePct = 41;

  const text = renderText(resolveStory(envelope), "summary");
  assert.equal(text[text.indexOf("активных дней") - 1], "2");
  assert.equal(text[text.indexOf("токенов генерации") - 1], "7");
  assert.equal(text[text.indexOf("всего токенов") - 1], "200");
  assert.ok(text.some((line) => /Кэш-хит от входа: 41\s*%/.test(line)));
  assert.doesNotMatch(text.join(" "), /сессии по отчётам источников/);
});

test("English is the default, high cache read skips the retired cache story, and legacy cache-and-output remains validated", () => {
  const envelope = readEnvelope(usageFixture);
  const { stats, blocklist } = envelope;
  assert.equal(generateDefaultRecapConfig(stats).meta.locale, "en");
  const counts = { inputTokens: 10, outputTokens: 25, cacheReadTokens: 1080 };
  Object.assign(stats.usage, counts, { totalTokens: 1115, cacheHitRatePct: 99 });
  for (const [row] of [stats.usage.days, stats.usage.months, stats.usage.models, stats.usage.agents]) {
    Object.assign(row, counts, { tokens: 1115 });
  }
  stats.usage.quarterlyModels[0].totalTokens = 1115;
  stats.usage.quarterlyModels[0].models[0].tokens = 1115;

  const recap = generateDefaultRecapConfig(stats);
  assert.deepEqual(recap.meta.autoStory, { id: "one-day-output", version: 1, locale: "en" });
  recap.persona.title = "My print shop";
  recap.persona.proofTemplate = "Generated: {{outputTokensFormatted}}.";
  recap.callback.closingLine = "The press can rest.";
  const prepared = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(prepared.validationIssues, []);
  assert.ok(prepared.payload);
  const story = prepared.payload;
  assert.equal(card(story, "arsenal"), undefined);
  const hook = renderText(story, "hook").join(" ");
  assert.match(hook, /What fit into one day\?/);
  assert.match(hook, /Models generated 25 tokens\./);
  const persona = renderText(story, "persona").join(" ");
  assert.match(persona, /My print shop/);
  assert.match(persona, /Generated: 25\./);
  const summary = renderText(story, "summary").join(" ");
  assert.match(summary, /My print shop/);
  assert.match(summary, /The press can rest\./);

  // Saved legacy cache-and-output recaps still validate when supported and fail when cache skew disappears.
  const legacyCache = generateDefaultRecapConfig(stats);
  legacyCache.meta.autoStory = { id: "cache-and-output", version: 1, locale: "en" };
  legacyCache.slides[0].headline = "How many of {{totalTokensFormatted}} tokens were generated?";
  legacyCache.slides[0].subline = "New output: {{outputTokensFormatted}}. Cache reads: {{cacheReadTokensFormatted}}.";
  legacyCache.callback.openingHook = legacyCache.slides[0].headline;
  legacyCache.persona.title = "The Cache Print Shop";
  legacyCache.persona.proofTemplate = "Read from cache: {{cacheReadTokensFormatted}} tokens. Generated: {{outputTokensFormatted}}.";
  legacyCache.callback.closingLine = "The reading room closes. Print run: {{outputTokensFormatted}} tokens.";
  assert.deepEqual(preparePublicPayload(stats, legacyCache, blocklist).validationIssues, []);

  const noCache = structuredClone(stats);
  const flat = { inputTokens: 1090, outputTokens: 25, cacheReadTokens: 0 };
  Object.assign(noCache.usage, flat, { totalTokens: 1115, cacheHitRatePct: 0 });
  for (const [row] of [noCache.usage.days, noCache.usage.months, noCache.usage.models, noCache.usage.agents]) {
    Object.assign(row, flat, { tokens: 1115 });
  }
  const stale = preparePublicPayload(noCache, legacyCache, blocklist);
  assert.ok(stale.validationIssues.some(({ field }) => field === "slides[0].subline" || field === "persona.proofTemplate"));
});

test("a search first move and a calendar streak give the hook two facts", () => {
  const envelope = readEnvelope(mixedFixture);
  const { stats } = envelope;
  const january = stats.usage.days[1];
  stats.usage.days.splice(1, 1, ...Array.from({ length: 5 }, (_, i) => ({
    ...january,
    date: `2026-01-0${i + 1}`,
    tokens: 20,
    inputTokens: 20,
  })));
  Object.assign(stats.usage, { activeDays: 6, longestStreakDays: 6, longestStreakEnd: "2026-01-05" });
  stats.usage.months[1].activeDays = 5;
  Object.assign(stats.period, { endDate: "2026-01-05", spanDays: 6 });
  Object.assign(stats.codexBehavior, {
    observedSessions: 8,
    firstMoveCount: 6,
    firstMoveSessionsTotal: 8,
  });

  const en = resolveStory(envelope, "en");
  assert.equal(card(en, "hook").headline, "What was the first move?");
  assert.match(en.persona.proof, /search.*75%.*6 days/i);
  const ru = resolveStory(envelope, "ru");
  assert.equal(ru.persona.title, "Дежурный по «где это?»");
  assert.match(ru.persona.proof, /поиск.*75%.*6 дн\./);
});

test("the old Russian fleet template is checked without auto-story metadata", () => {
  const { stats, blocklist } = readEnvelope(mixedFixture);
  const recap = generateDefaultRecapConfig(stats, "ru");
  delete recap.meta.autoStory;
  recap.callback.openingHook = "ИИ-флот в деле: {{topToolClassSharePct}}% вызовов Codex — класс «агенты»";
  const hook = card(recap, "hook");
  hook.headline = recap.callback.openingHook;
  hook.subline = "Посмотрим, как прошёл твой сезон в коде";

  stats.codexBehavior.toolClassCounts = [
    { toolClass: "агенты", calls: 4, sessions: 1 },
    { toolClass: "MCP", calls: 1, sessions: 1 },
  ];
  const initial = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(initial.validationIssues, []);
  assert.ok(initial.payload);

  stats.codexBehavior.toolClassCounts = [
    { toolClass: "терминал", calls: 3, sessions: 1 },
    { toolClass: "MCP", calls: 2, sessions: 1 },
  ];
  const stale = preparePublicPayload(stats, recap, blocklist);
  assert.equal(stale.payload, null);
  assert.ok(stale.validationIssues.some(({ field }) => field === "slides[0].headline"));
  recap.meta.generatedBy = "agent";
  const authored = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(authored.validationIssues, []);
  assert.ok(authored.payload);
});
