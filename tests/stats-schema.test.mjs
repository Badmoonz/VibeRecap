import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createI18n,
  deriveMetrics,
  formatCompactNumber,
  resolveTemplateString,
  validateScannerEnvelope,
  validateStatsAndBlocklist,
  validateStatsReport,
} from "../dist/lib.mjs";

function fixture(name = "mixed") {
  return JSON.parse(readFileSync(new URL(`./fixtures/${name}-envelope.json`, import.meta.url), "utf8"));
}

function checkRejected(update, field, name = "mixed") {
  const envelope = fixture(name);
  update(envelope);
  const issues = validateScannerEnvelope(envelope);
  assert.deepEqual(issues.map((issue) => issue.field), [field]);
  return issues[0].message;
}

function canonicalSeed(stats) {
  const { usage, codexBehavior } = stats;
  const byUtf8 = ([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b));
  const facts = [
    usage.activeDays,
    usage.totalTokens,
    usage.reportedSessions,
    usage.models.map(({ model, tokens }) => [model, tokens]).sort(byUtf8),
    usage.agents.map(({ id, tokens, reportedSessions }) => [id, tokens, reportedSessions]).sort(byUtf8),
    codexBehavior?.hourlyStarts24 ?? null,
    codexBehavior?.firstMoveClass ?? null,
    codexBehavior?.signaturePairFrom && codexBehavior.signaturePairTo
      ? [codexBehavior.signaturePairFrom, codexBehavior.signaturePairTo]
      : null,
  ];
  return createHash("sha256").update(JSON.stringify(facts)).digest("hex").slice(0, 16);
}

test("both scanner golden envelopes validate and match the canonical seed", () => {
  for (const [name, hash] of [["mixed", "c7d6e2436c81b623"], ["usage-only", "d6bfa3a2e249d5ee"]]) {
    const envelope = fixture(name);
    assert.deepEqual(validateScannerEnvelope(envelope), []);
    assert.deepEqual(validateStatsAndBlocklist(envelope.stats, envelope.blocklist), []);
    assert.equal(envelope.stats.seedHash, hash);
    assert.equal(canonicalSeed(envelope.stats), hash);
  }
});

test("scanner and file readers reject obsolete versions and mismatched generations", () => {
  for (const version of [1, 2]) {
    const [issue] = validateStatsReport({ schemaVersion: version });
    assert.equal(issue.field, "stats");
    assert.ok(issue.message.includes(`schemaVersion ${version}`));
    assert.match(issue.message, /node prebuilt\/cli\.mjs parse.*--source.*--period.*--output-dir/);
    assert.match(issue.message, /Авторский recap\.json сохраняется/);
    assert.equal(checkRejected((e) => { e.stats.schemaVersion = version; }, "envelope.stats"), issue.message);
    assert.deepEqual(validateStatsAndBlocklist({ schemaVersion: version }, null), [issue]);
  }
  checkRejected((e) => { e.protocolVersion = 2; }, "envelope.protocolVersion");
  checkRejected((e) => { e.blocklist.generationId = "0".repeat(24); }, "envelope.blocklist.generationId");

  const { stats, blocklist } = fixture();
  assert.deepEqual(validateStatsAndBlocklist(stats, { ...blocklist, generationId: "0".repeat(24) }), [{
    field: "blocklist.generationId",
    message: "generationId в stats.json и .lint-blocklist.json различаются. Повторите parse.",
  }]);
});

