use std::{
    borrow::Cow,
    collections::{HashMap, HashSet},
    sync::LazyLock,
};

use jiff::Timestamp;
use regex::{Regex, RegexSet};
use ring::digest::{SHA256, digest};
use serde_json::Value;

pub const SEARCH: &str = "поиск";
pub const READ: &str = "чтение";
pub const EDIT: &str = "правка";
pub const TERMINAL: &str = "терминал";
pub const OTHER: &str = "прочее";
const PLAN: &str = "планирование";
const SKILLS: &str = "скиллы";
const MCP: &str = "MCP";
const AGENTS: &str = "агенты";
const ATTACHMENT: &str = "[user attachment]";

type Fingerprint = [u8; 32];

#[derive(Clone)]
pub struct Event {
    pub time: Timestamp,
    pub kind: Kind,
}

#[derive(Clone)]
pub enum Kind {
    Prompt(Prompt),
    Tool {
        class: &'static str,
        mcp: Option<String>,
        id: Option<String>,
        content: Option<Fingerprint>,
    },
    Compaction(Option<String>),
}

#[derive(Clone)]
pub struct Prompt {
    pub canonical: bool,
    pub turn: Option<String>,
    pub content: Fingerprint,
    pub polite: bool,
    pub skills: Vec<String>,
    pub topics: Vec<usize>,
}

