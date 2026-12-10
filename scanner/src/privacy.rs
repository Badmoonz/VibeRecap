use std::collections::{BTreeMap, BTreeSet};

const GENERIC_TOKENS: &[&str] = &[
    "workspace",
    "workspaces",
    "projects",
    "project",
    "repos",
    "repo",
    "users",
    "home",
    "code",
    "dev",
    "src",
    "tmp",
    "var",
    "private",
    "opt",
    "usr",
    "local",
    "work",
    "worktrees",
    "documents",
    "desktop",
    "downloads",
    "main",
    "master",
    "develop",
    "head",
    "chats",
    "feature",
    "fix",
    "bugfix",
    "release",
    "viberecap",
    "vibe-recap",
    "codex",
    "recap",
];

pub fn project_tokens(tokens: &mut BTreeSet<String>, cwd: &str, branch: &str) {
    let mut previous = "";
    for part in cwd.split(['/', '\\']).filter(|part| !part.is_empty()) {
        if !previous.eq_ignore_ascii_case("users") && !previous.eq_ignore_ascii_case("home") {
            insert_token(tokens, part);
        }
        previous = part;
    }
    for part in branch.trim().split('/') {
        insert_token(tokens, part);
    }
}

fn insert_token(tokens: &mut BTreeSet<String>, part: &str) {
    let part = part.trim();
    if part.chars().count() >= 3 && !GENERIC_TOKENS.contains(&part.to_ascii_lowercase().as_str()) {
        tokens.insert(part.to_lowercase());
    }
}

pub struct Names<'a> {
    prefix: &'static str,
    fallback: &'static str,
    blocked: &'a BTreeSet<String>,
    mask_all: bool,
    mapped: BTreeMap<String, String>,
}

impl<'a> Names<'a> {
    pub fn new(
        prefix: &'static str,
        fallback: &'static str,
        blocked: &'a BTreeSet<String>,
        mask_all: bool,
    ) -> Self {
        Self {
            prefix,
            fallback,
            blocked,
            mask_all,
            mapped: BTreeMap::new(),
        }
    }

    pub fn prepare<'b>(&mut self, raw: impl Iterator<Item = &'b str>) {
        self.prepare_with_masks(raw.map(|name| (name, false)), is_slug);
    }

    pub fn prepare_models<'b>(&mut self, raw: impl Iterator<Item = (&'b str, bool)>) {
        self.prepare_with_masks(raw, |name| is_slug(name) || public_model_id(name));
    }

    fn prepare_with_masks<'b>(
        &mut self,
        raw: impl Iterator<Item = (&'b str, bool)>,
        valid_shape: impl Fn(&str) -> bool,
    ) {
        let mut names = BTreeMap::new();
        for (name, mask) in raw {
            *names.entry(normalize(name)).or_insert(false) |= mask;
        }
        let alternative = format!("anon-{}", self.fallback);
        let tail = format!("item{}", self.fallback);
        let prefix = [self.prefix, alternative.as_str()]
            .into_iter()
            .find(|prefix| !self.conflicts(prefix));
        let mut next_alias = 1;
        for (name, &mask) in &names {
            let allowed = if !mask && valid_shape(name) && self.is_safe(name) {
                name.clone()
            } else {
                loop {
                    let candidate = match prefix {
                        Some(prefix) => format!("{prefix}-{next_alias}"),
                        // A single segment still works when every reserved
                        // prefix has a blocked segment.
                        None => format!("{tail}{next_alias}"),
                    };
                    next_alias += 1;
                    if !names.contains_key(&candidate) && !self.conflicts(&candidate) {
                        break candidate;
                    }
                }
            };
            self.mapped.insert(name.clone(), allowed);
        }
    }

    pub fn get(&self, raw: &str) -> &str {
        &self.mapped[&normalize(raw)]
    }

    fn is_safe(&self, value: &str) -> bool {
        !self.mask_all
            && !value.starts_with(self.prefix)
            && !value.contains("mcp__")
            && !secret_slug(value)
            && !self.conflicts(value)
    }

    fn conflicts(&self, value: &str) -> bool {
        self.blocked.iter().any(|token| word_match(value, token))
    }
}

