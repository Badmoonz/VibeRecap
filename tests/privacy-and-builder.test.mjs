import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { buildStandaloneHtml, generateDefaultRecapConfig, preparePublicPayload, writeParseOutputs } from "../dist/lib.mjs";
import { createMock, mixedFixture, mockOptions, repoRoot, runCli, tempDirectory, usageFixture } from "./mock-scanner.mjs";

const cli = path.join(repoRoot, "prebuilt", "cli.mjs");
const load = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const payloadFromHtml = (html) => JSON.parse(
  html.match(/<script\s+id="recap-payload"\s+type="application\/json">([\s\S]*?)<\/script>/)?.[1] ?? "",
);

function assertBundledAudio(audio, selectedIndex) {
  assert.equal(audio.mode, "custom");
  assert.deepEqual(audio.bundledTracks.map(({ id }) => id), ["vibe-beat-1", "vibe-beat-2", "vibe-beat-3"]);
  for (const [index, { label }] of audio.bundledTracks.entries()) {
    assert.ok(label.startsWith(`VibeBeat ${index + 1} · `), label);
  }
  assert.equal(audio.defaultBundledTrackId, audio.bundledTracks[selectedIndex].id);
  assert.deepEqual(Object.keys(audio).filter((field) => audio[field] !== undefined).sort(), [
    "audioStartSec", "beatSync", "bundledTracks", "defaultBundledTrackId", "fadeInSec", "fadeOutSec", "mode",
  ]);
}

test("an explicit VibeBeat path selects the matching bundled track without embedding it again", () => {
  const { stats, blocklist } = load(mixedFixture);
  const recap = generateDefaultRecapConfig(stats);
  recap.audio.customAudioPath = "assets/default-track-2.m4a";
  const prepared = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(prepared.validationIssues, []);
  assert.deepEqual(prepared.privacyViolations, []);
  assertBundledAudio(prepared.payload.audio, 1);
});

test("public payload blocks model, MCP and skill project/branch collisions even if allowlisted", () => {
  const { stats, blocklist } = load(mixedFixture);
  const recap = generateDefaultRecapConfig(stats);
  const baseline = preparePublicPayload(stats, recap, blocklist);
  assert.deepEqual(baseline.validationIssues, []);
  assert.deepEqual(baseline.privacyViolations, []);
  const cases = [
    ["modelsBreakdown", "claude-sonnet-4-5", "allowedModelNames"],
    ["topMcpServers", "context7", "allowedMcpNames"],
    ["topSkills", "private-skill-canary", "allowedSkillNames"],
  ];
  for (const [field, canary, allowlist] of cases) {
    const input = structuredClone(stats);
    if (field === "topSkills") input.codexBehavior.topSkills[0].name = canary;
    const guard = structuredClone(blocklist);
    guard.projectTokens.push(canary);
    if (!guard[allowlist].includes(canary)) guard[allowlist].push(canary);
    const result = preparePublicPayload(input, generateDefaultRecapConfig(input), guard);
    assert.equal(result.payload, null);
    assert.ok(result.privacyViolations.some((v) => v.field.includes(field)), JSON.stringify(result));
    assert.ok(!JSON.stringify(result.privacyViolations).includes(canary));
  }
});

test("raw publication refuses mislabeled model, MCP and skill, path and branch canaries", (t) => {
  const output = path.join(tempDirectory(t), "untouched");
  const canaryPath = "/Users/alice/private-path-canary";
  const canaryBranch = "feature/branch-canary";
  const mutations = [
    (input) => { input.stats.usage.models[0].model = canaryPath; },
    (input) => { input.stats.usage.quarterlyModels[0].models[0].model = canaryPath; },
    (input) => { input.stats.usage.quarterlyModels[0].topModel = canaryPath; },
    (input) => { input.stats.codexBehavior.topMcpServers[0].name = canaryPath; },
    (input) => { input.stats.codexBehavior.topSkills[0].name = canaryPath; },
    (input) => { input.stats.sources[0].label = canaryPath; },
    (input) => {
      input.stats.codexBehavior.topSkills[0].name = canaryBranch;
      input.blocklist.projectTokens.push(canaryBranch);
      input.blocklist.allowedSkillNames.push(canaryBranch);
    },
  ];
  for (const mutate of mutations) {
    const input = load(mixedFixture);
    mutate(input);
    assert.throws(() => writeParseOutputs(output, input), (error) => {
      assert.match(error.message, /Privacy Lint Guard/);
      assert.doesNotMatch(error.message, /private-path-canary|branch-canary/);
      return true;
    });
    assert.equal(fs.existsSync(output), false);
  }
});