test("wire validation closes nested objects, enums, lists and nullable fields", () => {
  const canary = "/home/example/private-project";
  const unknownMessage = checkRejected((e) => { e.stats.period[canary] = 7; }, "envelope.stats.period");
  assert.ok(!unknownMessage.includes(canary));
  checkRejected((e) => { e.stats.usage.models[0].sharePct = 50; }, "envelope.stats.usage.models[0]");
  checkRejected((e) => { e.stats.usage.quarterlyModels[0].models[0].inputTokens = 20; }, "envelope.stats.usage.quarterlyModels[0].models[0]");
  checkRejected((e) => { e.stats.usage.quarterlyModels[0].label = "локальный"; }, "envelope.stats.usage.quarterlyModels[0]");
  checkRejected((e) => { e.stats.usage.days[0].date = "2025-02-29"; }, "envelope.stats.usage.days[0].date");
  checkRejected((e) => { e.stats.timezone = "+03:00"; }, "envelope.stats.timezone");
  checkRejected((e) => { e.stats.sources[0].id = "custom"; }, "envelope.stats.sources[0].id");
  checkRejected((e) => { e.stats.sources[0].status = "lost"; }, "envelope.stats.sources[0].status");
  checkRejected((e) => { e.stats.codexBehavior.hourlyStarts24.pop(); }, "envelope.stats.codexBehavior.hourlyStarts24");
  checkRejected((e) => { e.stats.codexBehavior.toolClassCounts[1].toolClass = "mcp"; }, "envelope.stats.codexBehavior.toolClassCounts[1].toolClass");
  checkRejected((e) => { e.stats.codexBehavior.signaturePairFrom = null; }, "envelope.stats.codexBehavior");
  checkRejected((e) => { e.stats.codexBehavior.compactionsCount = null; }, "envelope.stats.codexBehavior.compactionsCount");
  checkRejected((e) => { e.stats.codexBehavior = null; }, "envelope.stats.codexBehavior");
  checkRejected((e) => { e.stats.codexBehavior = fixture().stats.codexBehavior; }, "envelope.stats.codexBehavior", "usage-only");
  checkRejected((e) => { delete e.blocklist.allowedModelNames; }, "envelope.blocklist.allowedModelNames");
  checkRejected((e) => { e.blocklist.allowedSkillNames.push(2); }, "envelope.blocklist.allowedSkillNames[1]");
});

test("every declared integer uses the nonnegative safe range", () => {
  const value = fixture();
  value.stats.diagnostics.readErrorsCount = Number.MAX_SAFE_INTEGER;
  assert.deepEqual(validateScannerEnvelope(value), []);
  for (const invalid of [-1, 0.25, Number.MAX_SAFE_INTEGER + 1, Infinity, NaN, "1"]) {
    checkRejected((e) => { e.stats.diagnostics.readErrorsCount = invalid; }, "envelope.stats.diagnostics.readErrorsCount");
  }
  checkRejected((e) => { e.stats.usage.agents[0].reportedSessions = Number.MAX_SAFE_INTEGER + 1; },
    "envelope.stats.usage.agents[0].reportedSessions");
  checkRejected((e) => { e.stats.usage.days[0].outputTokens = Number.MAX_SAFE_INTEGER + 1; },
    "envelope.stats.usage.days[0].outputTokens");
  checkRejected((e) => { e.stats.codexBehavior.hourlyStarts24[23] = -1; }, "envelope.stats.codexBehavior.hourlyStarts24[23]");
});

test("cache, streak, and observed-period rules validate the supplied facts", () => {
  checkRejected((e) => { e.stats.usage.cacheHitRatePct = 101; }, "envelope.stats.usage.cacheHitRatePct");
  checkRejected((e) => { e.stats.usage.cacheHitRatePct = 41; }, "envelope.stats.usage.cacheHitRatePct");
  checkRejected((e) => { e.stats.usage.longestStreakStart = null; }, "envelope.stats.usage.longestStreakDays");
  checkRejected((e) => { e.stats.period.spanDays = 1; }, "envelope.stats.period.spanDays");
  checkRejected((e) => { e.stats.period.shortHistory = false; }, "envelope.stats.period.shortHistory");
  checkRejected((e) => { e.stats.usage.totalTokens = 205; }, "envelope.stats.usage.totalTokens");
  checkRejected((e) => { e.stats.usage.unattributedModelTokens = 4; }, "envelope.stats.usage.unattributedModelTokens");

  const envelope = fixture();
  const { usage } = envelope.stats;
  Object.assign(usage, {
    inputTokens: 17, cacheReadTokens: 23, outputTokens: 160, cacheHitRatePct: 58,
  });
  for (const row of [usage.days[0], usage.months[0], usage.agents[0], usage.models[0]]) {
    Object.assign(row, { inputTokens: 17, cacheReadTokens: 23, outputTokens: 60 });
  }
  for (const row of [usage.days[1], usage.months[1]]) {
    Object.assign(row, { inputTokens: 0, outputTokens: 100 });
  }
  for (const row of [usage.agents[1], usage.agents[2], usage.models[1], usage.models[2]]) {
    Object.assign(row, { inputTokens: 0, outputTokens: row.tokens });
  }
  assert.deepEqual(validateScannerEnvelope(envelope), []);
});

