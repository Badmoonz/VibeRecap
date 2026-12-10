import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { repoRoot, runCli, tempDirectory } from "./mock-scanner.mjs";

const cli = path.join(repoRoot, "prebuilt", "cli.mjs");

function writeV2(out, metadata) {
  fs.mkdirSync(out);
  fs.writeFileSync(path.join(out, "stats.json"), JSON.stringify({ schemaVersion: 2, ...metadata }));
}

function parseCommand(stderr) {
  return stderr.split(/\r?\n/).find((line) => line.startsWith("node prebuilt/cli.mjs parse"));
}

test("legacy v2 diagnostics recover flags and quote the actual output directory", (t) => {
  const root = tempDirectory(t);
  const out = path.join(root, "recap editor's $draft");
  writeV2(out, {
    sources: [{ id: "codex" }, { id: "claude" }, { id: "opencode" }],
    period: { mode: "year", year: 2024 },
    timezone: "Europe/Moscow",
  });
  const recapPath = path.join(out, "recap.json");
  const original = '{"meta":{"generatedBy":"codex"},"authorNote":"Сохранить этот текст"}\n';
  fs.writeFileSync(recapPath, original);
  const escapedApostrophe = process.platform === "win32" ? "''" : "'\\''";
  const expected = "node prebuilt/cli.mjs parse --source codex,claude,opencode --period 2024 --timezone Europe/Moscow " +
    `--output-dir '${path.join(root, `recap editor${escapedApostrophe}s $draft`)}'`;

  for (const command of ["build", "validate", "init-recap"]) {
    const result = runCli(cli, out, command);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /schemaVersion 2/);
    assert.equal(parseCommand(result.stderr), expected);
    assert.match(result.stderr, /v2 не сохранял.*--sessions-dir.*--codex-home.*--extra-sessions-dir/);
    assert.equal(fs.readFileSync(recapPath, "utf8"), original);
  }
  assert.ok(!fs.existsSync(path.join(out, "recap.html")));
});

test("legacy diagnostics keep allowlisted flags and omit malformed metadata", (t) => {
  const out = path.join(tempDirectory(t), "legacy");
  writeV2(out, {
    sources: [{ id: "codex" }, { id: "codex" }, { id: "private-source-marker" }, null],
    period: { mode: "last-365d", year: "private-year-marker" },
    timezone: "/private-timezone-marker",
    sessionsDir: "/private-sessions-marker",
  });
  const result = runCli(cli, out, "validate");
  assert.equal(result.status, 1);
  assert.match(parseCommand(result.stderr), /^node prebuilt\/cli\.mjs parse --source codex --period last-365d --output-dir /);
  assert.match(result.stderr, /Проверьте параметры --source, --timezone/);
  assert.doesNotMatch(result.stderr, /private-.*-marker/);
});
