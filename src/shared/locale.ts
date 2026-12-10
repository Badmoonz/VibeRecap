// RFC 5646 §2.1. Structural BCP 47 validation is independent of ICU coverage.
const LANGTAG = /^([a-z]{2,3}(?:-[a-z]{3}){0,3}|[a-z]{4}|[a-z]{5,8})(?:-([a-z]{4}))?(?:-([a-z]{2}|[0-9]{3}))?((?:-(?:[a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*)((?:-[0-9a-wy-z](?:-[a-z0-9]{2,8})+)*)((?:-x(?:-[a-z0-9]{1,8})+)?)$/i;
const PRIVATE_USE = /^x(?:-[a-z0-9]{1,8})+$/i;

// Fixed grandfathered set. Preferred values provide Intl candidates where available.
const GRANDFATHERED = new Map<string, [tag: string, preferred?: string]>([
  ["en-gb-oed", ["en-GB-oed", "en-GB-oxendict"]],
  ["i-ami", ["i-ami", "ami"]],
  ["i-bnn", ["i-bnn", "bnn"]],
  ["i-default", ["i-default"]],
  ["i-enochian", ["i-enochian"]],
  ["i-hak", ["i-hak", "hak"]],
  ["i-klingon", ["i-klingon", "tlh"]],
  ["i-lux", ["i-lux", "lb"]],
  ["i-mingo", ["i-mingo"]],
  ["i-navajo", ["i-navajo", "nv"]],
  ["i-pwn", ["i-pwn", "pwn"]],
  ["i-tao", ["i-tao", "tao"]],
  ["i-tay", ["i-tay", "tay"]],
  ["i-tsu", ["i-tsu", "tsu"]],
  ["sgn-be-fr", ["sgn-BE-FR", "sfb"]],
  ["sgn-be-nl", ["sgn-BE-NL", "vgt"]],
  ["sgn-ch-de", ["sgn-CH-DE", "sgg"]],
  ["art-lojban", ["art-lojban", "jbo"]],
  ["cel-gaulish", ["cel-gaulish"]],
  ["no-bok", ["no-bok", "nb"]],
  ["no-nyn", ["no-nyn", "nn"]],
  ["zh-guoyu", ["zh-guoyu", "cmn"]],
  ["zh-hakka", ["zh-hakka", "hak"]],
  ["zh-min", ["zh-min"]],
  ["zh-min-nan", ["zh-min-nan", "nan"]],
  ["zh-xiang", ["zh-xiang", "hsn"]],
]);

export function normalizeLocale(value: string): string | undefined {
  if (value !== value.trim()) return;
  const lower = value.toLowerCase();
  const grandfathered = GRANDFATHERED.get(lower);
  if (grandfathered) return grandfathered[0];
  if (PRIVATE_USE.test(lower)) return lower;
  const match = LANGTAG.exec(lower);
  if (!match) return;
  const [, language = "", script = "", region = "", variants = "", extensions = "", privateUse = ""] = match;
  const variantTags = variants.slice(1).split("-").filter(Boolean);
  const singletons = extensions.split("-").filter((subtag) => subtag.length === 1);
  if (new Set(variantTags).size !== variantTags.length || new Set(singletons).size !== singletons.length) return;
  return [
    language,
    script && `-${script[0]!.toUpperCase()}${script.slice(1)}`,
    region && `-${region.toUpperCase()}`,
    variants,
    extensions,
    privateUse,
  ].join("");
}

const localeDisplayNames = {
  language: new Intl.DisplayNames("en", { type: "language", fallback: "none" }),
  script: new Intl.DisplayNames("en", { type: "script", fallback: "none" }),
  region: new Intl.DisplayNames("en", { type: "region", fallback: "none" }),
};

function standardLocaleCore(parts: string[]): boolean[] {
  const [, language = "", script = "", region = ""] = LANGTAG.exec(parts.join("-")) ?? [];
  const languages = language ? language.split("-") : [];
  const trusted = languages.map((part, index) =>
    index === 0 && part.length !== 4 && !/^q[a-t][a-z]$/i.test(part) &&
    (part === "und" || !!localeDisplayNames.language.of(part)));
  if (script) {
    const titleCase = script[0]!.toUpperCase() + script.slice(1);
    trusted.push(!/^qa(?:a[a-z]|b[a-x])$/i.test(script) && !!localeDisplayNames.script.of(titleCase));
  }
  if (region) {
    trusted.push(!/^(?:aa|q[m-z]|x[a-z]|zz)$/i.test(region) && !!localeDisplayNames.region.of(region.toUpperCase()));
  }
  return trusted;
}

const unicodeOptions = new Map<string, ReadonlySet<string>>([
  ["ca", new Set(Intl.supportedValuesOf("calendar"))],
  ["co", new Set(Intl.supportedValuesOf("collation"))],
  ["cu", new Set(Intl.supportedValuesOf("currency").map((value) => value.toLowerCase()))],
  ["nu", new Set(Intl.supportedValuesOf("numberingSystem"))],
  ["hc", new Set(["h11", "h12", "h23", "h24"])],
  ["kf", new Set(["upper", "lower", "false"])],
  ["kn", new Set(["", "true", "false"])],
]);

export function standardLocaleRanges(value: string): { start: number; end: number }[] {
  const normalized = normalizeLocale(value);
  if (!normalized || normalized.startsWith("x-")) return [];
  const lower = normalized.toLowerCase();
  if (GRANDFATHERED.has(lower)) return [{ start: 0, end: value.length }];

  const parts = lower.split("-");
  const trusted = standardLocaleCore(parts);
  for (let start = parts.findIndex((part) => part.length === 1); start >= 0;) {
    const singleton = parts[start]!;
    if (singleton === "x") break;
    let end = start + 1;
    while (end < parts.length && parts[end]!.length > 1) end++;
    if (singleton === "u") {
      // An extension is not trusted as a whole. Only recognized key/type pairs are.
      for (let key = start + 1; key < end;) {
        if (parts[key]!.length !== 2) {
          key++;
          continue;
        }
        let next = key + 1;
        while (next < end && parts[next]!.length !== 2) next++;
        if (unicodeOptions.get(parts[key]!)?.has(parts.slice(key + 1, next).join("-"))) {
          for (let i = key; i < next; i++) trusted[i] = true;
        }
        key = next;
      }
      trusted[start] = true;
    } else if (singleton === "t") {
      // Trust the recognized source language tag, while leaving transform fields open to linting.
      const source = parts.slice(start + 1, end);
      const field = source.findIndex((part) => /^[a-z]\d$/.test(part));
      const core = standardLocaleCore(field < 0 ? source : source.slice(0, field));
      core.forEach((isStandard, index) => { trusted[start + 1 + index] = isStandard; });
      trusted[start] = true;
    }
    start = end < parts.length ? end : -1;
  }

  const ranges: { start: number; end: number }[] = [];
  let offset = 0;
  for (const [index, part] of parts.entries()) {
    const end = offset + part.length;
    if (trusted[index]) {
      const previous = ranges.at(-1);
      if (previous?.end === offset - 1) previous.end = end;
      else ranges.push({ start: offset, end });
    }
    offset = end + 1;
  }
  return ranges;
}

export function normalizeEnvironmentLocale(value: string): string | undefined {
  const base = value.trim().split(/[.@]/, 1)[0]!;
  if (/^(?:C|POSIX)$/i.test(base)) return "en";
  return normalizeLocale(base.replaceAll("_", "-"));
}

export function selectLocale(
  environment: Record<string, string | undefined>,
  systemLocale = Intl.DateTimeFormat().resolvedOptions().locale,
): string {
  for (const key of ["LC_ALL", "LC_MESSAGES", "LANG"]) {
    const value = environment[key];
    const locale = value && normalizeEnvironmentLocale(value);
    if (locale) return locale;
  }
  return normalizeLocale(systemLocale) ?? "en";
}

export function languageOf(locale: string): string {
  const normalized = normalizeLocale(locale);
  if (!normalized || normalized.startsWith("x-")) return "und";
  const [language] = (GRANDFATHERED.get(normalized.toLowerCase())?.[1] ?? normalized).split("-");
  return language === "i" ? "und" : language!;
}

export function isBuiltinLocale(locale: string): boolean {
  const language = languageOf(locale);
  return language === "en" || language === "ru";
}

export function resolveIntlLocale(locale: string): string {
  const normalized = normalizeLocale(locale);
  if (!normalized || normalized.startsWith("x-")) return "en";
  const preferred = GRANDFATHERED.get(normalized.toLowerCase())?.[1] ?? normalized;
  const [, language = "", extended = "", , tail = ""] =
    /^(?:([a-z]{2,3})-([a-z]{3})(-[a-z]{3}){0,2})(.*)$/i.exec(preferred) ?? [];
  const candidates = [preferred, ...(extended ? [extended + tail, language + tail] : []), languageOf(locale)];
  for (const candidate of candidates) {
    try {
      const [supported] = Intl.DateTimeFormat.supportedLocalesOf(candidate);
      if (supported && Intl.NumberFormat.supportedLocalesOf(supported).length > 0) return supported;
    } catch {
      // A structurally valid BCP 47 tag may fall outside the Intl locale grammar.
    }
  }
  return "en";
}

const RTL_SCRIPTS = new Set(["Adlm", "Arab", "Hebr", "Mand", "Nkoo", "Rohg", "Samr", "Syrc", "Thaa"]);
const RTL_LANGUAGES = new Set(["ar", "ckb", "dv", "fa", "he", "ks", "ps", "sd", "ug", "ur", "yi"]);

export function localeDirection(locale: string): "ltr" | "rtl" {
  const normalized = normalizeLocale(locale);
  const explicitScript = normalized && LANGTAG.exec(normalized)?.[2];
  if (explicitScript) return RTL_SCRIPTS.has(explicitScript) ? "rtl" : "ltr";
  const supported = resolveIntlLocale(locale);
  const script = new Intl.Locale(supported).maximize().script;
  return (script && RTL_SCRIPTS.has(script)) || RTL_LANGUAGES.has(languageOf(locale)) ? "rtl" : "ltr";
}