test("the scanner envelope rejects repeated calendar and agent identifiers", () => {
  checkRejected(({ stats }) => {
    stats.usage.days[1].date = stats.usage.days[0].date;
  }, "envelope.stats.usage.days[1].date");
  checkRejected(({ stats }) => {
    stats.usage.months[1].month = stats.usage.months[0].month;
  }, "envelope.stats.usage.months[1].month");
  checkRejected(({ stats }) => {
    stats.usage.quarterlyModels[1].quarter = stats.usage.quarterlyModels[0].quarter;
  }, "envelope.stats.usage.quarterlyModels[1].quarter");
  checkRejected(({ stats }) => {
    stats.usage.agents[1].id = stats.usage.agents[0].id;
  }, "envelope.stats.usage.agents");
  checkRejected(({ stats }) => {
    stats.sources[1].id = stats.sources[0].id;
  }, "envelope.stats.sources");
});

test("monthly and quarterly totals must match the calendar in every bucket", () => {
  checkRejected(({ stats }) => {
    stats.usage.months[0].tokens++;
    stats.usage.months[1].tokens--;
  }, "envelope.stats.usage.months[0].tokens");
  checkRejected(({ stats }) => {
    stats.usage.months[0].activeDays++;
    stats.usage.months[1].activeDays--;
  }, "envelope.stats.usage.months[0].activeDays");
  checkRejected(({ stats }) => { stats.usage.months.pop(); }, "envelope.stats.usage.months");
  checkRejected(({ stats }) => { stats.usage.months[1].month = "2026-02"; }, "envelope.stats.usage.months[1].month");
  checkRejected(({ stats }) => {
    stats.usage.quarterlyModels[0].totalTokens++;
    stats.usage.quarterlyModels[1].totalTokens--;
  }, "envelope.stats.usage.quarterlyModels[0].totalTokens");
  checkRejected(({ stats }) => { stats.usage.quarterlyModels.pop(); }, "envelope.stats.usage.quarterlyModels");
  checkRejected(({ stats }) => {
    stats.usage.quarterlyModels[1].quarter = "2026-Q2";
  }, "envelope.stats.usage.quarterlyModels[1].quarter");
});

test("agent volumes and reported sessions must reconcile with the usage totals", () => {
  assert.match(checkRejected(({ stats }) => {
    stats.usage.agents[0].tokens = 400;
  }, "envelope.stats.usage.agents"), /сумма токенов/);
  assert.match(checkRejected(({ stats }) => {
    stats.usage.agents[0].reportedSessions++;
  }, "envelope.stats.usage.agents"), /сумма сессий/);
});

test("every v3 token category reconciles across each aggregation path", () => {
  for (const key of ["inputTokens", "outputTokens", "cacheCreationTokens", "cacheReadTokens"]) {
    const delta = key === "inputTokens" || key === "cacheReadTokens" ? -1 : 1;
    checkRejected(({ stats: { usage } }) => {
      usage.months[0][key] += delta;
    }, `envelope.stats.usage.months[0].${key}`);
    checkRejected(({ stats: { usage } }) => {
      usage[key] += delta;
    }, `envelope.stats.usage.${key}`);
    checkRejected(({ stats: { usage } }) => {
      usage.agents[0][key] += delta;
      usage.agents[0].breakdownInconsistent = delta > 0;
    }, `envelope.stats.usage.${key}`);
  }

  // Equal totals can hide a transfer from one category to another.
  checkRejected(({ stats: { usage } }) => {
    usage.agents[0].inputTokens--;
    usage.agents[0].outputTokens++;
  }, "envelope.stats.usage.inputTokens");
});

