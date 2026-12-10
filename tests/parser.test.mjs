import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { parseScannerArgs, resolveScannerBin, writeParseOutputs } from "../dist/lib.mjs";
import { createMock, mixedFixture, mockOptions, repoRoot, runCli, tempDirectory, usageFixture } from "./mock-scanner.mjs";

const cli = path.join(repoRoot, "prebuilt", "cli.mjs");
const blocklistFile = ".lint-blocklist.json";
const readFixture = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

test("parse resolves roots and sources before forwarding the scanner argv", mockOptions, (t) => {
  const tmp = tempDirectory(t);
  const mock = createMock(path.join(tmp, "mock-scanner"));
  const invocation = path.join(tmp, "invocation.json");
  const home = fs.realpathSync(fs.mkdirSync(path.join(tmp, "codex home"), { recursive: true }));
  const extra = fs.realpathSync(fs.mkdirSync(path.join(tmp, "extra"), { recursive: true }));
  const inheritedHome = path.join(tmp, "inherited-home");
  const symlink = path.join(tmp, "alias");
  fs.symlinkSync(home, symlink);

  const result = runCli(cli, path.join(tmp, "out"), "parse", [
    "--source=codex,claude", "--source", "opencode,claude",
    "--period", "all", "--timezone", "UTC", "--now", "2026-01-02T12:00:00Z",
    "--codex-home", symlink, "--codex-home", home,
    "--extra-sessions-dir", extra, "--no-enrich",
  ], {
    VIBERECAP_SCANNER_BIN: mock,
    VIBE_MOCK_ARGV: invocation,
    VIBE_MOCK_ENVELOPE: fileURLToPath(mixedFixture),
    CODEX_HOME: inheritedHome,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFixture(invocation), {
    args: [
      "--source", "codex,claude,opencode", "--period", "all",
      "--timezone", "UTC", "--now", "2026-01-02T12:00:00Z",
      "--codex-home", home, "--extra-sessions-dir", extra, "--no-enrich",
    ],
    codexHome: inheritedHome,
  });
  const expected = readFixture(mixedFixture);
  assert.deepEqual(readFixture(path.join(tmp, "out", "stats.json")), expected.stats);
  assert.deepEqual(readFixture(path.join(tmp, "out", blocklistFile)), expected.blocklist);
  assert.deepEqual(fs.readdirSync(path.join(tmp, "out")).sort(), [blocklistFile, "stats.json"]);
});

test("CLI rejects invalid flags and roots before launching the child or touching output", (t) => {
  const tmp = tempDirectory(t);
  const invocation = path.join(tmp, "invocation.json");
  const output = path.join(tmp, "untouched");
  const home = path.join(tmp, "home");
  const direct = path.join(home, "sessions");
  const archive = path.join(home, "archived_sessions");
  const nested = path.join(direct, "nested");
  const comma = path.join(tmp, "bad,root");
  const file = path.join(tmp, "file");
  for (const dir of [archive, nested, comma]) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, "");
  const badFlags = [
    [["--exclude-cwd", tmp], /--exclude-cwd удалён/],
    [[`--exclude-cwd=${tmp}`], /--exclude-cwd удалён/],
    [["--source", "unknown"], /--source/],
    [["--source", "all,claude"], /--source/],
    [["--source", "codex,"], /--source/],
    [["--source"], /требуется значение/],
    [["--period", "20"], /--period/],
    [["--period", "2025", "--period", "2026"], /один раз/],
    [["--timezone", "Mars/Olympus"], /IANA/],
    [["--timezone", "+02:00"], /IANA/],
    [["--now", "2026-02-30T12:00:00Z"], /RFC3339/],
    [["--no-enrich=false"], /не принимает значение/],
    [["--unknown"], /Неизвестный флаг/],
    [["leftover"], /Позиционные/],
    [["--sessions-dir", comma], /запятую/],
    [["--sessions-dir", file], /доступный каталог/],
    [["--sessions-dir", path.join(tmp, "missing")], /доступный каталог/],
    [["--codex-home", path.join(tmp, "missing")], /доступный каталог/],
    [["--extra-sessions-dir", path.join(tmp, "missing")], /доступный каталог/],
    [["--sessions-dir", ` ${direct}`], /начинаться или заканчиваться пробелом/],
    [["--source", "claude", "--extra-sessions-dir", direct], /требуют --source/],
    [["--codex-home", home, "--sessions-dir", direct], /несовместимы/],
    [["--sessions-dir", home], /используйте --codex-home/],
    [["--extra-sessions-dir", home], /используйте --codex-home/],
    [["--sessions-dir", direct, "--extra-sessions-dir", nested], /пересекаются/],
    [["--sessions-dir", direct, "--sessions-dir", archive], /пересекаются/],
    [["--extra-sessions-dir", direct], /пересекаются/],
  ];
  for (const [args, message] of badFlags) {
    const result = runCli(cli, output, "parse", args, {
      VIBERECAP_SCANNER_BIN: path.join(tmp, "must-not-run"),
      VIBE_MOCK_ARGV: invocation,
      CODEX_HOME: home,
    });
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, message);
    assert.equal(fs.existsSync(invocation), false);
    assert.equal(fs.existsSync(output), false);
  }
  assert.deepEqual(
    parseScannerArgs(["--source", "all", "--sessions-dir", direct, "--extra-sessions-dir", direct]).scannerArgs,
    ["--source", "all", "--period", "auto", "--sessions-dir", fs.realpathSync(direct)],
  );
});

