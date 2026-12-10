import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { transformSync } from "esbuild";
import { writeParseOutputs } from "../dist/lib.mjs";
import { repoRoot, runCli, tempDirectory, usageFixture } from "./mock-scanner.mjs";

const localeSource = fs.readFileSync(new URL("../src/shared/locale.ts", import.meta.url), "utf8");
const { code } = transformSync(localeSource, { loader: "ts", format: "esm" });
const { isBuiltinLocale, languageOf, localeDirection, normalizeLocale, resolveIntlLocale, selectLocale } =
  await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);

const cli = path.join(repoRoot, "prebuilt", "cli.mjs");
const noLocale = { LC_ALL: "", LC_MESSAGES: "", LANG: "" };

function prepare(t, name) {
  const dir = path.join(tempDirectory(t), name);
  writeParseOutputs(dir, JSON.parse(fs.readFileSync(usageFixture, "utf8")));
  return {
    dir,
    recapPath: path.join(dir, "recap.json"),
    htmlPath: path.join(dir, "recap.html"),
  };
}

function readRecap(filename) {
  return JSON.parse(fs.readFileSync(filename, "utf8"));
}

test("BCP 47 syntax is checked independently from available Intl locales", () => {
  assert.equal(normalizeLocale("sR-cYRL-rS"), "sr-Cyrl-RS");
  assert.equal(normalizeLocale("EN-gb-OED"), "en-GB-oed");
  assert.equal(normalizeLocale("i-klingon"), "i-klingon");
  assert.equal(normalizeLocale("x-ACME"), "x-acme");
  assert.equal(normalizeLocale("en-US-u-nu-thai-x-acme"), "en-US-u-nu-thai-x-acme");
  assert.equal(normalizeLocale("zh-cmn-Hans-CN"), "zh-cmn-Hans-CN");
  for (const tag of ["", "en_US", "ru-RU.UTF-8", "en-!", "i-bad", "x", "en-x", "en-u", " en", "en\n", "sl-rozaj-rozaj", "en-u-nu-latn-u-ca-gregory"]) {
    assert.equal(normalizeLocale(tag), undefined, tag);
  }
  assert.equal(languageOf("en-GB-oed"), "en");
  assert.equal(languageOf("i-klingon"), "tlh");
  assert.equal(languageOf("x-acme"), "und");
  assert.equal(isBuiltinLocale("ru-Latn"), true);
  assert.equal(isBuiltinLocale("x-en"), false);
  assert.equal(resolveIntlLocale("x-acme"), "en");
  assert.ok(resolveIntlLocale("pt-BR").startsWith("pt"));
  assert.ok(resolveIntlLocale("zh-cmn-Hans-CN").startsWith("zh"));
  assert.doesNotThrow(() => new Intl.DateTimeFormat(resolveIntlLocale("i-klingon")));
  for (const tag of ["ar-EG", "he", "fa-IR", "ur-PK"]) assert.equal(localeDirection(tag), "rtl", tag);
  assert.equal(localeDirection("ja"), "ltr");
  assert.equal(localeDirection("ar-Latn"), "ltr");
  assert.equal(selectLocale({}, "it-IT"), "it-IT");
  assert.equal(selectLocale({}, "bad_locale"), "en");
});

test("init-recap follows locale flag and POSIX environment priority", (t) => {
  const cases = [
    ["c", [], { LC_ALL: "C.UTF-8", LC_MESSAGES: "ru_RU", LANG: "pt_BR" }, "en"],
    ["posix", [], { LC_ALL: "POSIX", LC_MESSAGES: "ru_RU", LANG: "pt_BR" }, "en"],
    ["messages", [], { LC_ALL: "en_-.UTF-8", LC_MESSAGES: "ru_RU.UTF-8", LANG: "pt_BR" }, "ru-RU"],
    ["portuguese", [], { LANG: "pt_BR.UTF-8" }, "pt-BR"],
    ["explicit", ["--locale", "ja"], { LC_ALL: "ru_RU.UTF-8", LANG: "ru" }, "ja"],
    ["grandfathered", ["--locale=i-klingon"], { LC_ALL: "C" }, "i-klingon"],
    ["private", ["--locale", "x-acme"], { LC_ALL: "C" }, "x-acme"],
  ];
  for (const [name, args, env, expected] of cases) {
    const { dir, recapPath } = prepare(t, name);
    const result = runCli(cli, dir, "init-recap", args, { ...noLocale, ...env });
    assert.equal(result.status, 0, result.stderr);
    const recap = readRecap(recapPath);
    assert.equal(recap.schemaVersion, 1);
    assert.equal(recap.meta.generatedBy, "init-recap");
    assert.equal(recap.meta.locale, expected);
    if (!isBuiltinLocale(expected)) assert.match(result.stderr, /uiLabels/);
  }
});