test("a compensated day-level mismatch propagates to the month and period", () => {
  const envelope = fixture();
  const { stats } = envelope;
  const { usage } = stats;
  const december = usage.days[0];
  usage.days.unshift({
    ...december,
    date: "2025-12-30",
    tokens: 50,
    cacheReadTokens: 40,
    breakdownInconsistent: true,
  });
  Object.assign(december, { tokens: 50, inputTokens: 0, cacheReadTokens: 40 });
  Object.assign(usage.months[0], { activeDays: 2, breakdownInconsistent: true });
  Object.assign(usage, { activeDays: 3, breakdownInconsistent: true });
  Object.assign(stats.period, { startDate: "2025-12-30", spanDays: 3 });
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  const displayed = deriveMetrics(stats);
  assert.equal(displayed.metrics.totalCacheReadSharePct, null);
  assert.equal(displayed.metrics.topModelSharePct, null);
  assert.equal(displayed.metrics.secondHalfSharePct, null);
  assert.ok(displayed.agentsBreakdown.every(({ sharePct }) => sharePct === null));
  assert.equal(displayed.metrics.cacheHitRatePct, 40);
  assert.equal(displayed.quarterlyModels[0].topModelSharePct, 100);

  usage.days[0].breakdownInconsistent = false;
  assert.equal(validateScannerEnvelope(envelope)[0].field, "envelope.stats.usage.days[0].breakdownInconsistent");
  usage.days[0].breakdownInconsistent = true;
  usage.months[0].breakdownInconsistent = false;
  assert.equal(validateScannerEnvelope(envelope)[0].field, "envelope.stats.usage.months[0].breakdownInconsistent");
  usage.months[0].breakdownInconsistent = true;
  usage.breakdownInconsistent = false;
  assert.equal(validateScannerEnvelope(envelope)[0].field, "envelope.stats.usage.breakdownInconsistent");
});

test("model and agent breakdown flags are validated even when period totals agree", () => {
  checkRejected(({ stats: { usage } }) => {
    usage.models[0].outputTokens = 1;
  }, "envelope.stats.usage.models[0].breakdownInconsistent");
  checkRejected(({ stats: { usage } }) => {
    usage.models[0].breakdownInconsistent = true;
  }, "envelope.stats.usage.breakdownInconsistent");
  checkRejected(({ stats: { usage } }) => {
    usage.agents[0].breakdownInconsistent = true;
  }, "envelope.stats.usage.breakdownInconsistent");
});

test("days with zero recorded total carry categories into months without adding active days", () => {
  const envelope = fixture();
  const { stats } = envelope;
  const { usage } = stats;
  const zeroDay = {
    date: "2026-02-01",
    tokens: 0,
    inputTokens: 0,
    outputTokens: 2,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    breakdownInconsistent: true,
  };
  usage.days.push(zeroDay);
  const { date, ...breakdown } = zeroDay;
  usage.months.push({ month: date.slice(0, 7), activeDays: 0, ...breakdown });
  Object.assign(usage.agents[0], { outputTokens: 2, breakdownInconsistent: true });
  Object.assign(usage, { outputTokens: 2, breakdownInconsistent: true });
  stats.period.endDate = date;
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  usage.months[2].activeDays = 1;
  assert.equal(validateScannerEnvelope(envelope)[0].field, "envelope.stats.usage.months[2].activeDays");
});

function replaceSingleSourceBreakdown(envelope, total, breakdown, cacheHitRatePct) {
  const { usage } = envelope.stats;
  Object.assign(usage, { totalTokens: total, cacheHitRatePct, ...breakdown });
  for (const group of [usage.days, usage.months, usage.agents, usage.models]) {
    Object.assign(group[0], { tokens: total, ...breakdown });
  }
  usage.quarterlyModels[0].totalTokens = total;
  usage.quarterlyModels[0].models[0].tokens = total;
}