test("an extra log root already selected as a direct Codex home is forwarded only once", mockOptions, (t) => {
  const tmp = tempDirectory(t);
  const home = fs.realpathSync(fs.mkdirSync(path.join(tmp, "rollouts"), { recursive: true }));
  const alias = path.join(tmp, "alias");
  fs.symlinkSync(home, alias);
  assert.deepEqual(
    parseScannerArgs(["--codex-home", home, "--extra-sessions-dir", alias]).scannerArgs,
    ["--source", "codex", "--period", "auto", "--codex-home", home],
  );
  assert.deepEqual(
    parseScannerArgs(["--extra-sessions-dir", alias], { CODEX_HOME: home }).scannerArgs,
    ["--source", "codex", "--period", "auto"],
  );
});

test("scanner resolution prefers strict override, packaged, release, then debug", mockOptions, (t) => {
  const tmp = tempDirectory(t);
  const packaged = path.join(tmp, "prebuilt", "bin", `viberecap-scanner-${process.platform}-${process.arch}`);
  const release = path.join(tmp, "scanner", "target", "release", "viberecap-scanner");
  const debug = path.join(tmp, "scanner", "target", "debug", "viberecap-scanner");
  const override = createMock(path.join(tmp, "custom", "scanner"));
  assert.throws(() => resolveScannerBin(tmp, {}), /Не найден viberecap-scanner/);

  createMock(debug);
  assert.equal(resolveScannerBin(tmp, {}), debug);
  createMock(release);
  assert.equal(resolveScannerBin(tmp, {}), release);
  createMock(packaged);
  assert.equal(resolveScannerBin(tmp, {}), packaged);
  assert.equal(resolveScannerBin(tmp, { VIBERECAP_SCANNER_BIN: override }), override);

  fs.chmodSync(override, 0o600);
  for (const badOverride of [override, "", path.join(tmp, "missing"), path.dirname(override)]) {
    assert.throws(() => resolveScannerBin(tmp, { VIBERECAP_SCANNER_BIN: badOverride }), /VIBERECAP_SCANNER_BIN/);
  }
});

test("scanner failures and invalid envelopes preserve the previously published generation", mockOptions, (t) => {
  const tmp = tempDirectory(t);
  const output = path.join(tmp, "out");
  const mock = createMock(path.join(tmp, "mock"));
  writeParseOutputs(output, readFixture(mixedFixture));
  const originals = [blocklistFile, "stats.json"].map((name) => fs.readFileSync(path.join(output, name)));
  const badEnvelope = readFixture(usageFixture);
  badEnvelope.protocolVersion = 5;
  const badGeneration = readFixture(usageFixture);
  badGeneration.blocklist.generationId = readFixture(mixedFixture).blocklist.generationId;
  const badPrivacy = readFixture(usageFixture);
  badPrivacy.blocklist.projectTokens.push("claude-sonnet-4-5");
  const cases = [
    ["operational", undefined, 1, /код 1/],
    ["arguments", undefined, 2, /код 2/],
    ["bad-json", undefined, 1, /корректный JSON/],
    ["invalid-utf8", undefined, 1, /UTF-8/],
    ["two-envelopes", undefined, 1, /один корректный JSON/],
    [undefined, badEnvelope, 1, /protocolVersion/],
    [undefined, badGeneration, 1, /generationId/],
    [undefined, badPrivacy, 1, /Privacy Lint Guard/],
  ];
  for (const [mode, envelope, status, message] of cases) {
    const input = path.join(tmp, "input.json");
    fs.writeFileSync(input, JSON.stringify(envelope ?? readFixture(usageFixture)));
    const result = runCli(cli, output, "parse", [], {
      VIBERECAP_SCANNER_BIN: mock,
      VIBE_MOCK_MODE: mode,
      VIBE_MOCK_ENVELOPE: input,
    });
    assert.equal(result.status, status, result.stderr);
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stderr + result.stdout, /secret-mock-branch|claude-sonnet-4-5|\/Users\/alice/);
    assert.deepEqual(fs.readdirSync(output).sort(), [blocklistFile, "stats.json"]);
    assert.deepEqual([blocklistFile, "stats.json"].map((name) => fs.readFileSync(path.join(output, name))), originals);
  }
  const missing = runCli(cli, output, "parse", [], { VIBERECAP_SCANNER_BIN: path.join(tmp, "missing") });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /VIBERECAP_SCANNER_BIN/);
});