test("invalid explicit locales fail before either init-recap or build writes files", (t) => {
  for (const command of ["init-recap", "build"]) {
    const { dir, recapPath, htmlPath } = prepare(t, command);
    const result = runCli(cli, dir, command, ["--locale", "pt_BR.UTF-8"], { ...noLocale, LC_ALL: "C" });
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /--locale/);
    assert.equal(fs.existsSync(recapPath), false);
    assert.equal(fs.existsSync(htmlPath), false);
  }
});

test("first build honors --locale and retains a third-language draft on incomplete uiLabels", (t) => {
  const en = prepare(t, "first-english");
  const english = runCli(cli, en.dir, "build", ["--locale", "en-GB"], { ...noLocale, LANG: "ru_RU.UTF-8" });
  assert.equal(english.status, 0, english.stderr);
  assert.equal(readRecap(en.recapPath).meta.locale, "en-GB");
  assert.match(fs.readFileSync(en.htmlPath, "utf8"), /<html\b[^>]*lang="en-GB"/);

  const ja = prepare(t, "first-japanese");
  const japanese = runCli(cli, ja.dir, "build", ["--locale", "ja"], { ...noLocale, LC_ALL: "C" });
  assert.equal(japanese.status, 1, japanese.stderr);
  assert.match(japanese.stderr, /uiLabels/);
  assert.equal(readRecap(ja.recapPath).meta.locale, "ja");
  assert.equal(fs.existsSync(ja.htmlPath), false);
});

test("an old Russian recap builds in Russian on an English machine and force keeps its locale", (t) => {
  const { dir, recapPath, htmlPath } = prepare(t, "legacy-russian");
  const oldRecap = {
    schemaVersion: 1,
    meta: { yearLabel: "{{periodLabel}}", locale: "ru", generatedBy: "agent" },
    theme: { preset: "vibe-dark", backgroundStyle: "grid" },
    audio: { mode: "procedural", audioStartSec: 0, fadeInSec: 0, fadeOutSec: 0, beatSync: false },
    slides: [{
      id: "hook", type: "hook", enabled: true, durationSec: 4, posterTimeRatio: 0.75,
      eyebrow: "КОД", headline: "Мой год в коде", subline: "{{reportedSessionsLabel}}",
    }],
    callback: { openingHook: "Мой год в коде", closingLine: "До встречи" },
    persona: { title: "Автор", proofTemplate: "{{totalTokensFormatted}} токенов" },
  };
  const original = JSON.stringify(oldRecap);
  fs.writeFileSync(recapPath, original);
  const env = { ...noLocale, LC_ALL: "en_US.UTF-8" };
  const built = runCli(cli, dir, "build", ["--locale", "en"], env);
  assert.equal(built.status, 0, built.stderr);
  const html = fs.readFileSync(htmlPath, "utf8");
  assert.match(html, /<html\b[^>]*lang="ru"/);
  assert.match(html, /Мой год в коде/);
  assert.match(html, /сессии по отчётам источников/);
  assert.equal(fs.readFileSync(recapPath, "utf8"), original);

  const forced = runCli(cli, dir, "init-recap", ["--force"], env);
  assert.equal(forced.status, 0, forced.stderr);
  assert.equal(readRecap(recapPath).meta.locale, "ru");
  const explicit = runCli(cli, dir, "init-recap", ["--force", "--locale=en-GB"], env);
  assert.equal(explicit.status, 0, explicit.stderr);
  assert.equal(readRecap(recapPath).meta.locale, "en-GB");

  fs.writeFileSync(recapPath, "{");
  const regenerated = runCli(cli, dir, "init-recap", ["--force"], env);
  assert.equal(regenerated.status, 0, regenerated.stderr);
  assert.equal(readRecap(recapPath).meta.locale, "en-US");
});
