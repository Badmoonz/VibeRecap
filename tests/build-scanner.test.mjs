import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { mockOptions, repoRoot, tempDirectory } from "./mock-scanner.mjs";

function packagingFixture(t, host, cargoMode = "success") {
  const root = fs.realpathSync(tempDirectory(t));
  const script = path.join(root, "scripts", "build-scanner.mjs");
  fs.mkdirSync(path.dirname(script));
  fs.copyFileSync(path.join(repoRoot, "scripts", "build-scanner.mjs"), script);
  const crate = path.join(root, "scanner");
  fs.mkdirSync(crate);
  fs.writeFileSync(path.join(crate, "Cargo.toml"), "");
  const toolchain = path.join(root, "rust toolchain");
  fs.mkdirSync(toolchain);
  const targetDir = path.join(root, "configured output");
  const fallback = path.join(crate, "target", "release", "viberecap-scanner");
  fs.mkdirSync(path.dirname(fallback), { recursive: true });
  fs.writeFileSync(fallback, "stale host executable");

  const mockPrelude = `#!/usr/bin/env node
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
assert.equal(process.cwd(), fs.realpathSync(process.env.VIBE_TEST_CRATE));
const args = process.argv.slice(2);
`;
  fs.writeFileSync(path.join(toolchain, "rustc"), `${mockPrelude}
assert.deepEqual(args, ["-vV"]);
process.stdout.write("rustc fake\\r\\nhost: " + process.env.VIBE_TEST_HOST + "\\r\\nrelease: 1.0.0\\r\\n");
`, { mode: 0o755 });
  fs.writeFileSync(path.join(toolchain, "cargo"), `${mockPrelude}
const host = process.env.VIBE_TEST_HOST;
const binary = "viberecap-scanner";
assert.deepEqual(args, ["build", "--release", "--locked", "--bin", binary,
  "--manifest-path", path.join(process.env.VIBE_TEST_CRATE, "Cargo.toml"),
  "--target", host, "--message-format=json"]);
assert.notEqual(process.env.CARGO_BUILD_TARGET, host);
const executable = path.join(process.env.CARGO_TARGET_DIR, host, "actual", "scanner" +
  (host.includes("-windows-") ? ".exe" : ""));
fs.mkdirSync(path.dirname(executable), { recursive: true });
fs.writeFileSync(executable, "artifact for " + host);
const mode = process.env.VIBE_TEST_CARGO_MODE;
console.log(JSON.stringify({ reason: "compiler-artifact", target: { name: binary, kind: ["lib"] },
  executable: path.join(process.cwd(), "target", "release", binary) }));
console.log(JSON.stringify({ reason: "compiler-message", message: { rendered: "Compiler diagnostic\\n" } }));
if (mode !== "no-artifact") {
  console.log(JSON.stringify({ reason: "compiler-artifact", target: { name: binary, kind: ["bin"] }, executable }));
}
if (mode === "failure") process.exitCode = 7;
`, { mode: 0o755 });

  const outDir = path.join(root, "prebuilt", "bin");
  return {
    outDir,
    run: () => spawnSync(process.execPath, [script], {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: toolchain + path.delimiter + process.env.PATH,
        CARGO_BUILD_TARGET: "wasm32-unknown-unknown",
        CARGO_TARGET_DIR: targetDir,
        VIBE_TEST_CRATE: crate,
        VIBE_TEST_HOST: host,
        VIBE_TEST_CARGO_MODE: cargoMode,
      },
    }),
  };
}

test("scanner packaging uses Rust host naming and Cargo's actual artifact path", mockOptions, (t) => {
  for (const [host, filename] of [
    ["aarch64-pc-windows-msvc", "viberecap-scanner-win32-arm64.exe"],
    ["x86_64-apple-darwin", "viberecap-scanner-darwin-x64"],
    ["aarch64-unknown-linux-musl", "viberecap-scanner-linux-arm64"],
  ]) {
    const { outDir, run } = packagingFixture(t, host);
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /Compiler diagnostic/);
    assert.deepEqual(fs.readdirSync(outDir), [filename]);
    const packaged = path.join(outDir, filename);
    assert.equal(fs.readFileSync(packaged, "utf8"), "artifact for " + host);
    fs.accessSync(packaged, fs.constants.X_OK);
  }
});

test("scanner packaging rejects a missing artifact without picking up a stale fallback", mockOptions, (t) => {
  const { outDir, run } = packagingFixture(t, "x86_64-unknown-linux-gnu", "no-artifact");
  const result = run();
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /Cargo не сообщил путь/);
  assert.equal(fs.existsSync(outDir), false);
});

test("scanner packaging preserves the old package when Cargo reports a failure", mockOptions, (t) => {
  const { outDir, run } = packagingFixture(t, "x86_64-unknown-linux-gnu", "failure");
  fs.mkdirSync(outDir, { recursive: true });
  const oldPackage = path.join(outDir, "viberecap-scanner-linux-x64");
  fs.writeFileSync(oldPackage, "previous package");
  const result = run();
  assert.equal(result.status, 7, result.stderr);
  assert.match(result.stderr, /Compiler diagnostic/);
  assert.equal(fs.readFileSync(oldPackage, "utf8"), "previous package");
});