test("scanner diagnostics map only exact closed codes with the corresponding exit class", mockOptions, (t) => {
  const tmp = tempDirectory(t);
  const output = path.join(tmp, "untouched");
  const mock = createMock(path.join(tmp, "mock"));
  const cases = [
    [2, "VIBERECAP_ERR:invalid_args\r\n", /Проверьте параметры команды/],
    [2, "VIBERECAP_ERR:invalid_path", /не может открыть указанный каталог Codex/],
    [1, "VIBERECAP_ERR:source_read_failed\n", /не смог прочитать данные выбранных источников/],
    [1, "VIBERECAP_ERR:safe_int_overflow\n", /превышает допустимый диапазон целых чисел/],
    [1, "VIBERECAP_ERR:internal\n", /Внутренняя ошибка/],
    [1, "VIBERECAP_ERR:invalid_path\n", /код 1/],
    [2, "VIBERECAP_ERR:unknown\n", /код 2/],
    [2, "VIBERECAP_ERR:invalid_path /Users/alice/secret-mock-branch\n", /код 2/],
  ];
  for (const [status, code, message] of cases) {
    const result = runCli(cli, output, "parse", [], {
      VIBERECAP_SCANNER_BIN: mock,
      VIBE_MOCK_MODE: status === 2 ? "arguments" : "operational",
      VIBE_MOCK_DIAGNOSTIC: code,
    });
    assert.equal(result.status, status, result.stderr);
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stderr + result.stdout, /VIBERECAP_ERR|\/Users\/alice|secret-mock-branch/);
    assert.equal(fs.existsSync(output), false);
  }
});

test("publication links fully written owner metadata and removes the temporary name", (t) => {
  const output = tempDirectory(t);
  const lock = path.join(output, ".parse-publish.lock");
  const linkSync = fs.linkSync.bind(fs);
  let attempts = 0;
  t.mock.method(fs, "linkSync", (source, destination) => {
    assert.equal(destination, lock);
    assert.ok(source.startsWith(`${lock}.${process.pid}.`));
    assert.equal(fs.existsSync(lock), false);
    const owner = readFixture(source);
    assert.equal(owner.pid, process.pid);
    assert.ok(Number.isSafeInteger(owner.createdAtMs) && owner.createdAtMs > 0);
    attempts++;
    return linkSync(source, destination);
  });
  writeParseOutputs(output, readFixture(mixedFixture));
  assert.equal(attempts, 1);
  assert.deepEqual(fs.readdirSync(output).sort(), [blocklistFile, "stats.json"]);
});

test("parse protects a suspended legacy writer and unlocks only after explicit confirmation", mockOptions, async (t) => {
  const tmp = tempDirectory(t);
  const output = path.join(tmp, "out");
  const initial = readFixture(mixedFixture);
  const replacement = readFixture(usageFixture);
  writeParseOutputs(output, initial);
  const lock = path.join(output, ".parse-publish.lock");
  const legacyWriter = spawn(process.execPath, ["-e", `
    const fs = require("node:fs");
    const lock = process.argv[1];
    fs.writeFileSync(lock, "", { flag: "wx" });
    const old = new Date(Date.now() - 120_000);
    fs.utimesSync(lock, old, old);
    fs.writeSync(1, "ready");
    process.kill(process.pid, "SIGSTOP");
  `, lock], { stdio: ["ignore", "pipe", "pipe"] });
  const writerExit = once(legacyWriter, "exit");
  t.after(async () => {
    legacyWriter.kill("SIGKILL");
    await writerExit;
  });
  await once(legacyWriter.stdout, "data", { signal: AbortSignal.timeout(3000) });
  assert.equal(fs.statSync(lock).size, 0);
  assert.ok(Date.now() - fs.statSync(lock).mtimeMs > 60_000);
  assert.doesNotThrow(() => process.kill(legacyWriter.pid, 0));

  const invocation = path.join(tmp, "invocation.json");
  const env = {
    VIBERECAP_SCANNER_BIN: createMock(path.join(tmp, "mock-scanner")),
    VIBE_MOCK_ENVELOPE: fileURLToPath(usageFixture),
    VIBE_MOCK_ARGV: invocation,
  };
  const args = ["--source", "claude", "--period", "all"];
  const blocked = runCli(cli, output, "parse", args, env);
  assert.equal(blocked.status, 1, blocked.stderr);
  assert.match(blocked.stderr, /убедитесь, что старые процессы parse завершены.*--force-unlock/i);
  assert.equal(fs.statSync(lock).size, 0);
  assert.deepEqual(readFixture(path.join(output, "stats.json")), initial.stats);
  assert.deepEqual(readFixture(path.join(output, blocklistFile)), initial.blocklist);

  assert.equal(legacyWriter.kill("SIGKILL"), true);
  await writerExit;
  const recovered = runCli(cli, output, "parse", [...args, "--force-unlock"], env);
  assert.equal(recovered.status, 0, recovered.stderr);
  assert.deepEqual(readFixture(invocation).args, args);
  assert.deepEqual(readFixture(path.join(output, "stats.json")), replacement.stats);
  assert.deepEqual(readFixture(path.join(output, blocklistFile)), replacement.blocklist);
  assert.deepEqual(fs.readdirSync(output).sort(), [blocklistFile, "stats.json"]);
});