test("Privacy Lint Guard redacts violations for path, secret, branch and custom slide ID leaks", () => {
  const { stats, blocklist } = load(mixedFixture);
  blocklist.projectTokens.push("viberecap", "vibe-recap", "codex", "recap", "feature/branch-canary");
  const recap = generateDefaultRecapConfig(stats);
  const clean = preparePublicPayload(stats, recap, blocklist);
  assert.ok(clean.payload, JSON.stringify(clean.validationIssues));
  assert.deepEqual(clean.privacyViolations, []);

  const canaries = [
    "/tmp/path-canary/log",
    "sk-1234567890abcdef",
    "feature/branch-canary",
    "secret-alpha",
  ];
  for (const canary of canaries) {
    const leaked = structuredClone(recap);
    leaked.slides[0].headline = `Текст ${canary}`;
    const result = preparePublicPayload(stats, leaked, blocklist);
    assert.equal(result.payload, null);
    assert.ok(result.privacyViolations.some((v) => v.field === "slides[0].headline"));
    assert.ok(!JSON.stringify(result.privacyViolations).includes(canary));
  }
  recap.slides[0].id = "secret-alpha";
  const leakedId = preparePublicPayload(stats, recap, blocklist);
  assert.equal(leakedId.payload, null);
  assert.ok(leakedId.privacyViolations.some((v) => v.field === "slides[0].id"));
});

test("invalid options fail validation and HTML escapes author-supplied markup", async (t) => {
  const { stats, blocklist } = load(mixedFixture);
  const recap = generateDefaultRecapConfig(stats);
  const bad = structuredClone(recap);
  bad.audio.mode = "custom";
  delete bad.audio.customAudioPath;
  bad.theme.backgroundStyle = "image";
  bad.theme.unexpectedFlag = true;
  const checked = preparePublicPayload(stats, bad, blocklist);
  assert.equal(checked.payload, null);
  assert.ok(checked.validationIssues.length >= 3);

  recap.meta.yearLabel = '2026"><img src=x onerror=alert(1)>';
  const { payload } = preparePublicPayload(stats, recap, blocklist);
  assert.ok(payload);
  const outHtmlPath = path.join(tempDirectory(t), "recap-xss.html");
  await buildStandaloneHtml({ repoRoot, payload, outHtmlPath });
  const html = fs.readFileSync(outHtmlPath, "utf8");
  assert.ok(!html.includes("<img src=x onerror=alert(1)>"));
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
});

test("init-recap, validate and build all reject missing, mismatched or stale stats before writing", (t) => {
  const dir = tempDirectory(t);
  const out = path.join(dir, "out");
  const mixed = load(mixedFixture);
  const usage = load(usageFixture);
  writeParseOutputs(out, mixed);

  const blocklistPath = path.join(out, ".lint-blocklist.json");
  const statsPath = path.join(out, "stats.json");
  const assertRejected = (message) => {
    for (const command of ["init-recap", "validate", "build"]) {
      const result = runCli(cli, out, command);
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, message);
      assert.ok(!fs.existsSync(path.join(out, "recap.json")));
      assert.ok(!fs.existsSync(path.join(out, "recap.html")));
    }
  };
  fs.unlinkSync(blocklistPath);
  assertRejected(/обязательный файл \.lint-blocklist\.json/);
  fs.writeFileSync(blocklistPath, JSON.stringify(usage.blocklist));
  assertRejected(/generationId/);
  fs.unlinkSync(blocklistPath);
  for (const schemaVersion of [1, 2]) {
    fs.writeFileSync(statsPath, JSON.stringify({ schemaVersion }));
    assertRejected(new RegExp(`schemaVersion ${schemaVersion}.*parse.*--source.*--period`, "s"));
  }
});

test("legacy v2 rebuild diagnostics preserve the authored recap verbatim", (t) => {
  const out = tempDirectory(t);
  const recapPath = path.join(out, "recap.json");
  const { stats } = load(mixedFixture);
  const recap = generateDefaultRecapConfig(stats);
  recap.meta.generatedBy = "codex";
  recap.slides[0].headline = "Мой авторский хук";
  const authored = JSON.stringify(recap, null, 2);
  fs.writeFileSync(recapPath, authored);
  fs.writeFileSync(path.join(out, "stats.json"), JSON.stringify({ ...stats, schemaVersion: 2 }));
  for (const command of ["build", "validate", "init-recap"]) {
    const result = runCli(cli, out, command);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /schemaVersion 2.*node prebuilt\/cli\.mjs parse.*--source.*--period.*--output-dir/s);
    assert.equal(fs.readFileSync(recapPath, "utf8"), authored);
  }
});