fn normalize(raw: &str) -> String {
    raw.trim().to_lowercase()
}

pub fn is_slug(text: &str) -> bool {
    (1..=100).contains(&text.len())
        && text.starts_with(|ch: char| ch.is_ascii_alphanumeric())
        && text
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.'))
}

pub fn is_public_model(raw: &str) -> bool {
    public_model_id(&normalize(raw))
}

// Update this list explicitly when adding public IDs or aliases.
const PUBLIC_MODEL_IDS: &[&str] = &[
    // OpenAI
    "gpt-4",
    "gpt-4-turbo",
    "gpt-4o",
    "gpt-4o-mini",
    "gpt-4.1",
    "gpt-4.1-mini",
    "gpt-4.1-nano",
    "gpt-4.5-preview",
    "gpt-5",
    "gpt-5-mini",
    "gpt-5-nano",
    "gpt-5-pro",
    "gpt-5-codex",
    "gpt-5.1",
    "gpt-5.1-codex",
    "gpt-5.1-codex-mini",
    "gpt-5.2",
    "gpt-5.2-codex",
    "gpt-5.3-codex",
    "gpt-5.4",
    "gpt-5.4-mini",
    "gpt-5.5",
    "gpt-5.6-sol",
    "gpt-6.1-sol",
    "gpt-6.2-sol",
    "gpt-6.2-astra",
    "o1",
    "o1-mini",
    "o1-pro",
    "o3",
    "o3-mini",
    "o3-pro",
    "o4-mini",
    "codex-mini-latest",
    // Anthropic
    "claude-3-haiku",
    "claude-3-sonnet",
    "claude-3-opus",
    "claude-3-5-haiku",
    "claude-3-5-sonnet",
    "claude-3-7-sonnet",
    "claude-3.5-haiku",
    "claude-3.5-sonnet",
    "claude-3.7-sonnet",
    "claude-sonnet-4",
    "claude-opus-4",
    "claude-opus-4-1",
    "claude-sonnet-4-5",
    "claude-haiku-4-5",
    "claude-opus-4-5",
    "claude-sonnet-4-6",
    "claude-opus-4-6",
    "claude-sonnet-4.5",
    "claude-haiku-4.5",
    "claude-opus-4.5",
    "claude-sonnet-4.6",
    "claude-opus-4.6",
    // Google
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-2.5-pro",
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-3-pro-preview",
    "gemini-3-flash-preview",
    "gemini-3.1-pro",
    "gemma-3-27b-it",
    // DeepSeek
    "deepseek-chat",
    "deepseek-reasoner",
    "deepseek-r1",
    "deepseek-r1-0528",
    "deepseek-v3",
    // Qwen
    "qwen-2.5-coder-32b",
    "qwen3-coder",
    "qwen3-coder-plus",
    "qwen3-coder-480b",
    "qwen3-max",
    // xAI
    "grok-3",
    "grok-3-mini",
    "grok-4",
    "grok-4-fast-reasoning",
    "grok-code-fast-1",
    // Kimi
    "kimi-k2",
    "kimi-k2-thinking",
    // Other providers
    "glm-4.5",
    "glm-4.6",
    "glm-4.7",
    "minimax-m2",
    "mistral-large",
    "mistral-7b-instruct",
    "devstral-small",
    "codestral-latest",
    "llama-3.3-70b-instruct",
    "llama-4-maverick",
    "llama-4-scout",
    "nova-pro",
];

fn public_model_id(name: &str) -> bool {
    const PROVIDERS: &[&str] = &[
        "openai/",
        "anthropic/",
        "google/",
        "meta-llama/",
        "deepseek/",
        "qwen/",
        "xai/",
        "mistralai/",
        "amazon.",
        "anthropic.",
    ];

    let id = PROVIDERS
        .iter()
        .find_map(|prefix| name.strip_prefix(prefix))
        .unwrap_or(name);
    PUBLIC_MODEL_IDS.contains(&id)
        || [8, 10].into_iter().any(|date_len| {
            let Some((base, date)) = id
                .len()
                .checked_sub(date_len)
                .and_then(|index| id.split_at_checked(index))
            else {
                return false;
            };
            let Some(base) = base.strip_suffix('-') else {
                return false;
            };
            PUBLIC_MODEL_IDS.contains(&base)
                && ccusage_core::cli::DateBound::parse(date)
                    .is_some_and(|date| (2023..=2030).contains(&date.day().parts().0))
        })
}