#[derive(Hash, PartialEq, Eq)]
pub enum EventKey<'a> {
    Prompt(Timestamp, &'a Fingerprint, bool),
    ToolId(&'a str),
    Tool(Timestamp, &'a Fingerprint),
    CompactionId(&'a str),
    Compaction(Timestamp),
}

impl Event {
    pub fn key(&self) -> EventKey<'_> {
        match &self.kind {
            Kind::Prompt(prompt) => EventKey::Prompt(self.time, &prompt.content, prompt.canonical),
            Kind::Tool { id: Some(id), .. } => EventKey::ToolId(id),
            Kind::Tool { content, .. } => EventKey::Tool(
                self.time,
                content.as_ref().expect("id-less tool fingerprint"),
            ),
            Kind::Compaction(Some(id)) => EventKey::CompactionId(id),
            Kind::Compaction(None) => EventKey::Compaction(self.time),
        }
    }

    pub fn replay_key(&self) -> EventKey<'_> {
        match &self.kind {
            Kind::Prompt(prompt) => EventKey::Prompt(self.time, &prompt.content, true),
            _ => self.key(),
        }
    }
}

pub fn text(value: &Value) -> Option<&str> {
    value.as_str().filter(|text| !text.trim().is_empty())
}

pub fn timestamp(value: &Value) -> Option<Timestamp> {
    text(value)?.parse().ok()
}

pub fn parse(record: &Value, turn: &mut Option<String>) -> Option<Kind> {
    let payload = &record["payload"];
    let payload_type = payload["type"].as_str();
    if record["type"] == "turn_context"
        || (record["type"] == "event_msg"
            && matches!(payload_type, Some("task_started" | "turn_started")))
    {
        *turn = text(&payload["turn_id"]).map(str::to_owned);
        return None;
    }
    let turn_id = text(&payload["turn_id"])
        .or_else(|| text(&record["turn_id"]))
        .or(turn.as_deref());

    match (record["type"].as_str(), payload_type) {
        (Some("response_item"), Some("message")) if payload["role"] == "user" => {
            let content = &payload["content"];
            let message = if let Some(parts) = content.as_array() {
                let content = parts
                    .iter()
                    .filter(|part| {
                        part["type"]
                            .as_str()
                            .is_none_or(|kind| matches!(kind, "text" | "input_text"))
                    })
                    .filter_map(|part| text(&part["text"]))
                    .collect::<Vec<_>>()
                    .join("\n");
                if content.trim().is_empty()
                    && parts.iter().any(|part| {
                        matches!(part["type"].as_str(), Some("input_image" | "input_file"))
                    })
                {
                    ATTACHMENT.to_owned()
                } else {
                    content
                }
            } else {
                text(content)?.to_owned()
            };
            prompt(&message, true, turn_id).map(Kind::Prompt)
        }
        (Some("event_msg"), Some("user_message")) => {
            prompt(text(&payload["message"])?, false, turn_id).map(Kind::Prompt)
        }
        (Some("response_item"), Some("function_call" | "custom_tool_call")) => {
            let name = text(&payload["name"])?;
            let arguments = payload.get("arguments").or_else(|| payload.get("input"));
            let (class, mcp) = tool(name, text(&payload["namespace"]), arguments);
            let id = text(&payload["call_id"]).map(str::to_owned);
            let content = id
                .is_none()
                .then(|| fingerprint(&serde_json::json!([name, arguments]).to_string()));
            Some(Kind::Tool {
                class,
                mcp,
                id,
                content,
            })
        }
        (Some("compacted"), _) | (Some("event_msg"), Some("context_compacted")) => {
            let id = text(&payload["compaction_response_id"])
                .or_else(|| text(&payload["response_id"]))
                .or_else(|| text(&payload["id"]))
                .map(str::to_owned);
            Some(Kind::Compaction(id))
        }
        _ => None,
    }
}

pub fn canonicalize(mut events: Vec<Event>) -> Vec<Event> {
    events.sort_by_key(|event| event.time);
    let mut canonical_times = HashMap::<Fingerprint, Vec<Timestamp>>::new();
    let mut canonical_exact_times = HashSet::new();
    let mut canonical_turns = HashSet::new();
    for event in &events {
        if let Kind::Prompt(prompt) = &event.kind
            && prompt.canonical
        {
            canonical_exact_times.insert(event.time);
            canonical_times
                .entry(prompt.content)
                .or_default()
                .push(event.time);
            if let Some(turn) = &prompt.turn {
                canonical_turns.insert(turn.clone());
            }
        }
    }
    let mut prompts = HashSet::new();
    let mut calls = HashSet::new();
    let mut compactions = HashSet::new();
    events.retain(|event| match &event.kind {
        Kind::Prompt(prompt) => {
            if !prompt.canonical
                && (prompt
                    .turn
                    .as_ref()
                    .is_some_and(|turn| canonical_turns.contains(turn))
                    || (prompt.turn.is_none() && canonical_exact_times.contains(&event.time))
                    || (prompt.turn.is_none()
                        && canonical_times.get(&prompt.content).is_some_and(|times| {
                            // The response item and user_message records can have
                            // slightly different timestamps in older transcripts.
                            let time = event.time.as_millisecond();
                            let start =
                                times.partition_point(|other| other.as_millisecond() < time - 1000);
                            times
                                .get(start)
                                .is_some_and(|other| other.as_millisecond() <= time + 1000)
                        })))
            {
                return false;
            }
            prompts.insert((prompt.content, prompt.turn.clone().ok_or(event.time)))
        }
        Kind::Tool { id, .. } => id.as_ref().is_none_or(|id| calls.insert(id.clone())),
        Kind::Compaction(id) => compactions.insert(id.clone().ok_or(event.time)),
    });
    events
}

fn fingerprint(text: &str) -> Fingerprint {
    digest(&SHA256, text.as_bytes())
        .as_ref()
        .try_into()
        .expect("SHA-256 length")
}

fn prompt(raw: &str, canonical: bool, turn: Option<&str>) -> Option<Prompt> {
    let cleaned = strip_wrappers(raw);
    let cleaned = cleaned.trim();
    if cleaned.is_empty() {
        return None;
    }
    let analysis = FENCES.replace_all(cleaned, " ");
    let skill_text = INLINE_CODE.replace_all(&analysis, " ");
    let skills = skill_text
        .match_indices('$')
        .filter_map(|(position, _)| {
            if position
                .checked_sub(1)
                .and_then(|i| skill_text.as_bytes().get(i))
                .is_some_and(|byte| {
                    byte.is_ascii_alphanumeric() || matches!(byte, b'_' | b'$' | b'\\')
                })
            {
                return None;
            }
            let rest = &skill_text[position + 1..];
            let end = rest
                .find(|ch: char| !ch.is_ascii_alphanumeric() && !matches!(ch, '-' | '_'))
                .unwrap_or(rest.len());
            let slug = &rest[..end];
            if rest.get(end..).is_some_and(|tail| {
                tail.starts_with(|ch: char| {
                    matches!(ch, '/' | '\\' | '=' | ':') || (!ch.is_ascii() && ch.is_alphanumeric())
                }) || tail
                    .strip_prefix('.')
                    .is_some_and(|tail| tail.starts_with(|ch: char| ch.is_ascii_alphanumeric()))
            }) {
                return None;
            }
            (slug.len() > 1
                && slug.bytes().any(|byte| byte.is_ascii_lowercase())
                && crate::privacy::is_slug(slug)
                && slug.starts_with(|ch: char| ch.is_ascii_alphabetic()))
            .then(|| slug.to_owned())
        })
        .collect();

    Some(Prompt {
        canonical,
        turn: turn.map(str::to_owned),
        content: fingerprint(cleaned),
        polite: POLITE.is_match(&analysis),
        skills,
        topics: TOPIC_PATTERNS.matches(&analysis).iter().collect(),
    })
}

fn strip_wrappers(raw: &str) -> String {
    let mut raw = raw.trim_start();
    if raw
        .to_ascii_lowercase()
        .starts_with("# agents.md instructions")
    {
        let lower = raw.to_ascii_lowercase();
        let Some(end) = lower.find("</instructions>") else {
            return String::new();
        };
        raw = &raw[end + "</instructions>".len()..];
    }
    let mut text = raw.to_owned();
    for tag in [
        "user_instructions",
        "developer_instructions",
        "environment_context",
        "system-reminder",
        "system_instructions",
        "instructions",
        "skill",
        "tool_output",
        "tool_result",
    ] {
        let open = format!("<{tag}");
        let close = format!("</{tag}>");
        loop {
            let lower = text.to_ascii_lowercase();
            let Some(start) = lower.match_indices(&open).find_map(|(position, prefix)| {
                lower
                    .as_bytes()
                    .get(position + prefix.len())
                    .is_some_and(|&byte| byte == b'>' || byte.is_ascii_whitespace())
                    .then_some(position)
            }) else {
                break;
            };
            let Some(end) = lower[start..].find(&close) else {
                text.truncate(start);
                break;
            };
            text.replace_range(start..start + end + close.len(), "");
        }
    }
    text
}

static FENCES: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?s)```.*?```").expect("fenced code regex"));
static INLINE_CODE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"``[^`\n]*``|`[^`\n]*`").expect("inline code regex"));
static POLITE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
    r"(?i)(?:^|[\s,!.?])(?:спасибо|спс|благодарю|круто|супер|отлично|огонь|молодец|класс|thanks|thank\s+you|thx|awesome|great\s+job)(?:$|[\s,!.?])"
).expect("politeness regex")
});

