import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const canonical = path.join(root, ".agents/skills/recap/SKILL.md");

function readFile(file) {
  assert.ok(fs.lstatSync(file).isFile(), `${file} must be a regular file`);
  return fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

function readSkill(file) {
  const match = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(readFile(file));
  assert.ok(match, `${file} must have frontmatter`);
  const [, frontmatter, body] = match;
  return { frontmatter, body: body.trim() };
}

test("all recap adapters use one shared skill through regular files", () => {
  const { frontmatter, body } = readSkill(canonical);
  assert.match(frontmatter, /^name: recap$/m);
  assert.match(frontmatter, /^description: \S.+$/m);
  assert.match(body, /--locale/);
  assert.match(body, /uiLabels/);
  assert.match(body, /Hook, Persona and Summary together/);

  for (const location of [
    ".codex/skills/recap/SKILL.md",
    ".claude/skills/recap/SKILL.md",
    ".cursor/rules/recap.mdc",
    ".github/prompts/recap.prompt.md",
  ]) {
    const file = path.join(root, location);
    const adapter = readSkill(file);
    const instruction = /^Read the \[canonical recap skill\]\(([^)]+)\) in full and apply it to the original user request\.$/.exec(adapter.body);
    assert.ok(instruction, `${location} must only forward the original request`);
    assert.ok(!path.isAbsolute(instruction[1]), location);
    assert.equal(path.resolve(path.dirname(file), instruction[1]), canonical, location);

    if (location.endsWith(".mdc")) {
      assert.equal(adapter.frontmatter, "alwaysApply: false");
    } else {
      assert.match(adapter.frontmatter, /^description: \S.+$/m);
      if (location.endsWith("SKILL.md")) assert.match(adapter.frontmatter, /^name: recap$/m);
    }
  }

  const agents = path.join(root, "AGENTS.md");
  assert.equal(readFile(path.join(root, "CLAUDE.md")).trim(), "@AGENTS.md");
  const pointer = /\]\(([^)]*\/skills\/recap\/SKILL\.md)\)/.exec(readFile(agents));
  assert.ok(pointer, "AGENTS.md must reference the canonical skill");
  assert.equal(path.resolve(path.dirname(agents), pointer[1]), canonical);
});
