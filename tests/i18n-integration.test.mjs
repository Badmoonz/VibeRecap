import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  EN_LABELS, RU_LABELS, generateDefaultRecapConfig, preparePublicPayload, validateRecapConfig, writeParseOutputs,
} from "../dist/lib.mjs";
import { mixedFixture, repoRoot, runCli, tempDirectory, usageFixture } from "./mock-scanner.mjs";

const cli = path.join(repoRoot, "prebuilt", "cli.mjs");
const fixture = () => JSON.parse(fs.readFileSync(mixedFixture, "utf8"));

function fullLabels(text) {
  return Object.fromEntries(Object.entries(EN_LABELS).map(([key, value]) => [
    key, [text, ...value.matchAll(/\{[A-Za-z][A-Za-z0-9_]*\}/g)].join(" "),
  ]));
}

test("built-in dictionaries have identical keys and translated phrases preserve their slots", () => {
  assert.deepEqual(Object.keys(RU_LABELS).sort(), Object.keys(EN_LABELS).sort());
  const { stats } = fixture();
  for (const [locale, uiLabels] of [["en", EN_LABELS], ["ru", RU_LABELS]]) {
    assert.deepEqual(validateRecapConfig({ ...generateDefaultRecapConfig(stats, locale), uiLabels }), []);
  }
  const recap = generateDefaultRecapConfig(stats, "ja");
  recap.uiLabels = fullLabels("表示");
  assert.deepEqual(validateRecapConfig(recap), []);
  recap.uiLabels["facts.period.rolling"] = "期間 {unknown}";
  assert.ok(validateRecapConfig(recap).some(({ field }) => field === "uiLabels.facts.period.rolling"));
  const english = generateDefaultRecapConfig(stats, "en");
  for (const [key, value, field] of [
    ["tool.terminal", "", "uiLabels.tool.terminal"],
    ["tool.terminal", 42, "uiLabels.tool.terminal"],
    ["tool.terminal", "x".repeat(300), "uiLabels.tool.terminal"],
    ["bad.unknown", "text", "uiLabels"],
  ]) {
    english.uiLabels = { [key]: value };
    assert.ok(validateRecapConfig(english).some((issue) => issue.field === field), key);
  }
});

test("a legacy Russian recap builds in Russian on an English machine", (t) => {
  const dir = tempDirectory(t);
  const envelope = fixture();
  writeParseOutputs(dir, envelope);
  const recap = generateDefaultRecapConfig(envelope.stats, "ru");
  delete recap.meta.autoStory;
  delete recap.uiLabels;
  const file = path.join(dir, "recap.json");
  const original = JSON.stringify(recap);
  fs.writeFileSync(file, original);
  const result = runCli(cli, dir, "build", [], { LC_ALL: "en_US.UTF-8" });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(file, "utf8"), original);
  const html = fs.readFileSync(path.join(dir, "recap.html"), "utf8");
  assert.match(html, /<html lang="ru"(?:\s|>)/);
  assert.ok(html.includes("сессии по отчётам источников"));
});

test("third languages need all overrides to validate and produce a localized offline HTML", (t) => {
  const dir = tempDirectory(t);
  const envelope = fixture();
  writeParseOutputs(dir, envelope);
  const init = runCli(cli, dir, "init-recap", ["--locale", "ja"]);
  assert.equal(init.status, 0, init.stderr);
  const recapFile = path.join(dir, "recap.json");
  const recap = JSON.parse(fs.readFileSync(recapFile, "utf8"));
  assert.equal(recap.meta.locale, "ja");

  recap.uiLabels = { "tool.terminal": "ターミナル" };
  fs.writeFileSync(recapFile, JSON.stringify(recap));
  for (const cmd of ["validate", "build"]) {
    const result = runCli(cli, dir, cmd);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /uiLabels\./);
  }
  assert.ok(!fs.existsSync(path.join(dir, "recap.html")));

  recap.meta.generatedBy = "agent";
  recap.uiLabels = fullLabels("表示");
  for (const slide of recap.slides) {
    slide.eyebrow = "記録";
    slide.headline = "コードの記録";
    slide.subline = "選択した期間のレポート";
    delete slide.callout;
  }
  recap.callback = { openingHook: "コードの記録", closingLine: "また次の記録で" };
  recap.persona = { title: "コードの探検家", proofTemplate: "{{activeDays}} 日" };
  fs.writeFileSync(recapFile, JSON.stringify(recap));
  for (const cmd of ["validate", "build"]) {
    const result = runCli(cli, dir, cmd);
    assert.equal(result.status, 0, result.stderr);
  }
  const html = fs.readFileSync(path.join(dir, "recap.html"), "utf8");
  assert.match(html, /<html lang="ja"(?:\s|>)/);
  assert.ok(html.includes("コードの記録"));
  assert.ok(html.includes("data:audio/mp4;base64,"));
});