pub(super) const DOMAIN_TOPIC_COUNT: usize = 6;
pub(super) const TOPICS: [(&str, &str); 8] = [
    (
        "архитектура и контракты",
        r"\b(?:proto|protobuf|grpc|openapi|swagger|schema|contract|graphql|gateway|microservice)\b|архитектур|контракт|схем[ауы]|эндпоинт|микросервис|шлюз",
    ),
    (
        "рефакторинг и ревью",
        r"\b(?:refactor|review|cleanup|lint|simplify|decompose|tech\s*debt)\b|рефактор|ревью|почист|упрости|перепиш|декомпоз|линтер",
    ),
    (
        "инфраструктура и деплой",
        r"\b(?:k8s|kubernetes|helm|docker|kafka|redis|nginx|gradle|maven|ci/cd|jenkins|deploy|chart|terraform)\b|деплой|инфра|пайплайн|сборк|конфиг|контейнер|шардинг",
    ),
    (
        "планирование и спеки",
        r"\b(?:plan|spec|openspec|propose|brief|roadmap|adr|design\s*doc|brainstorm)\b|план|спек|бриф|проектир|декомпозиц",
    ),
    (
        "интерфейс и визуал",
        r"\b(?:frontend|react|vue|canvas|css|html|svg|animation|layout|responsive|web)\b|фронтенд|интерфейс|вёрстк|верстк|анимац|экран|кнопк|шрифт|визуал",
    ),
    (
        "производительность и нагрузка",
        r"\b(?:perf|performance|latency|throughput|highload|benchmark|profile|memory\s*leak|optimiz\w*)\b|производительн|нагрузк|оптимиз|ускор|утечк|профилир|задержк",
    ),
    // Background topics follow the six domain topics for tie-breaking.
    (
        "отладка и баги",
        r"\b(?:bug|fix|debug|error|exception|crash|stacktrace|broken|hotfix|troubleshoot)\b|баг|ошибк|почин|исправ|упал|не работает|сломал|дебаг|отладк",
    ),
    (
        "тестирование",
        r"\b(?:test|tests|unittest|pytest|junit|jest|vitest|e2e|mock|fixture|coverage|assert)\b|тест|фикстур|мок|покрыти|прогон",
    ),
];

