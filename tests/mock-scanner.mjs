import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const repoRoot = fileURLToPath(new URL("../", import.meta.url));
export const mixedFixture = new URL("./fixtures/mixed-envelope.json", import.meta.url);
export const usageFixture = new URL("./fixtures/usage-only-envelope.json", import.meta.url);
export const mockOptions = process.platform === "win32"
  ? { skip: "The executable mock uses a POSIX shebang" }
  : {};

export function tempDirectory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vibe-recap-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function createMock(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `#!/usr/bin/env node
const fs = require("node:fs");
const mode = process.env.VIBE_MOCK_MODE;
if (process.env.VIBE_MOCK_ARGV) {
  fs.writeFileSync(process.env.VIBE_MOCK_ARGV, JSON.stringify({
    args: process.argv.slice(2), codexHome: process.env.CODEX_HOME,
  }));
}
if (mode === "operational" || mode === "arguments") {
  process.stderr.write("private scanner path /Users/alice/secret-mock-branch\\n");
  if (process.env.VIBE_MOCK_DIAGNOSTIC) process.stderr.write(process.env.VIBE_MOCK_DIAGNOSTIC);
  process.exit(mode === "arguments" ? 2 : 1);
}
if (mode === "invalid-utf8") {
  process.stdout.write(Buffer.from([0xc0, 0xaf]));
} else if (mode === "bad-json") {
  process.stdout.write("private scanner output /Users/alice/secret-mock-branch");
} else {
  const fixture = fs.readFileSync(process.env.VIBE_MOCK_ENVELOPE, "utf8");
  process.stdout.write(mode === "two-envelopes" ? fixture + fixture : fixture);
}
`, { mode: 0o755 });
  return file;
}

export function runCli(cli, output, command, args = [], overrides = {}) {
  const env = { ...process.env };
  delete env.VIBERECAP_SCANNER_BIN;
  delete env.CODEX_HOME;
  return spawnSync(process.execPath, [cli, command, "--output-dir", output, ...args], {
    encoding: "utf8",
    env: { ...env, ...overrides },
  });
}