test("all-time bounds can span multiple category-only days in an empty measured period", () => {
  const envelope = fixture("usage-only");
  replaceSingleSourceBreakdown(envelope, 0, {
    inputTokens: 0,
    outputTokens: 2,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    breakdownInconsistent: true,
  }, null);
  const { period, usage } = envelope.stats;
  Object.assign(period, { endDate: "2026-01-02", spanDays: 0, empty: true, shortHistory: false });
  Object.assign(usage, { activeDays: 0, longestStreakDays: 0, longestStreakStart: null, longestStreakEnd: null });
  usage.months[0].activeDays = 0;
  usage.days[0].outputTokens = 1;
  usage.days.push({ ...usage.days[0], date: "2026-01-02" });
  assert.deepEqual(validateScannerEnvelope(envelope), []);
});

test("v3 compares sums of safe category counts without losing an overflowed category sum", () => {
  const envelope = fixture("usage-only");
  const total = Number.MAX_SAFE_INTEGER;
  replaceSingleSourceBreakdown(envelope, total, {
    inputTokens: total - 1,
    outputTokens: 1,
    cacheCreationTokens: 0,
    cacheReadTokens: 1,
    breakdownInconsistent: true,
  }, 0);
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  envelope.stats.usage.days[0].breakdownInconsistent = false;
  assert.equal(validateScannerEnvelope(envelope)[0].field, "envelope.stats.usage.days[0].breakdownInconsistent");
});

test("token metrics keep distinct cache denominators, small output shares and reasoning coverage", () => {
  const envelope = fixture("usage-only");
  const breakdown = {
    inputTokens: 3_000_000_000,
    outputTokens: 254_000_000,
    cacheCreationTokens: 246_000_000,
    cacheReadTokens: 108_000_000_000,
    breakdownInconsistent: false,
  };
  const total = 111_500_000_000;
  replaceSingleSourceBreakdown(envelope, total, breakdown, 97);
  const { stats } = envelope;
  const { metrics } = deriveMetrics(stats);
  assert.equal(metrics.inputTokensFormatted, formatCompactNumber(breakdown.inputTokens));
  assert.equal(metrics.outputTokensFormatted, formatCompactNumber(breakdown.outputTokens));
  assert.equal(metrics.cacheCreationTokensFormatted, formatCompactNumber(breakdown.cacheCreationTokens));
  assert.equal(metrics.cacheReadTokensFormatted, formatCompactNumber(breakdown.cacheReadTokens));
  assert.equal(metrics.freshTokensFormatted, formatCompactNumber(breakdown.inputTokens + breakdown.outputTokens));
  assert.equal(metrics.cacheHitRatePct, 97);
  assert.equal(metrics.totalCacheReadSharePct, breakdown.cacheReadTokens / total * 100);
  assert.notEqual(metrics.totalCacheReadSharePct, metrics.cacheHitRatePct);

  for (const [reasoning, expectedShare] of [[null, null], [0, 0], [1, 1 / breakdown.outputTokens * 100],
    [breakdown.outputTokens + 1, null]]) {
    stats.usage.reasoningOutputTokens = reasoning;
    assert.deepEqual(validateScannerEnvelope(envelope), []);
    const { reasoningOutputTokensFormatted, reasoningShareOfOutputPct } = deriveMetrics(stats).metrics;
    assert.equal(reasoningOutputTokensFormatted, reasoning === null ? null : formatCompactNumber(reasoning));
    assert.equal(reasoningShareOfOutputPct, expectedShare);
  }
  const zeroOutput = fixture("usage-only").stats;
  zeroOutput.usage.reasoningOutputTokens = 0;
  const { reasoningOutputTokensFormatted, reasoningShareOfOutputPct } = deriveMetrics(zeroOutput).metrics;
  assert.equal(reasoningOutputTokensFormatted, "0");
  assert.equal(reasoningShareOfOutputPct, null);
});