static TOPIC_PATTERNS: LazyLock<RegexSet> = LazyLock::new(|| {
    regex::RegexSetBuilder::new(TOPICS.map(|(_, pattern)| pattern))
        .case_insensitive(true)
        .build()
        .expect("engineering topic regex set")
});

fn tool(
    name: &str,
    namespace: Option<&str>,
    arguments: Option<&Value>,
) -> (&'static str, Option<String>) {
    if let Some(slug) = name.strip_prefix("mcp__") {
        let server = slug
            .split_once("__")
            .and_then(|(server, _)| (!server.is_empty()).then(|| server.to_owned()));
        return (MCP, server);
    }
    let (qualified, name) = name
        .rsplit_once('.')
        .map_or((None, name), |(scope, name)| (Some(scope), name));
    let class = match name {
        "exec" | "exec_command" | "shell" | "shell_command" | "local_shell" | "terminal"
        | "unified_exec" | "run_command" => classify_exec(arguments),
        "rg" | "grep" | "find" | "glob" | "list_files" | "search" | "search_query"
        | "web_search" | "search_web" | "grep_search" | "find_by_name" => SEARCH,
        "read" | "read_file" | "read_resource" | "open" | "view_image" => READ,
        "list_mcp_resources" | "read_mcp_resource" => MCP,
        "apply_patch" | "edit" | "edit_file" | "write" | "write_file" => EDIT,
        "update_plan" | "plan" | "request_user_input" => PLAN,
        "skill" | "use_skill" => SKILLS,
        "wait" => classify_wait(qualified.or(namespace), arguments),
        "spawn_agent" | "wait_agent" | "send_message" | "send_input" | "followup_task"
        | "close_agent" | "resume_agent" | "list_agents" | "interrupt_agent" | "agent"
        | "subagent" | "task" | "invoke_subagent" => AGENTS,
        "write_stdin" | "sleep" => TERMINAL,
        _ => OTHER,
    };
    (class, None)
}

fn classify_wait(namespace: Option<&str>, arguments: Option<&Value>) -> &'static str {
    match namespace {
        Some("functions") => TERMINAL,
        Some("collaboration") => AGENTS,
        _ => {
            if let Some(args) = arguments.map(decode_arguments)
                && ["cell_id", "session_id"]
                    .iter()
                    .any(|key| args.get(key).is_some())
                && ["ids", "agent_id", "thread_id"]
                    .iter()
                    .all(|key| args.get(key).is_none())
            {
                TERMINAL
            } else {
                AGENTS
            }
        }
    }
}

fn decode_arguments(arguments: &Value) -> Cow<'_, Value> {
    arguments
        .as_str()
        .and_then(|raw| serde_json::from_str::<Value>(raw).ok())
        .map_or(Cow::Borrowed(arguments), Cow::Owned)
}

fn classify_exec(arguments: Option<&Value>) -> &'static str {
    let Some(args) = arguments.map(decode_arguments) else {
        return TERMINAL;
    };
    let command = args
        .get("cmd")
        .or_else(|| args.get("command"))
        .unwrap_or(args.as_ref());

    if let Some(items) = command.as_array() {
        let argv = items
            .iter()
            .map_while(Value::as_str)
            .map(|word| ShellToken::Word(Cow::Borrowed(word)));
        return command_class(argv, 0);
    }
    command
        .as_str()
        .map_or(TERMINAL, |text| text_command_class(text, 0))
}