test("a saved Japanese recap builds with the original full dictionary", (t) => {
  const dir = tempDirectory(t);
  const envelope = fixture();
  writeParseOutputs(dir, envelope);
  const recap = generateDefaultRecapConfig(envelope.stats, "ja");
  recap.uiLabels = fullLabels("表示");
  delete recap.uiLabels["canvas.models.quarterLead"];
  delete recap.uiLabels["canvas.persona.sessionFocus"];
  const models = recap.slides.find(({ type }) => type === "models");
  const persona = recap.slides.find(({ type }) => type === "persona");
  assert.ok(persona.enabled);
  const recapPath = path.join(dir, "recap.json");
  for (const enabled of [false, true]) {
    models.enabled = enabled;
    persona.callout = enabled ? undefined : "自分の言葉";
    const saved = JSON.stringify(recap);
    fs.writeFileSync(recapPath, saved);
    for (const command of ["validate", "build"]) {
      const result = runCli(cli, dir, command);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(fs.readFileSync(recapPath, "utf8"), saved);
    }
  }

  for (const key of Object.keys(recap.uiLabels)) {
    const withoutRequiredLabel = { ...recap, uiLabels: { ...recap.uiLabels } };
    delete withoutRequiredLabel.uiLabels[key];
    assert.ok(validateRecapConfig(withoutRequiredLabel).some(({ field }) => field === `uiLabels.${key}`), key);
  }
  delete recap.uiLabels["canvas.persona.theme"];
  fs.writeFileSync(recapPath, JSON.stringify(recap));
  for (const command of ["validate", "build"]) {
    const result = runCli(cli, dir, command);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /uiLabels\.canvas\.persona\.theme/);
  }
});

test("registered source names keep provenance inside translated usage labels", () => {
  const { stats, blocklist } = JSON.parse(fs.readFileSync(usageFixture, "utf8"));
  blocklist.projectTokens.push("Claude Code");
  const recap = generateDefaultRecapConfig(stats, "en");
  recap.uiLabels = { "facts.usage.source": "From {source}" };
  recap.slides[0].subline = "{{usageLabel}}";
  const prepared = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(prepared.validationIssues, []);
  assert.deepEqual(prepared.privacyViolations, []);
  assert.equal(prepared.payload.stats.usageLabel, "From Claude Code");
  assert.equal(prepared.payload.slides[0].subline, "From Claude Code");

  recap.slides[0].subline = "Claude Code · {{usageLabel}}";
  assert.ok(preparePublicPayload(stats, recap, blocklist).privacyViolations.some(({ field }) =>
    field === "slides[0].subline"));
  recap.slides[0].subline = "{{usageLabel}}";
  recap.uiLabels["facts.usage.source"] = "Claude Code · From {source}";
  assert.ok(preparePublicPayload(stats, recap, blocklist).privacyViolations.some(({ field }) =>
    field === "uiLabels.facts.usage.source"));
});

test("confirmed tool classes keep provenance when a translated signature reorders them", () => {
  const { stats, blocklist } = fixture();
  blocklist.projectTokens.push("search", "editing");
  const recap = generateDefaultRecapConfig(stats, "en");
  recap.uiLabels = { "facts.signature.pair": "{to} then {from}" };
  recap.slides[0].headline = "{{signaturePairLabel}}";
  const prepared = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(prepared.validationIssues, []);
  assert.deepEqual(prepared.privacyViolations, []);
  assert.equal(prepared.payload.slides[0].headline, "editing then search");

  recap.slides[0].headline = "search: {{signaturePairLabel}}";
  assert.ok(preparePublicPayload(stats, recap, blocklist).privacyViolations.some(({ field }) =>
    field === "slides[0].headline"));
  recap.slides[0].headline = "{{signaturePairLabel}}";
  recap.uiLabels["tool.edit"] = "editing";
  assert.ok(preparePublicPayload(stats, recap, blocklist).privacyViolations.some(({ field }) =>
    field === "uiLabels.tool.edit"));
  recap.uiLabels["tool.edit"] = "revision";
  const partlyTranslated = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(partlyTranslated.privacyViolations, []);
  assert.equal(partlyTranslated.payload.slides[0].headline, "revision then search");
});

test("built-in fact translations have provenance but translated overrides and private-use locales are linted", () => {
  const { stats, blocklist } = fixture();
  blocklist.projectTokens.push("terminal", "secretproj", "secret");
  const recap = generateDefaultRecapConfig(stats, "en");
  recap.meta.generatedBy = "agent";
  recap.slides[0].headline = "Tool class: {{topToolClass}}";
  const prepared = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(prepared.validationIssues, []);
  assert.deepEqual(prepared.privacyViolations, []);
  assert.equal(prepared.payload.slides[0].headline, "Tool class: terminal");
  blocklist.projectTokens.push("терминал");
  const russian = { ...recap, meta: { ...recap.meta, locale: "ru" } };
  assert.deepEqual(preparePublicPayload(stats, russian, blocklist).privacyViolations, []);

  for (const [overrides, field] of [
    [{ "tool.terminal": "terminal" }, "uiLabels.tool.terminal"],
    [{ "tool.edit": "secretproj" }, "uiLabels.tool.edit"],
  ]) {
    const overridden = { ...recap, uiLabels: overrides };
    const result = preparePublicPayload(stats, overridden, blocklist);
    assert.equal(result.payload, null);
    assert.ok(result.privacyViolations.some((issue) => issue.field === field));
    assert.ok(result.privacyViolations.every((issue) => !issue.reason.includes("secretproj")));
  }
  for (const locale of ["en-x-secretproj", "en-x-other-secret"]) {
    const result = preparePublicPayload(stats, { ...recap, meta: { ...recap.meta, locale } }, blocklist);
    assert.equal(result.payload, null);
    assert.ok(result.privacyViolations.some(({ field }) => field === "meta.locale"));
  }
});