test("model, agent, and quarter shares use their corresponding raw total", () => {
  const envelope = fixture();
  const { stats } = envelope;
  const metrics = deriveMetrics(stats);
  assert.deepEqual(metrics.modelsBreakdown.map((m) => m.sharePct), [50, 30, 20]);
  assert.deepEqual(metrics.agentsBreakdown.map((m) => m.sharePct), [50, 30, 20]);
  assert.deepEqual(metrics.quarterlyModels.map((q) => q.topModelSharePct), [100, 60]);

  stats.usage.models[0].tokens = 89;
  stats.usage.models[0].inputTokens = 9;
  stats.usage.quarterlyModels[0].models[0].tokens = 89;
  stats.usage.modelAttributionStatus = "partial";
  stats.usage.unattributedModelTokens = 11;
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  const partial = deriveMetrics(stats);
  assert.equal(partial.metrics.topModelSharePct, 45);
  assert.equal(partial.quarterlyModels[0].topModelSharePct, 89);
  assert.equal(partial.agentsBreakdown[0].sharePct, 50);

  stats.usage.quarterlyModels[0].models[0].tokens = 101;
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  assert.equal(deriveMetrics(stats).quarterlyModels[0].topModelSharePct, null);

  stats.usage.models[0].tokens = 101;
  stats.usage.modelAttributionStatus = "inconsistent";
  stats.usage.unattributedModelTokens = 0;
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  const inconsistent = deriveMetrics(stats);
  assert.equal(inconsistent.metrics.topModelTokens, 101);
  assert.equal(inconsistent.metrics.topModelSharePct, null);
  assert.ok(inconsistent.modelsBreakdown.every((m) => m.sharePct === null));
  assert.ok(inconsistent.agentsBreakdown.every((m) => m.sharePct === null));
  assert.ok(inconsistent.quarterlyModels.every((q) => q.topModelSharePct === null));
});

test("token-derived growth and localized period keep their observation scope", () => {
  const { stats } = fixture();
  const metrics = deriveMetrics(stats);
  assert.equal(metrics.periodLabel, "2025–2026");
  assert.equal(metrics.behaviorLabel, "по активности Codex");
  assert.equal(metrics.reportedSessionsLabel, "сессии по отчётам источников");
  assert.match(metrics.usageLabel, /нескольких агентов/);
  assert.equal(metrics.intensityProgress.earlyAvgTokensPerActiveDay, 100);
  assert.equal(metrics.intensityProgress.recentAvgTokensPerActiveDay, 100);
  assert.equal(metrics.intensityProgress.growthMultiplier, 1);
  assert.equal(metrics.intensityProgress.secondHalfSharePct, 50);
  assert.equal(metrics.intensityProgress.peakMonthLabel, "январь 2026");
  assert.match(metrics.metrics.peakWindowLabel, /\d{2}:00–\d{2}:00/);
  assert.equal(metrics.metrics.topSkillMentions, 1);

  const usageOnly = deriveMetrics(fixture("usage-only").stats);
  assert.equal(usageOnly.periodLabel, "2026");
  assert.equal(usageOnly.usageLabel, "Данные Claude Code");
  assert.equal(usageOnly.behaviorLabel, null);
  assert.equal(usageOnly.metrics.peakWindowLabel, null);
  assert.equal(usageOnly.metrics.totalToolCalls, null);
  assert.equal(usageOnly.intensityProgress, null);
});

test("localized metrics preserve wire facts and the source calendar", () => {
  const { stats } = fixture();
  stats.codexBehavior.engineeringTopics = [{ topic: "тестирование", sessions: 1 }];
  const before = structuredClone(stats);
  const en = deriveMetrics(stats, createI18n("en-US"));
  const ru = deriveMetrics(stats, createI18n("ru-RU"));
  const ja = deriveMetrics(stats, createI18n("ja-JP"));
  assert.deepEqual(stats, before);
  assert.equal(stats.seedHash, canonicalSeed(stats));
  assert.deepEqual(en.modelsBreakdown, ru.modelsBreakdown);
  assert.deepEqual(en.agentsBreakdown, ru.agentsBreakdown);
  assert.equal(en.metrics.topToolClass, "terminal");
  assert.equal(ru.metrics.topToolClass, "терминал");
  assert.equal(en.metrics.firstMoveClass, "search");
  assert.equal(en.metrics.topEngineeringTopic, "testing");
  assert.equal(en.metrics.reportedSessionsLabel, "sessions reported by sources");
  assert.equal(en.metrics.peakDayLabel, "December 31, 2025");
  assert.equal(ja.monthlyActivity[0].label, "2025年12月");
  assert.equal(ja.intensityProgress.peakMonthLabel, "2026年1月");
  assert.equal(ja.quarterlyModels[0].label, "Q4 2025");
});