fn secret_slug(text: &str) -> bool {
    let secret_prefixes = [
        "sk-",
        "ghp_",
        "gho_",
        "github_pat_",
        "glpat-",
        "xoxb-",
        "xoxa-",
        "xoxp-",
        "xoxr-",
        "xoxs-",
        "akia",
    ];
    text.split('.')
        .any(|part| secret_prefixes.iter().any(|prefix| part.contains(prefix)))
        || text
            .as_bytes()
            .windows(36)
            .any(|candidate| std::str::from_utf8(candidate).is_ok_and(is_uuid))
}

pub fn is_uuid(value: &str) -> bool {
    value.len() == 36
        && value.bytes().enumerate().all(|(index, byte)| {
            if matches!(index, 8 | 13 | 18 | 23) {
                byte == b'-'
            } else {
                byte.is_ascii_hexdigit()
            }
        })
}

fn word_match(value: &str, token: &str) -> bool {
    value.match_indices(token).any(|(position, matched)| {
        let bytes = value.as_bytes();
        position
            .checked_sub(1)
            .is_none_or(|start| !bytes[start].is_ascii_alphanumeric())
            && bytes
                .get(position + matched.len())
                .is_none_or(|byte| !byte.is_ascii_alphanumeric())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn public_model_ids_use_exact_membership_with_optional_provider_and_date() {
        for model in [
            "o3-mini",
            "o4-mini",
            "gpt-4o",
            "OpenAI/gpt-5.4",
            "Google/gemma-3-27b-it",
            "meta-llama/Llama-3.3-70B-Instruct",
            "amazon.nova-pro",
            "anthropic.claude-sonnet-4-5",
            "qwen3-coder-plus",
            "deepseek-v3",
            "deepseek/DeepSeek-R1-0528",
            "qwen/Qwen3-Coder-480B-20250514",
            "gpt-4o-2024-02-29",
            "gpt-4o-20230101",
            "gpt-4o-2030-12-31",
            "anthropic/claude-sonnet-4-5-2026-01-01",
            "xai/grok-4-fast-reasoning",
            "mistralai/Mistral-7B-Instruct",
        ] {
            assert!(is_public_model(model), "{model}");
        }
        for alias in [
            "internal-client-model",
            "openai/internal-client-model",
            "gpt-internal-client-model",
            "claude-internal-client",
            "gpt-5.4-preview-internal",
            "gpt-5.4-7319",
            "gpt-5.4-sonnet-mini",
            "gpt-5.4-sonnet-mini-2026-01-01",
            "openai/gpt-5.4-2026-02-29",
            "gpt-5.4-20241301",
            "gpt-5.4-2026-04-31",
            "gpt-5.4-2022-12-31",
            "gpt-5.4-20310101",
            "gpt-5.4-20250101-20260101",
            "o3500",
            "qwen3-32bclient",
            "qwen3-a3b-internal",
            "gpt-5.4-12345678",
            "gpt-5..4",
            "gpt-",
            "untrusted/gpt-5.4",
            "openai/extra/gpt-5.4",
            "deepseek-v5",
            "qwenfiction",
            "/models/gpt-5.4",
        ] {
            assert!(!is_public_model(alias), "{alias}");
        }

        let blocked = BTreeSet::from(["pro".into()]);
        let mut labels = Names::new("custom-model", "a", &blocked, false);
        labels.prepare_models([("OpenAI/gpt-5.4", false), ("openai/gpt-5-pro", false)].into_iter());
        assert_eq!(labels.get("OpenAI/gpt-5.4"), "openai/gpt-5.4");
        assert_eq!(labels.get("openai/gpt-5-pro"), "custom-model-1");
    }
}
