import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { EN_LABELS, resolveScannerBin, SCANNER_PACKAGE_BY_PLATFORM, SOURCE_IDS } from "../dist/lib.mjs";
import { createMock, mixedFixture, mockOptions } from "./mock-scanner.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = path.join(root, "prebuilt", "cli.mjs");

test("prebuilt CLI ships with a node shebang and reports its package version", () => {
  const source = fs.readFileSync(cli, "utf8");
  assert.ok(source.startsWith("#!/usr/bin/env node\n"));
  if (process.platform !== "win32") {
    fs.accessSync(cli, fs.constants.X_OK);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const res = spawnSync(process.execPath, [cli, "--version"], { encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stdout.trim(), pkg.version);
});

test("skill command prints a self-contained skill and generated reference", () => {
  const skillFile = path.join(root, ".agents", "skills", "recap", "SKILL.md");
  const skillText = fs.readFileSync(skillFile, "utf8");
  assert.doesNotMatch(skillText, /\.\.\/\.\.\/\.\.\/src\//);
  assert.match(skillText, /references\/REFERENCE\.md/);

  const base = spawnSync(process.execPath, [cli, "skill"], { encoding: "utf8" });
  assert.equal(base.status, 0, base.stderr);
  assert.match(base.stdout, /# VibeRecap/);
  assert.match(base.stdout, /Play button test/);

  const full = spawnSync(process.execPath, [cli, "skill", "--reference"], { encoding: "utf8" });
  assert.equal(full.status, 0, full.stderr);
  for (const id of SOURCE_IDS) {
    assert.ok(full.stdout.includes(`\`${id}\``), `Missing source id ${id} in skill reference`);
  }
  for (const key of Object.keys(EN_LABELS)) {
    assert.ok(full.stdout.includes(`\`${key}\``), `Missing label key ${key} in skill reference`);
  }
});

test("one-shot CLI defaults to --source all and writes ./viberecap-output with .gitignore in cwd", mockOptions, (t) => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "viberecap-oneshot-проверка "));
  t.after(() => fs.rmSync(workDir, { recursive: true, force: true }));

  const argsLog = path.join(workDir, "scanner-args.json");
  const mockBin = createMock(path.join(workDir, "mock-scanner"));

  const run = spawnSync(process.execPath, [cli, "--locale", "en"], {
    cwd: workDir,
    encoding: "utf8",
    env: {
      ...process.env,
      VIBERECAP_SCANNER_BIN: mockBin,
      VIBE_MOCK_ENVELOPE: fileURLToPath(mixedFixture),
      VIBE_MOCK_ARGV: argsLog,
    },
  });
  assert.equal(run.status, 0, run.stderr);

  const { args: forwarded } = JSON.parse(fs.readFileSync(argsLog, "utf8"));
  assert.deepEqual(forwarded.slice(0, 4), ["--source", "all", "--period", "auto"]);

  const outDir = path.join(workDir, "viberecap-output");
  assert.equal(fs.readFileSync(path.join(outDir, ".gitignore"), "utf8"), "*\n");
  const htmlPath = path.join(outDir, "recap.html");
  assert.ok(fs.existsSync(htmlPath));
  const html = fs.readFileSync(htmlPath, "utf8");
  assert.match(html, /VibeRecap \(MIT License/);
  assert.match(html, /mp4-muxer \(MIT License\)/);
  assert.match(run.stdout, new RegExp(htmlPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("resolveScannerBin finds platform optionalDependencies package and reports distinct errors", (t) => {
  const fakeRoot = fs.mkdtempSync(path.join(os.tmpdir(), "viberecap-opt-"));
  t.after(() => fs.rmSync(fakeRoot, { recursive: true, force: true }));
  fs.writeFileSync(path.join(fakeRoot, "package.json"), JSON.stringify({ name: "fake-host", version: "0.1.0" }));

  const key = `${process.platform}-${process.arch}`;
  const spec = SCANNER_PACKAGE_BY_PLATFORM[key];
  assert.ok(spec, `Expected host ${key} in SCANNER_PACKAGE_BY_PLATFORM`);

  // Missing optional package reports --omit=optional guidance
  assert.throws(
    () => resolveScannerBin(fakeRoot, {}, process.platform, process.arch),
    /--omit=optional/,
  );

  // Unsupported platform reports platform-specific guidance
  assert.throws(
    () => resolveScannerBin(fakeRoot, {}, "freebsd", "ppc64"),
    /not published for freebsd-ppc64/,
  );

  // Installing the optional package in node_modules resolves it automatically
  const pkgRoot = path.join(fakeRoot, "node_modules", ...spec.pkg.split("/"));
  const binPath = path.join(pkgRoot, spec.bin);
  fs.mkdirSync(path.dirname(binPath), { recursive: true });
  fs.writeFileSync(path.join(pkgRoot, "package.json"), JSON.stringify({ name: spec.pkg, version: "0.1.0" }));
  fs.writeFileSync(binPath, "#!/bin/sh\nexit 0\n");
  if (process.platform !== "win32") fs.chmodSync(binPath, 0o755);

  const resolved = resolveScannerBin(fakeRoot, {}, process.platform, process.arch);
  assert.equal(fs.realpathSync(resolved), fs.realpathSync(binPath));
});