test("a conflicting composition cannot publish 200% cache in an authored headline", (t) => {
  const out = tempDirectory(t);
  const envelope = load(usageFixture);
  const { stats } = envelope;
  const { usage } = stats;
  const conflicting = { inputTokens: 0, cacheReadTokens: 120, breakdownInconsistent: true };
  Object.assign(usage, conflicting, { cacheHitRatePct: 100 });
  for (const group of [usage.days, usage.months, usage.models, usage.agents]) {
    Object.assign(group[0], conflicting);
  }
  assert.equal(usage.totalTokens, 60);
  writeParseOutputs(out, envelope);

  const recap = generateDefaultRecapConfig(stats);
  recap.meta.generatedBy = "codex";
  const recapPath = path.join(out, "recap.json");
  fs.writeFileSync(recapPath, JSON.stringify(recap));
  const baseline = runCli(cli, out, "validate");
  assert.equal(baseline.status, 0, baseline.stderr);
  recap.slides[0].headline = "Из кэша {{totalCacheReadSharePct}}% всех токенов";
  fs.writeFileSync(recapPath, JSON.stringify(recap));

  for (const command of ["validate", "build"]) {
    const result = runCli(cli, out, command);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /slides\[0\]\.headline.*нет значения/);
    assert.doesNotMatch(result.stderr + result.stdout, /200%/);
    assert.ok(!fs.existsSync(path.join(out, "recap.html")));
  }
});

test("build keeps observed compactions numeric while Privacy Guard blocks the same author literal", mockOptions, (t) => {
  const root = tempDirectory(t);
  const out = path.join(root, "out");
  const envelope = load(mixedFixture);
  envelope.stats.codexBehavior.compactionsCount = 314;
  envelope.blocklist.projectTokens.push("314");
  const input = path.join(root, "scanner.json");
  fs.writeFileSync(input, JSON.stringify(envelope));
  const mock = createMock(path.join(root, "scanner"));
  const parsed = runCli(cli, out, "parse", ["--source", "codex,claude,opencode", "--period", "all"], {
    VIBERECAP_SCANNER_BIN: mock,
    VIBE_MOCK_ENVELOPE: input,
  });
  assert.equal(parsed.status, 0, parsed.stderr);
  for (const command of ["init-recap", "validate", "build"]) {
    const result = runCli(cli, out, command);
    assert.equal(result.status, 0, result.stderr);
  }
  const { stats } = payloadFromHtml(fs.readFileSync(path.join(out, "recap.html"), "utf8"));
  assert.equal(stats.codexBehavior.compactionsCount, 314);
  assert.ok(!Object.hasOwn(stats.codexBehavior, "compactionsCountFormatted"));
  for (const row of [stats, ...stats.dailyActivity, ...stats.monthlyActivity, ...stats.modelsBreakdown, ...stats.agentsBreakdown]) {
    for (const key of ["inputTokens", "outputTokens", "cacheCreationTokens", "cacheReadTokens"]) {
      assert.equal(typeof row[key], "number", key);
    }
  }
  const recapPath = path.join(out, "recap.json");
  const recap = load(recapPath);
  recap.slides[0].headline = "Компакций: {{compactionsCountFormatted}}";
  fs.writeFileSync(recapPath, JSON.stringify(recap));
  const fromMetric = runCli(cli, out, "build");
  assert.equal(fromMetric.status, 0, fromMetric.stderr);

  recap.slides[0].headline = "Проект 314";
  fs.writeFileSync(recapPath, JSON.stringify(recap));
  const blocked = runCli(cli, out, "build");
  assert.equal(blocked.status, 1, blocked.stderr);
  assert.match(blocked.stderr, /Privacy Lint Guard: \[slides\[0\]\.headline\]/);
  assert.doesNotMatch(blocked.stderr, /314/);
});

