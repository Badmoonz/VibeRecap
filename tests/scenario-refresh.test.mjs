import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createMock, mixedFixture, mockOptions, repoRoot, runCli, tempDirectory, usageFixture } from "./mock-scanner.mjs";

const cli = path.join(repoRoot, "prebuilt", "cli.mjs");
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

function scenario(t, initial = mixedFixture, locale = "ru") {
  const dir = tempDirectory(t);
  const out = path.join(dir, "out");
  const mock = createMock(path.join(dir, "mock-scanner"));
  const recapPath = path.join(out, "recap.json");
  const htmlPath = path.join(out, "recap.html");
  const run = (command, args = []) => runCli(cli, out, command, args);
  function parse(fixture, flags = []) {
    const source = readJson(fixture).stats.sources.map(({ id }) => id).join(",");
    const result = runCli(cli, out, "parse", ["--source", source, "--period", "all", ...flags], {
      VIBERECAP_SCANNER_BIN: mock,
      VIBE_MOCK_ENVELOPE: fixture instanceof URL ? fileURLToPath(fixture) : fixture,
    });
    assert.equal(result.status, 0, result.stderr);
  }
  parse(initial);
  const init = run("init-recap", ["--locale", locale]);
  assert.equal(init.status, 0, init.stderr);
  return { dir, recapPath, htmlPath, parse, run };
}

function assertIncompatible(run, cards, auto) {
  for (const command of ["validate", "build"]) {
    const result = run(command);
    assert.equal(result.status, 1, result.stderr);
    for (const card of cards) {
      assert.match(result.stderr, new RegExp(`карточка ${card} · slides\\[\\d+\\]\\.`));
    }
    assert.match(result.stderr, /Файл recap\.json сохранён/);
    if (auto) assert.match(result.stderr, /node prebuilt\/cli\.mjs init-recap --force/);
    else assert.doesNotMatch(result.stderr, /--force/);
  }
}

test("a mixed default scenario reports incompatible cards after switching to Claude-only", mockOptions, (t) => {
  const { recapPath, htmlPath, parse, run } = scenario(t);
  const original = fs.readFileSync(recapPath);
  parse(usageFixture);

  assert.equal(run("init-recap").status, 0);
  assertIncompatible(run, ["growth", "arsenal", "spotlight"], true);
  assert.deepEqual(fs.readFileSync(recapPath), original);
  assert.equal(fs.existsSync(htmlPath), false);

  for (const [command, flags] of [["init-recap", ["--force"]], ["validate", []], ["build", []]]) {
    const result = run(command, flags);
    assert.equal(result.status, 0, result.stderr);
  }
  assert.equal(readJson(recapPath).slides.find(({ id }) => id === "spotlight").enabled, false);
  assert.equal(fs.existsSync(htmlPath), true);
});

test("switching from measured Codex to --no-enrich gives exact card diagnostics", mockOptions, (t) => {
  const { dir, recapPath, parse, run } = scenario(t);
  const manualChange = readJson(recapPath);
  manualChange.slides[0].headline = "Правка в существующем шаблоне";
  const arsenal = manualChange.slides.find(({ type }) => type === "arsenal");
  assert.equal(arsenal.eyebrow, "АРСЕНАЛ CODEX");
  assert.equal(arsenal.headline, "Вызовов на промпт — {{delegationRatio}}");
  assert.equal(arsenal.callout, "Главные классы: {{topToolClassesSummary}}");
  arsenal.headline = "Действия Codex";
  delete arsenal.callout;
  fs.writeFileSync(recapPath, JSON.stringify(manualChange));
  const original = fs.readFileSync(recapPath);

  const disabled = readJson(mixedFixture);
  disabled.stats.generationId = disabled.blocklist.generationId = "cccccccccccccccccccccccc";
  disabled.stats.codexBehavior = {
    source: "codex",
    status: "disabled",
    observedFiles: 0,
    observedSessions: 0,
    totalToolCalls: null,
    toolCallsWithoutCallId: null,
    humanPromptsCount: null,
    compactionsCount: null,
    politenessCount: null,
    hourlyStarts24: null,
    toolClassCounts: [],
    firstMoveClass: null,
    firstMoveCount: null,
    firstMoveSessionsTotal: null,
    signaturePairFrom: null,
    signaturePairTo: null,
    signatureSessions: null,
    topMcpServers: [],
    topSkills: [],
    engineeringTopics: [],
    peakDay: null,
  };
  disabled.blocklist.allowedMcpNames = [];
  disabled.blocklist.allowedSkillNames = [];
  const fixture = path.join(dir, "disabled.json");
  fs.writeFileSync(fixture, JSON.stringify(disabled));
  parse(fixture, ["--no-enrich"]);

  assertIncompatible(run, ["arsenal", "spotlight"], true);
  assert.match(run("validate").stderr, /карточка arsenal · slides\[\d+\]\.enabled/);
  assert.deepEqual(fs.readFileSync(recapPath), original);
});