test("only built-in localized values grant template provenance", () => {
  const { stats } = fixture();
  const builtin = deriveMetrics(stats, createI18n("en"));
  assert.ok(builtin.trustedMetricKeys.has("topToolClass"));
  assert.ok(builtin.trustedMetricKeys.has("topToolClassesSummary"));
  assert.ok(builtin.trustedMetricKeys.has("firstMoveClass"));
  assert.ok(builtin.trustedMetricKeys.has("peakWindowLabel"));
  const own = deriveMetrics(stats, createI18n("en", {
    "tool.terminal": "private-token",
    "facts.peakWindow.range": "private-token {start} to {end}",
  }));
  assert.equal(own.metrics.topToolClass, "private-token");
  assert.match(own.metrics.peakWindowLabel, /^private-token /);
  assert.ok(!own.trustedMetricKeys.has("topToolClass"));
  assert.ok(!own.trustedMetricKeys.has("topToolClassesSummary"));
  assert.ok(!own.trustedMetricKeys.has("peakWindowLabel"));
  assert.ok(own.trustedMetricKeys.has("firstMoveClass"));

  const ranges = [];
  const template = resolveTemplateString("{{x}} then {{y}}", { x: 1234.5, y: 2 }, "slide", [],
    (key, start, end) => ranges.push([key, start, end]), createI18n("de-DE"));
  assert.equal(template, "1.234,5 then 2");
  assert.deepEqual(ranges.map(([key, start, end]) => [key, template.slice(start, end)]), [
    ["x", "1.234,5"], ["y", "2"],
  ]);
});

test("top session focus ranks three observed topics while keeping legacy single-topic metrics", () => {
  const { stats } = fixture();
  stats.codexBehavior.engineeringTopics = [
    { topic: "тестирование", sessions: 1 },
    { topic: "планирование и спеки", sessions: 4 },
    { topic: "архитектура и контракты", sessions: 2 },
    { topic: "рефакторинг и ревью", sessions: 3 },
  ];
  const en = deriveMetrics(stats, createI18n("en"));
  const ru = deriveMetrics(stats, createI18n("ru"));
  assert.equal(en.metrics.topEngineeringTopicsSummary,
    "planning and specs · refactoring and review · architecture and contracts");
  assert.equal(ru.metrics.topEngineeringTopicsSummary,
    "планирование и спеки · рефакторинг и ревью · архитектура и контракты");
  assert.equal(en.metrics.topEngineeringTopic, "testing");
  assert.equal(en.metrics.topEngineeringTopicSessions, 1);
  assert.ok(en.trustedMetricKeys.has("topEngineeringTopicsSummary"));
  const custom = deriveMetrics(stats, createI18n("en", { "topic.refactoring": "Custom editing topic" }));
  const summary = custom.metrics.topEngineeringTopicsSummary;
  assert.deepEqual(custom.metricRanges.topEngineeringTopicsSummary.map(({ start, end }) => summary.slice(start, end)), [
    "planning and specs", " · ", " · ", "architecture and contracts",
  ]);
  stats.codexBehavior.engineeringTopics = [{ topic: "тестирование", sessions: 1 }];
  const single = deriveMetrics(stats, createI18n("en")).metrics;
  assert.equal(single.topEngineeringTopicsSummary, null);
  assert.equal(single.topEngineeringTopic, "testing");
  assert.equal(single.topEngineeringTopicSessions, 1);
  assert.equal(deriveMetrics(fixture("usage-only").stats).metrics.topEngineeringTopicsSummary, null);
});