test("both golden envelopes run parse → init-recap → validate → build in a zero-install release", mockOptions, (t) => {
  const iso = tempDirectory(t);
  const bundled = path.join(iso, "prebuilt");
  fs.mkdirSync(bundled);
  fs.copyFileSync(cli, path.join(bundled, "cli.mjs"));
  fs.copyFileSync(path.join(repoRoot, "prebuilt", "player.js"), path.join(bundled, "player.js"));
  fs.cpSync(path.join(repoRoot, "assets"), path.join(iso, "assets"), { recursive: true });
  const mock = createMock(path.join(bundled, "bin", `viberecap-scanner-${process.platform}-${process.arch}`));
  const releaseCli = path.join(bundled, "cli.mjs");
  const cliSource = fs.readFileSync(releaseCli, "utf8");
  for (const [, name] of cliSource.matchAll(/\bfrom\s+["']([^"']+)["']/g)) assert.ok(name.startsWith("node:"), name);
  assert.equal(fs.existsSync(path.join(iso, "node_modules")), false);
  assert.ok(fs.existsSync(mock));

  for (const [name, fixture, tokens, seedHash, hasCodex] of [
    ["mixed", mixedFixture, 200, "c7d6e2436c81b623", true],
    ["usage-only", usageFixture, 60, "d6bfa3a2e249d5ee", false],
  ]) {
    const expected = load(fixture);
    const out = path.join(iso, name);
    const env = { VIBE_MOCK_ENVELOPE: fileURLToPath(fixture) };
    const flags = ["--source", expected.stats.sources.map(({ id }) => id).join(","), "--period", "all", "--timezone", "UTC"];
    for (const [command, args] of [["parse", flags], ["init-recap", ["--locale", "ru"]], ["validate", []], ["build", []]]) {
      const result = runCli(releaseCli, out, command, args, env);
      assert.equal(result.status, 0, `${name} ${command}: ${result.stderr}`);
    }
    assert.deepEqual(load(path.join(out, "stats.json")), expected.stats);
    const recap = load(path.join(out, "recap.json"));
    assert.equal(recap.theme.preset, "vibe-dark");
    assert.equal(recap.meta.generatedBy, "init-recap");
    const html = fs.readFileSync(path.join(out, "recap.html"), "utf8");
    assert.ok(html.length > 1_000_000);
    assert.ok(html.includes("data:audio/mp4;base64,"));
    assert.ok(!html.includes("secret-alpha"));
    const payload = payloadFromHtml(html);
    assert.equal(payload.stats.totalTokens, tokens);
    assert.equal(payload.stats.seedHash, seedHash);
    assert.equal(payload.stats.reportedSessionsLabel, "сессии по отчётам источников");
    assert.deepEqual(payload.stats.dailyActivity, expected.stats.usage.days);
    assert.equal(payload.stats.agentsBreakdown.length, expected.stats.usage.agents.length);
    assertBundledAudio(payload.audio, 0);

    if (hasCodex) {
      assert.equal(payload.stats.codexBehavior.status, "complete");
      assert.equal(payload.stats.codexBehavior.hourlyStarts24[22], 1);
      assert.equal(payload.stats.codexBehavior.topSkills[0].mentions, 1);
      assert.equal(payload.stats.codexBehavior.label, "по активности Codex");
    } else {
      assert.equal(payload.stats.codexBehavior, null);
      assert.doesNotMatch(JSON.stringify(payload.slides), /делегир|любимый час|по активности Codex/i);
    }
  }
});