test("the author can fix incompatible cards without losing personal copy", mockOptions, (t) => {
  const { recapPath, htmlPath, parse, run } = scenario(t);
  const author = readJson(recapPath);
  author.meta.generatedBy = "agent";
  author.slides[0].headline = "Личный заголовок";
  fs.writeFileSync(recapPath, JSON.stringify(author, null, 2));
  const original = fs.readFileSync(recapPath);
  parse(usageFixture);

  assert.equal(run("init-recap").status, 0);
  assertIncompatible(run, ["growth", "arsenal", "spotlight"], false);
  assert.deepEqual(fs.readFileSync(recapPath), original);

  for (const slide of author.slides) {
    if (["growth", "arsenal", "spotlight"].includes(slide.type)) slide.enabled = false;
  }
  author.slides[0].subline = "Весь объём уместился в один день.";
  author.persona.title = "Один рабочий день";
  author.persona.proofTemplate = "Наблюдался день с {{totalTokensFormatted}} токенами.";
  author.callback.closingLine = "День вошёл в историю.";
  fs.writeFileSync(recapPath, JSON.stringify(author, null, 2));
  const corrected = fs.readFileSync(recapPath);
  for (const command of ["validate", "build"]) {
    const result = run(command);
    assert.equal(result.status, 0, result.stderr);
  }
  assert.match(fs.readFileSync(htmlPath, "utf8"), /Личный заголовок/);
  assert.deepEqual(fs.readFileSync(recapPath), corrected);
});

function fleetScans(t) {
  const dir = tempDirectory(t);
  const previous = readJson(mixedFixture);
  previous.stats.codexBehavior.toolClassCounts = [
    { toolClass: "агенты", calls: 4, sessions: 1 },
    { toolClass: "MCP", calls: 1, sessions: 1 },
  ];
  const previousFixture = path.join(dir, "previous.json");
  fs.writeFileSync(previousFixture, JSON.stringify(previous));
  const latest = structuredClone(previous);
  latest.stats.generationId = latest.blocklist.generationId = "dddddddddddddddddddddddd";
  latest.stats.codexBehavior.toolClassCounts = [
    { toolClass: "терминал", calls: 3, sessions: 1 },
    { toolClass: "MCP", calls: 2, sessions: 1 },
  ];
  const currentFixture = path.join(dir, "current.json");
  fs.writeFileSync(currentFixture, JSON.stringify(latest));
  return { previousFixture, currentFixture };
}