test("arsenal metrics use measured Codex counts, accept agents and preserve signature metrics", () => {
  const envelope = fixture();
  const { stats } = envelope;
  const { codexBehavior: behavior } = stats;
  behavior.toolClassCounts[1].toolClass = "агенты";
  behavior.compactionsCount = 12_345;
  assert.deepEqual(validateScannerEnvelope(envelope), []);

  const { metrics } = deriveMetrics(stats);
  assert.equal(metrics.totalToolCallsFormatted, formatCompactNumber(5));
  assert.equal(metrics.delegationRatio, 2.5);
  assert.equal(metrics.compactionsCountFormatted, (12_345).toLocaleString("ru-RU"));
  assert.equal(metrics.topToolClass, "терминал");
  assert.equal(metrics.topToolClassSharePct, 40);
  assert.equal(metrics.topToolClassesSummary, "терминал · агенты · поиск");
  assert.equal(metrics.signaturePairLabel, "поиск → правка");
  assert.equal(metrics.signatureSessions, 1);

  behavior.compactionsCount = 100_000;
  behavior.humanPromptsCount = 0;
  assert.equal(deriveMetrics(stats).metrics.compactionsCountFormatted, formatCompactNumber(100_000));
  assert.equal(deriveMetrics(stats).metrics.delegationRatio, null);

  behavior.totalToolCalls = 0;
  behavior.toolClassCounts = [];
  assert.equal(deriveMetrics(stats).metrics.topToolClassSharePct, null);
  assert.equal(deriveMetrics(stats).metrics.topToolClassesSummary, null);
});

test("the summary labels contributors when another requested source is absent", () => {
  const envelope = fixture("usage-only");
  envelope.stats.sources.unshift({ id: "opencode", label: "OpenCode", status: "absent", skippedItems: 0 });
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  assert.equal(deriveMetrics(envelope.stats).usageLabel, "Данные Claude Code");
});

test("growth divides each window's tokens by its own active days", () => {
  const { stats } = fixture();
  stats.period.startDate = "2025-12-30";
  stats.period.spanDays = 3;
  stats.usage.activeDays = 3;
  Object.assign(stats.usage.days[0], { tokens: 50, inputTokens: 10, cacheReadTokens: 40 });
  stats.usage.days.unshift({ ...stats.usage.days[0], date: "2025-12-30" });
  stats.usage.months[0].activeDays = 2;
  assert.deepEqual(validateStatsReport(stats), []);
  const { intensityProgress } = deriveMetrics(stats);
  assert.equal(intensityProgress.earlyAvgTokensPerActiveDay, 50);
  assert.equal(intensityProgress.recentAvgTokensPerActiveDay, 100);
  assert.equal(intensityProgress.growthMultiplier, 2);
  assert.equal(intensityProgress.secondHalfSharePct, 50);
});

test("disabled enrichment has no measured behavior and zero denominators hide shares", () => {
  const envelope = fixture();
  const { stats } = envelope;
  stats.codexBehavior = {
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
  assert.deepEqual(validateScannerEnvelope(envelope), []);
  for (const report of [stats, fixture("usage-only").stats]) {
    const { metrics } = deriveMetrics(report);
    for (const key of [
      "totalMcpCalls", "totalToolCallsFormatted", "delegationRatio", "compactionsCountFormatted",
      "topToolClass", "topToolClassSharePct", "topToolClassesSummary",
    ]) {
      assert.equal(metrics[key], null, key);
    }
  }
  stats.codexBehavior.totalToolCalls = 0;
  assert.equal(validateScannerEnvelope(envelope)[0].field, "envelope.stats.codexBehavior.totalToolCalls");

  const empty = fixture("usage-only");
  empty.stats.period = { ...empty.stats.period, spanDays: 0, shortHistory: false, empty: true };
  const usage = empty.stats.usage;
  Object.assign(usage, {
    totalTokens: 0,
    inputTokens: 0,
    cacheHitRatePct: null,
    activeDays: 0,
    longestStreakDays: 0,
    longestStreakStart: null,
    longestStreakEnd: null,
    days: [],
    months: [],
  });
  usage.agents[0].tokens = 0;
  usage.agents[0].inputTokens = 0;
  usage.models[0].tokens = 0;
  usage.models[0].inputTokens = 0;
  usage.quarterlyModels[0].totalTokens = 0;
  usage.quarterlyModels[0].models[0].tokens = 0;
  assert.deepEqual(validateScannerEnvelope(empty), []);
  assert.equal(deriveMetrics(empty.stats).metrics.topModelSharePct, null);
  assert.equal(deriveMetrics(empty.stats).agentsBreakdown[0].sharePct, null);
  assert.equal(deriveMetrics(empty.stats).quarterlyModels[0].topModelSharePct, null);
});