test("calendar values, registered source labels and scanner aliases survive project collisions end to end", mockOptions, (t) => {
  const tmp = tempDirectory(t);
  const mock = createMock(path.join(tmp, "mock-scanner"));
  const tokens = ["model", "claude", "2026"];
  for (const [name, fixture] of [["mixed", mixedFixture], ["usage-only", usageFixture]]) {
    const envelope = load(fixture);
    envelope.blocklist.projectTokens.push(...tokens);
    const aliases = new Map(envelope.stats.usage.models.map(({ model }, index) => [model, `custom-model-${index + 1}`]));
    for (const entry of envelope.stats.usage.models) entry.model = aliases.get(entry.model);
    for (const group of envelope.stats.usage.quarterlyModels) {
      group.topModel = aliases.get(group.topModel);
      for (const entry of group.models) entry.model = aliases.get(entry.model);
    }
    envelope.blocklist.allowedModelNames = [...aliases.values()];
    const input = path.join(tmp, `${name}.json`);
    fs.writeFileSync(input, JSON.stringify(envelope));
    const output = path.join(tmp, name);
    const sourceIds = envelope.stats.sources.map(({ id }) => id).join(",");
    const parsed = runCli(cli, output, "parse", ["--source", sourceIds, "--period", "all"], {
      VIBERECAP_SCANNER_BIN: mock,
      VIBE_MOCK_ENVELOPE: input,
    });
    assert.equal(parsed.status, 0, parsed.stderr);
    for (const command of ["init-recap", "validate", "build"]) {
      const result = runCli(cli, output, command, command === "init-recap" ? ["--locale", "ru"] : []);
      assert.equal(result.status, 0, `${name} ${command}: ${result.stderr}`);
    }
    const htmlPath = path.join(output, "recap.html");
    const html = fs.readFileSync(htmlPath, "utf8");
    const payload = payloadFromHtml(html);
    assert.match(payload.meta.yearLabel, /2026/);
    assert.ok(payload.stats.agentsBreakdown.some(({ id, label }) => id === "claude" && label === "Claude Code"));
    assert.ok(payload.stats.modelsBreakdown.every(({ model }) => /^custom-model-\d+$/.test(model)));

    const recapPath = path.join(output, "recap.json");
    const recap = load(recapPath);
    recap.slides[0].headline = "Внутренний проект claude {{usageLabel}}";
    fs.writeFileSync(recapPath, JSON.stringify(recap));
    const leaked = runCli(cli, output, "build");
    assert.equal(leaked.status, 1, leaked.stderr);
    assert.match(leaked.stderr, /Privacy Lint Guard: \[slides\[0\]\.headline\]/);
    assert.doesNotMatch(leaked.stderr, /claude/i);
    assert.equal(fs.readFileSync(htmlPath, "utf8"), html);
  }
});

test("author year labels can interpolate a calendar year that matches a project token", () => {
  const { stats, blocklist } = load(usageFixture);
  blocklist.projectTokens.push("2026");
  const recap = generateDefaultRecapConfig(stats);
  for (const key of ["periodLabel", "yearLabel"]) {
    recap.meta.yearLabel = `Итоги {{${key}}}`;
    const result = preparePublicPayload(stats, recap, blocklist);
    assert.deepEqual(result.validationIssues, []);
    assert.deepEqual(result.privacyViolations, []);
    assert.equal(result.payload?.meta.yearLabel, "Итоги 2026");
    assert.equal(result.payload?.period.label, "2026");
  }
});

test("author year labels reject literal project tokens even when the reporting year is identical", () => {
  const { stats, blocklist } = load(usageFixture);
  blocklist.projectTokens.push("2026");
  const recap = generateDefaultRecapConfig(stats);
  for (const yearLabel of ["2026", "2026 · {{yearLabel}}", "{{yearLabel}} · 2026"]) {
    recap.meta.yearLabel = yearLabel;
    const result = preparePublicPayload(stats, recap, blocklist);
    assert.deepEqual(result.validationIssues, []);
    assert.deepEqual(result.privacyViolations.map(({ field }) => field), ["meta.yearLabel"]);
    assert.equal(result.payload, null);
  }
});

test("provenance exemptions reject forged labels, author year text and full alias collisions", (t) => {
  const tmp = tempDirectory(t);
  const envelope = load(usageFixture);
  envelope.blocklist.projectTokens.push("claude", "2026");
  const input = structuredClone(envelope);
  input.stats.sources[0].label = "Private Claude workspace";
  assert.throws(() => writeParseOutputs(path.join(tmp, "forged"), input), /scanner\.sources\[0\]\.label/);
  assert.equal(fs.existsSync(path.join(tmp, "forged")), false);

  const recap = generateDefaultRecapConfig(envelope.stats);
  recap.meta.yearLabel = "Внутренний релиз 2026";
  const year = preparePublicPayload(envelope.stats, recap, envelope.blocklist);
  assert.equal(year.payload, null);
  assert.ok(year.privacyViolations.some(({ field }) => field === "meta.yearLabel"));

  const alias = "custom-model-1";
  envelope.stats.usage.models[0].model = alias;
  envelope.stats.usage.quarterlyModels[0].topModel = alias;
  envelope.stats.usage.quarterlyModels[0].models[0].model = alias;
  envelope.blocklist.allowedModelNames = [alias];
  envelope.blocklist.projectTokens.push(alias);
  assert.throws(() => writeParseOutputs(path.join(tmp, "alias-collision"), envelope), /Privacy Lint Guard/);
});