test("a repeated mixed parse rejects an unsupported auto title with available placeholders", mockOptions, (t) => {
  const { previousFixture, currentFixture } = fleetScans(t);
  const { recapPath, htmlPath, parse, run } = scenario(t, previousFixture, "en");
  const generated = fs.readFileSync(recapPath, "utf8");
  const recap = JSON.parse(generated);
  assert.equal(recap.meta.generatedBy, "init-recap");
  assert.deepEqual(recap.meta.autoStory, { id: "agent-fleet", version: 1, locale: "en" });
  assert.equal(recap.persona.title, "Flight Deck Lead");
  assert.match(recap.slides.find(({ type }) => type === "hook").subline, /Agent tools.*\{\{topToolClassSharePct\}\}/);
  assert.equal(run("validate").status, 0);
  parse(currentFixture);

  for (const command of ["validate", "build"]) {
    const result = run(command);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /\[карточка hook · slides\[0\]\.subline\].*основание автосценария/);
    assert.match(result.stderr, /init-recap --force/);
    assert.doesNotMatch(result.stderr, /Для указанной метрики нет значения/);
  }
  assert.deepEqual(fs.readFileSync(recapPath, "utf8"), generated);
  assert.equal(fs.existsSync(htmlPath), false);

  for (const author of ["agent", "codex"]) {
    recap.meta.generatedBy = author;
    recap.callback.closingLine = "The credits are rolling.";
    const edited = JSON.stringify(recap, null, 2);
    fs.writeFileSync(recapPath, edited);
    for (const command of ["validate", "build"]) {
      const result = run(command);
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, /\[карточка hook · slides\[0\]\.subline\].*основание автосценария/);
      assert.match(result.stderr, /Файл recap\.json сохранён/);
      assert.doesNotMatch(result.stderr, /init-recap --force|Для указанной метрики нет значения/);
    }
    assert.deepEqual(fs.readFileSync(recapPath, "utf8"), edited);
    assert.equal(fs.existsSync(htmlPath), false);
  }

  const hook = recap.slides.find(({ type }) => type === "hook");
  const persona = recap.slides.find(({ type }) => type === "persona");
  const summary = recap.slides.find(({ type }) => type === "summary");
  Object.assign(hook, { headline: "A calendar of small steps", subline: "Two dates light up in the report." });
  persona.headline = summary.headline = "Calendar keeper";
  const partlyRewritten = JSON.stringify(recap, null, 2);
  fs.writeFileSync(recapPath, partlyRewritten);
  const staleProof = run("build");
  assert.equal(staleProof.status, 1, staleProof.stderr);
  assert.match(staleProof.stderr, /\[persona\.proofTemplate\].*основание автосценария/);
  assert.deepEqual(fs.readFileSync(recapPath, "utf8"), partlyRewritten);

  persona.subline = "Tokens appeared on two calendar days.";
  // Exercise the hidden fallback even with the stricter auto-draft author flag.
  recap.meta.generatedBy = "init-recap";
  const independentlyRewritten = JSON.stringify(recap, null, 2);
  fs.writeFileSync(recapPath, independentlyRewritten);
  for (const command of ["validate", "build"]) {
    const result = run(command);
    assert.equal(result.status, 0, result.stderr);
  }
  assert.match(fs.readFileSync(htmlPath, "utf8"), /A calendar of small steps/);
  assert.deepEqual(fs.readFileSync(recapPath, "utf8"), independentlyRewritten);

  recap.callback.openingHook = "Earlier take: {{reasoningOutputTokensFormatted}} reasoning tokens.";
  recap.persona.proofTemplate = "{{reasoningOutputTokensFormatted}}";
  const rewrittenWithUnavailableFallbacks = JSON.stringify(recap, null, 2);
  fs.writeFileSync(recapPath, rewrittenWithUnavailableFallbacks);
  const hidden = run("build");
  assert.equal(hidden.status, 0, hidden.stderr);
  assert.deepEqual(fs.readFileSync(recapPath, "utf8"), rewrittenWithUnavailableFallbacks);
  assert.doesNotMatch(fs.readFileSync(htmlPath, "utf8"), /Earlier take/);

  assert.equal(run("init-recap", ["--force"]).status, 0);
  const fresh = run("build");
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.equal(readJson(recapPath).persona.title, "Calendar Cut Editor");
  assert.equal(readJson(recapPath).meta.locale, "en");
  assert.doesNotMatch(fs.readFileSync(htmlPath, "utf8"), /Agent tools accounted for 60%/);
});

test("a Russian translation of the English auto story retains the Persona evidence check", mockOptions, (t) => {
  const { previousFixture, currentFixture } = fleetScans(t);
  const { recapPath, htmlPath, parse, run } = scenario(t, previousFixture, "en");
  const { autoStory } = readJson(recapPath).meta;
  assert.deepEqual(autoStory, { id: "agent-fleet", version: 1, locale: "en" });

  const init = run("init-recap", ["--locale", "ru", "--force"]);
  assert.equal(init.status, 0, init.stderr);
  const translated = readJson(recapPath);
  assert.deepEqual(translated.meta.autoStory, { ...autoStory, locale: "ru" });
  translated.meta.autoStory = autoStory;
  translated.meta.generatedBy = "agent";
  translated.slides.find(({ type }) => type === "hook").enabled = false;
  assert.match(translated.persona.proofTemplate, /\{\{topToolClassSharePct\}\}%.*«агенты»/);
  const draft = JSON.stringify(translated, null, 2);
  fs.writeFileSync(recapPath, draft);
  const valid = run("validate");
  assert.equal(valid.status, 0, valid.stderr);

  parse(currentFixture);
  for (const command of ["validate", "build"]) {
    const result = run(command);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /\[persona\.proofTemplate\].*основание автосценария/);
    assert.doesNotMatch(result.stderr, /Для указанной метрики нет значения/);
  }
  assert.equal(fs.readFileSync(recapPath, "utf8"), draft);
  assert.equal(fs.existsSync(htmlPath), false);

  const persona = translated.slides.find(({ type }) => type === "persona");
  const summary = translated.slides.find(({ type }) => type === "summary");
  persona.headline = summary.headline = "Хранитель календаря";
  persona.subline = "Токены зарегистрированы в два разных дня.";
  summary.subline = "Два дня вошли в отчёт.";
  const rewritten = JSON.stringify(translated, null, 2);
  fs.writeFileSync(recapPath, rewritten);
  for (const command of ["validate", "build"]) {
    const result = run(command);
    assert.equal(result.status, 0, result.stderr);
  }
  assert.match(fs.readFileSync(htmlPath, "utf8"), /Хранитель календаря/);
  assert.equal(fs.readFileSync(recapPath, "utf8"), rewritten);
});