enum ShellToken<'a> {
    Word(Cow<'a, str>),
    Sequence,
    Stop,
}

// Recognize words and control operators separately, so a quoted separator is
// never mistaken for the end of a leading cd command. This lexer does not run
// expansions, substitutions or commands.
static SHELL_TOKEN: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r#"(?xs)\A[\x20\t\r]* (?:
        (?P<sequence> && | ; )
        | (?P<stop> [|&<>()\n] )
        | (?P<word> (?: '[^']*' | "(?:\\.|[^"\\])*" | \\. | [^\s;&|<>()'"\\] )+ )
    )"#,
    )
    .expect("shell token regex")
});

fn text_command_class(text: &str, depth: u8) -> &'static str {
    let mut text = text.trim_start();
    let tokens = std::iter::from_fn(move || {
        let token = SHELL_TOKEN.captures(text)?;
        text = &text[token.get(0)?.end()..];
        if token.name("sequence").is_some() {
            text = text.trim_start();
            return Some(ShellToken::Sequence);
        }
        let Some(raw) = token.name("word").map(|word| word.as_str()) else {
            return Some(ShellToken::Stop);
        };
        if raw.starts_with('#') {
            return Some(ShellToken::Stop);
        }
        if raw.contains(['\'', '"', '\\']) {
            let [word]: [String; 1] = shlex::split(raw)?.try_into().ok()?;
            return Some(ShellToken::Word(Cow::Owned(word)));
        }
        Some(ShellToken::Word(Cow::Borrowed(raw)))
    });
    command_class(tokens, depth)
}

fn command_class<'a>(mut tokens: impl Iterator<Item = ShellToken<'a>>, depth: u8) -> &'static str {
    while let Some(ShellToken::Word(verb)) = tokens.next() {
        match verb.as_ref() {
            "env" | "/usr/bin/env" => {}
            assignment if is_assignment(assignment) => {}
            "cd" => {
                let mut path = tokens.next();
                if matches!(&path, Some(ShellToken::Word(word)) if word == "--") {
                    path = tokens.next();
                }
                if !matches!(path, Some(ShellToken::Word(_)))
                    || !matches!(tokens.next(), Some(ShellToken::Sequence))
                {
                    return TERMINAL;
                }
            }
            "bash" | "zsh" | "sh" | "/bin/bash" | "/bin/zsh" | "/bin/sh" => {
                if depth < 8
                    && matches!(tokens.next(), Some(ShellToken::Word(flag))
                        if matches!(flag.as_ref(), "-c" | "-lc" | "-ic" | "-lic"))
                    && let Some(ShellToken::Word(body)) = tokens.next()
                {
                    return text_command_class(&body, depth + 1);
                }
                return TERMINAL;
            }
            "rg" | "grep" | "find" | "fd" | "ag" | "ls" | "tree" => return SEARCH,
            "cat" | "head" | "tail" | "less" | "more" | "bat" | "nl" | "wc" => return READ,
            "sed" => return if sed_reads(tokens) { READ } else { TERMINAL },
            "apply_patch" => return EDIT,
            _ => return TERMINAL,
        }
    }
    TERMINAL
}

fn is_assignment(word: &str) -> bool {
    let Some((name, _)) = word.split_once('=') else {
        return false;
    };
    let mut bytes = name.bytes();
    bytes
        .next()
        .is_some_and(|byte| byte == b'_' || byte.is_ascii_alphabetic())
        && bytes.all(|byte| byte == b'_' || byte.is_ascii_alphanumeric())
}

fn sed_reads<'a>(mut tokens: impl Iterator<Item = ShellToken<'a>>) -> bool {
    while let Some(ShellToken::Word(option)) = tokens.next() {
        match option.as_ref() {
            "-e" | "-f" => {
                if !matches!(tokens.next(), Some(ShellToken::Word(_))) {
                    break;
                }
            }
            "--" => break,
            flag if flag.starts_with('-') => {
                let switches = &flag[1..];
                if switches.contains('n') && switches.bytes().all(|byte| b"nErsu".contains(&byte)) {
                    return true;
                }
            }
            _ => break,
        }
    }
    false
}