test("publication rejects a concurrent writer and restores the pair if the second rename fails", (t) => {
  const output = tempDirectory(t);
  const old = readFixture(mixedFixture);
  const next = readFixture(usageFixture);
  writeParseOutputs(output, old);
  const blocklist = path.join(output, blocklistFile);
  const stats = path.join(output, "stats.json");
  const lock = path.join(output, ".parse-publish.lock");

  const liveOwner = { pid: process.pid, createdAtMs: Date.now() - 120_000 };
  fs.writeFileSync(lock, JSON.stringify(liveOwner));
  fs.utimesSync(lock, new Date(liveOwner.createdAtMs), new Date(liveOwner.createdAtMs));
  assert.throws(() => writeParseOutputs(output, next), /занят другой публикацией/);
  assert.throws(() => writeParseOutputs(output, next, { forceUnlock: true }), /занят другой публикацией/);
  assert.deepEqual(readFixture(lock), liveOwner);
  fs.unlinkSync(lock);

  const renameSync = fs.renameSync.bind(fs);
  const destinations = [];
  t.mock.method(fs, "renameSync", (source, destination) => {
    destinations.push(destination);
    if (destination === stats) throw new Error("injected rename error");
    return renameSync(source, destination);
  });
  assert.throws(() => writeParseOutputs(output, next), /Не удалось опубликовать/);
  assert.deepEqual(destinations, [blocklist, stats, blocklist]);
  assert.deepEqual(readFixture(stats), old.stats);
  assert.deepEqual(readFixture(blocklist), old.blocklist);
  assert.deepEqual(fs.readdirSync(output).sort(), [blocklistFile, "stats.json"]);
});

test("parse recovers a dead writer's lock and replaces an interrupted generation", mockOptions, (t) => {
  const tmp = tempDirectory(t);
  const output = path.join(tmp, "out");
  const old = readFixture(mixedFixture);
  const next = readFixture(usageFixture);
  writeParseOutputs(output, old);
  const lock = path.join(output, ".parse-publish.lock");
  const recoveryLock = `${lock}.recover`;
  const interrupted = spawnSync(process.execPath, ["-e", `
    const fs = require("node:fs");
    const [lock, recoveryLock, blocklist, fixture] = process.argv.slice(1);
    const owner = JSON.stringify({ pid: process.pid, createdAtMs: Date.now() });
    fs.writeFileSync(lock, owner, { flag: "wx" });
    fs.writeFileSync(recoveryLock, owner, { flag: "wx" });
    fs.writeFileSync(blocklist, JSON.stringify(JSON.parse(fs.readFileSync(fixture)).blocklist));
    process.kill(process.pid, "SIGKILL");
  `, lock, recoveryLock, path.join(output, blocklistFile), fileURLToPath(usageFixture)]);
  assert.equal(interrupted.signal, "SIGKILL", String(interrupted.stderr));
  assert.equal(readFixture(lock).pid, interrupted.pid);
  assert.throws(() => process.kill(interrupted.pid, 0), { code: "ESRCH" });
  const untilRecovery = runCli(cli, output, "init-recap");
  assert.equal(untilRecovery.status, 1, untilRecovery.stderr);
  assert.match(untilRecovery.stderr, /generationId/);

  const result = runCli(cli, output, "parse", ["--source", "claude", "--period", "all"], {
    VIBERECAP_SCANNER_BIN: createMock(path.join(tmp, "mock-scanner")),
    VIBE_MOCK_ENVELOPE: fileURLToPath(usageFixture),
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFixture(path.join(output, "stats.json")), next.stats);
  assert.deepEqual(readFixture(path.join(output, blocklistFile)), next.blocklist);
  assert.deepEqual(fs.readdirSync(output).sort(), [blocklistFile, "stats.json"]);
});