test("locale lint exempts only recognized core subtags and Unicode options", () => {
  const { stats, blocklist } = fixture();
  blocklist.projectTokens.push("secret", "hidden-proj", "pt-br", "latn", "unrg", "fra");
  for (const locale of ["en-u-ca-secret", "en-u-secret-nu-latn", "en-t-de-DE-h0-secret",
    "en-t-de-DE-secret", "en-secret", "en-fra", "en-v-hidden-proj", "x-secret", "en-x-secret", "unrg"]) {
    const recap = generateDefaultRecapConfig(stats, locale);
    if (locale === "x-secret" || locale === "unrg") recap.uiLabels = fullLabels("表示");
    const result = preparePublicPayload(stats, recap, blocklist);
    assert.equal(result.payload, null, locale);
    assert.deepEqual(result.privacyViolations.map(({ field }) => field), ["meta.locale"], locale);
  }
  for (const locale of ["pt-BR", "en-Latn", "ar-EG-u-nu-latn"]) {
    const recap = generateDefaultRecapConfig(stats, locale);
    recap.uiLabels = fullLabels("表示");
    const result = preparePublicPayload(stats, recap, blocklist);
    assert.deepEqual(result.validationIssues, [], locale);
    assert.deepEqual(result.privacyViolations, [], locale);
    assert.equal(result.payload.meta.locale, locale);
  }
});

test("full translations protect template syntax and substituted years while linting literal translator text", (t) => {
  for (const name of ["mixed-envelope.json", "usage-only-envelope.json"]) {
    const dir = tempDirectory(t);
    const envelope = JSON.parse(fs.readFileSync(path.join(repoRoot, "tests", "fixtures", name), "utf8"));
    envelope.blocklist.projectTokens.push("count", "2025");
    writeParseOutputs(dir, envelope);
    const recap = generateDefaultRecapConfig(envelope.stats, "ja");
    recap.uiLabels = {
      ...fullLabels("表示"),
      "facts.period.range": "{start}年から{end}年",
      "facts.quarter.withYear": "{year}年 第{quarter}四半期",
    };
    recap.meta.yearLabel = "期間 {{periodLabel}}";
    const recapPath = path.join(dir, "recap.json");
    fs.writeFileSync(recapPath, JSON.stringify(recap));
    for (const command of ["validate", "build"]) {
      const result = runCli(cli, dir, command);
      assert.equal(result.status, 0, result.stderr);
    }
    if (name === "mixed-envelope.json") {
      const { payload } = preparePublicPayload(envelope.stats, recap, envelope.blocklist);
      assert.equal(payload.meta.yearLabel, "期間 2025年から2026年");
      assert.equal(payload.period.label, "2025年から2026年");
      assert.equal(payload.stats.quarterlyModels[0].label, "2025年 第4四半期");
    }

    for (const [key, text] of [
      ["canvas.tokens.total", "count {count}"],
      ["facts.period.range", "2025 {start}年から{end}年"],
      ["facts.quarter.withYear", "2025 {year}年 第{quarter}四半期"],
    ]) {
      const rejected = { ...recap, uiLabels: { ...recap.uiLabels, [key]: text } };
      fs.writeFileSync(recapPath, JSON.stringify(rejected));
      const result = runCli(cli, dir, "build");
      assert.equal(result.status, 1, result.stderr);
      assert.ok(result.stderr.includes(`uiLabels.${key}`), result.stderr);
    }
  }
});

test("localized en and ru projections preserve v3 numbers, raw category keys and seed", () => {
  const { stats, blocklist } = fixture();
  const build = (locale) => {
    const recap = generateDefaultRecapConfig(stats, locale);
    recap.meta.generatedBy = "agent";
    recap.slides[0].headline = "{{topToolClass}}";
    const result = preparePublicPayload(stats, recap, blocklist);
    assert.deepEqual(result.validationIssues, []);
    assert.deepEqual(result.privacyViolations, []);
    return result.payload;
  };
  const en = build("en");
  const ru = build("ru");
  assert.notEqual(en.slides[0].headline, ru.slides[0].headline);
  for (const key of [
    "seedHash", "activeDays", "reportedSessions", "totalTokens", "inputTokens",
    "outputTokens", "cacheReadTokens", "cacheCreationTokens", "dailyActivity", "modelsBreakdown", "agentsBreakdown",
  ]) assert.deepEqual(en.stats[key], ru.stats[key], key);
  assert.deepEqual(en.stats.codexBehavior.toolClassCounts, ru.stats.codexBehavior.toolClassCounts);
});
