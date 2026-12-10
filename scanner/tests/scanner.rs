use std::{
    fs,
    path::PathBuf,
    process::{Command, Output},
};

use serde_json::{Value, json};
use tempfile::TempDir;

const NOW: &str = "2026-01-02T12:00:00Z";

struct Fixture(TempDir);

impl Fixture {
    fn new() -> Self {
        Self(tempfile::tempdir().unwrap())
    }

    fn dir(&self, name: &str) -> PathBuf {
        let path = self.0.path().join(name);
        fs::create_dir_all(&path).unwrap();
        path
    }

    fn write(&self, path: &str, records: &[Value]) {
        let path = self.0.path().join(path);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let data: String = records.iter().map(|record| format!("{record}\n")).collect();
        fs::write(path, data).unwrap();
    }

    fn command(&self) -> Command {
        let mut cmd = Command::new(env!("CARGO_BIN_EXE_viberecap-scanner"));
        cmd.env("HOME", self.dir("home"))
            .env("USERPROFILE", self.dir("home"))
            .env("CODEX_HOME", self.dir("codex"))
            .env("CLAUDE_CONFIG_DIR", self.dir("claude"))
            .env("OPENCODE_DATA_DIR", self.dir("opencode"))
            .env("PI_AGENT_DIR", self.dir("pi"))
            .env_remove("CCUSAGE_MODEL_ALIASES")
            .env("XDG_CONFIG_HOME", self.dir("config"))
            .env("XDG_DATA_HOME", self.dir("data"))
            .env("XDG_CACHE_HOME", self.dir("cache"))
            .args(["--now", NOW, "--timezone", "UTC"])
            .current_dir(self.0.path());
        cmd
    }

    fn output(&self, args: &[&str]) -> Output {
        self.command().args(args).output().unwrap()
    }

    fn run(&self, args: &[&str]) -> Value {
        let output = self.output(args);
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
        assert!(!self.0.path().join("output").exists());
        serde_json::from_slice(&output.stdout).unwrap()
    }

    fn claude(&self, tokens: u64) {
        self.write(
            "claude/projects/project/claude-native.jsonl",
            &[json!({
                "timestamp": "2026-01-01T00:20:00Z",
                "sessionId": "claude-native",
                "requestId": "request-claude",
                "message": {
                    "id": "message-claude",
                    "model": "claude-sonnet-4-5",
                    "usage": { "input_tokens": tokens, "output_tokens": 0 }
                }
            })],
        );
    }

    fn opencode(&self) {
        let db = sqlite::open(self.dir("opencode").join("opencode.db")).unwrap();
        db.execute("CREATE TABLE session_message (id TEXT PRIMARY KEY, session_id TEXT, type TEXT, seq INTEGER, time_created INTEGER, data TEXT)").unwrap();
        let created = 1_767_225_600_000_i64; // 2026-01-01 00:00:00 UTC
        for (id, session, model, provider, tokens, content) in [
            (
                "mirror",
                "ses-mirror",
                "claude-sonnet-4-5",
                "claude-agent",
                60,
                json!([
                    {"type": "text", "text": "example", "native": {"sessionID": "claude-native", "messageID": "message-claude"}}
                ]),
            ),
            (
                "native",
                "ses-native",
                "gemini-2.5-pro",
                "google",
                40,
                json!([]),
            ),
        ] {
            let payload = json!({
                "time": { "created": created },
                "model": { "id": model, "providerID": provider },
                "content": content,
                "tokens": { "input": tokens, "output": 0 },
                "cost": 0
            })
            .to_string();
            let mut insert = db
                .prepare("INSERT INTO session_message VALUES (?1, ?2, 'assistant', 1, ?3, ?4)")
                .unwrap();
            insert.bind((1, id)).unwrap();
            insert.bind((2, session)).unwrap();
            insert.bind((3, created)).unwrap();
            insert.bind((4, payload.as_str())).unwrap();
            insert.next().unwrap();
        }
    }
}

fn token_count(timestamp: &str, model: &str, input: u64, cached: u64) -> Value {
    json!({
        "timestamp": timestamp, "type": "event_msg",
        "payload": {
            "type": "token_count",
            "info": {
                "model": model,
                "last_token_usage": {
                    "input_tokens": input, "cached_input_tokens": cached, "output_tokens": 0,
                    "reasoning_output_tokens": 0, "total_tokens": input
                }
            }
        }
    })
}

fn input_only_model(model: &str, tokens: u64) -> Value {
    json!({
        "model": model, "tokens": tokens, "inputTokens": tokens, "outputTokens": 0,
        "cacheCreationTokens": 0, "cacheReadTokens": 0, "breakdownInconsistent": false
    })
}

fn fixture_envelope(name: &str) -> Value {
    let golden = match name {
        "mixed" => include_str!("fixtures/mixed-envelope.json"),
        "usage-only" => include_str!("fixtures/usage-only-envelope.json"),
        _ => panic!("unknown golden fixture"),
    };
    serde_json::from_str(golden).unwrap()
}

fn normalize_generation(envelope: &mut Value) {
    let id = envelope["stats"]["generationId"].as_str().unwrap();
    assert_eq!(id.len(), 24);
    assert!(id.bytes().all(|byte| byte.is_ascii_hexdigit()));
    assert_eq!(id, envelope["blocklist"]["generationId"]);
    envelope["stats"]["generationId"] = Value::Null;
    envelope["blocklist"]["generationId"] = Value::Null;
}

#[test]
fn usage_only_matches_the_60_token_envelope() {
    let fixture = Fixture::new();
    fixture.claude(60);
    let mut observed = fixture.run(&["--source", "claude", "--period", "all"]);
    let mut golden = fixture_envelope("usage-only");
    normalize_generation(&mut observed);
    normalize_generation(&mut golden);
    assert_eq!(observed, golden);
}

#[test]
fn mixed_usage_is_200_tokens_and_counts_only_three_sessions() {
    let fixture = Fixture::new();
    fixture.claude(60);
    fixture.opencode();
    fixture.write(
        "codex/sessions/codex.jsonl",
        &[
            meta(
                "2025-12-31T22:00:00Z",
                "codex-oracle",
                "/tmp/secret-alpha",
                "main",
            ),
            token_count("2025-12-31T22:20:00Z", "gpt-5.4", 100, 80),
        ],
    );
    let observed = fixture.run(&[
        "--source",
        "codex,claude",
        "--source",
        "opencode",
        "--period",
        "all",
        "--no-enrich",
    ]);
    let golden = fixture_envelope("mixed");
    for key in [
        "schemaVersion",
        "generatedAt",
        "timezone",
        "period",
        "sources",
        "usage",
        "diagnostics",
    ] {
        assert_eq!(observed["stats"][key], golden["stats"][key], "{key}");
    }
    assert_eq!(observed["stats"]["codexBehavior"]["status"], "disabled");
    let single = fixture.run(&["--source", "opencode", "--period", "all"]);
    assert_eq!(single["stats"]["usage"]["totalTokens"], 100);
    assert_eq!(single["stats"]["usage"]["reportedSessions"], 2);
}

#[test]
fn cli_validates_paths_and_arguments_without_echoing_private_values() {
    let fixture = Fixture::new();
    fixture.dir("nested/sessions");
    fixture.dir("nested/archived_sessions");
    fixture.write("not-a-directory", &[]);
    for (args, code) in [
        (&["--exclude-cwd"][..], 2),
        (&["--source", "made-up"], 2),
        (&["--period", "2026-01"], 2),
        (&["--period", "0000"], 2),
        (&["--timezone", "Invalid/Secret"], 2),
        (&["--now=2026-01-02T12:00Z"], 2),
        (&["--codex-home", "x", "--sessions-dir", "y"], 2),
        (&["--sessions-dir", "bad,secret"], 2),
        (&["--sessions-dir", "nested"], 2),
        (
            &[
                "--sessions-dir",
                "nested/sessions",
                "--extra-sessions-dir",
                "nested/archived_sessions",
            ],
            2,
        ),
        (
            &[
                "--codex-home",
                "nested",
                "--extra-sessions-dir",
                "nested/sessions",
            ],
            2,
        ),
        (&["--source", "claude", "--codex-home", "nested"], 2),
        (&["--codex-home", "not-a-directory"], 2),
        (&["--codex-home", "missing"], 2),
    ] {
        // Supply defaults only for flags not overridden by the case.
        let mut cmd = fixture.command();
        if args
            .iter()
            .any(|arg| arg.starts_with("--now") || *arg == "--timezone")
        {
            cmd = Command::new(env!("CARGO_BIN_EXE_viberecap-scanner"));
        }
        let out = cmd.args(args).output().unwrap();
        assert_eq!(
            out.status.code(),
            Some(code),
            "{args:?}: {}",
            String::from_utf8_lossy(&out.stderr)
        );
        assert!(out.stdout.is_empty());
        let stderr = String::from_utf8(out.stderr).unwrap();
        let tag = match args[0] {
            "--sessions-dir" => "invalid_path",
            "--codex-home" if args[2..].contains(&"--sessions-dir") => "invalid_args",
            "--codex-home" => "invalid_path",
            _ => "invalid_args",
        };
        assert!(
            stderr.starts_with(&format!("VIBERECAP_ERR:{tag}\n")),
            "{stderr}"
        );
        assert!(!stderr.contains("secret") && !stderr.contains("Secret"));
        assert!(!fixture.0.path().join("output").exists());
    }
}

#[test]
fn windows_use_local_days_and_auto_uses_previous_year_only_in_january_or_february() {
    let fixture = Fixture::new();
    fixture.write(
        "codex/long.jsonl",
        &[
            token_count("2025-01-01T06:00:00Z", "old", 11, 0),
            token_count("2026-01-01T06:00:00Z", "model-a", 30, 5),
            token_count("2026-01-01T08:00:00Z", "model-b", 90, 0),
        ],
    );
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_viberecap-scanner"));
    cmd.env("CODEX_HOME", fixture.dir("codex")).args([
        "--timezone",
        "America/Los_Angeles",
        "--now",
        NOW,
        "--no-enrich",
    ]);
    let output = cmd.output().unwrap();
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let observed: Value = serde_json::from_slice(&output.stdout).unwrap();
    let period = &observed["stats"]["period"];
    assert_eq!(period["mode"], "auto");
    assert_eq!(period["year"], 2025);
    assert_eq!(
        observed["stats"]["usage"]["days"],
        json!([{
            "date": "2025-12-31", "tokens": 30, "inputTokens": 25, "outputTokens": 0,
            "cacheCreationTokens": 0, "cacheReadTokens": 5, "breakdownInconsistent": false
        }])
    );
    let empty = fixture.run(&["--period", "2024", "--no-enrich"]);
    assert_eq!(empty["stats"]["period"]["empty"], true);
    assert_eq!(empty["stats"]["period"]["spanDays"], 0);
    assert_eq!(empty["stats"]["usage"]["cacheHitRatePct"], Value::Null);
    let recent = fixture.run(&["--period", "last-365d", "--no-enrich"]);
    assert_eq!(recent["stats"]["period"]["startDate"], "2025-01-03");
    assert_eq!(recent["stats"]["period"]["endDate"], "2026-01-02");
    assert_eq!(recent["stats"]["usage"]["totalTokens"], 120);
}

fn meta(time: &str, id: &str, cwd: &str, branch: &str) -> Value {
    json!({
        "timestamp": time, "type": "session_meta",
        "payload": { "id": id, "timestamp": time, "cwd": cwd, "git": { "branch": branch } }
    })
}

fn event(time: &str, payload: Value) -> Value {
    json!({ "timestamp": time, "type": "response_item", "payload": payload })
}

fn prompt(time: &str, text: &str) -> Value {
    event(
        time,
        json!({
            "type": "message", "role": "user", "content": [{ "type": "input_text", "text": text }]
        }),
    )
}

fn call(time: &str, name: &str, id: &str, cmd: &str) -> Value {
    event(
        time,
        json!({
            "type": "function_call", "name": name, "call_id": id,
            "arguments": json!({ "cmd": cmd }).to_string(),
        }),
    )
}

#[test]
fn mixed_envelope_matches_approved_golden_with_enrichment() {
    let fixture = Fixture::new();
    fixture.claude(60);
    fixture.opencode();
    fixture.write(
        "codex/sessions/2025/12/31/usage.jsonl",
        &[
            meta(
                "2025-12-31T22:00:00Z",
                "codex-private-id",
                "/Users/person/workspace/secret-alpha",
                "feature/secret-alpha",
            ),
            prompt("2025-12-31T22:00:00Z", "Please try $recap"),
            json!({
                "timestamp": "2025-12-31T22:00:00.109Z", "type": "event_msg",
                "payload": { "type": "user_message", "message": "Please try $recap" }
            }),
            call(
                "2025-12-31T22:03:00Z",
                "exec_command",
                "call-search",
                "rg canary /tmp/private",
            ),
            event(
                "2025-12-31T22:08:00Z",
                json!({
                    "type": "custom_tool_call", "name": "apply_patch", "call_id": "call-edit",
                    "input": "private payload"
                }),
            ),
            prompt("2025-12-31T22:15:00Z", "Спасибо"),
            call(
                "2025-12-31T22:20:00Z",
                "mcp__context7__lookup",
                "call-mcp",
                "",
            ),
            call(
                "2025-12-31T22:25:00Z",
                "exec",
                "call-shell",
                "cargo --version",
            ),
            call(
                "2025-12-31T22:26:00Z",
                "exec",
                "call-shell",
                "cargo --version",
            ),
            token_count("2025-12-31T22:28:00Z", "gpt-5.4", 100, 80),
            call(
                "2025-12-31T22:30:00Z",
                "exec_command",
                "call-shell-2",
                "echo private",
            ),
        ],
    );
    let mut observed = fixture.run(&["--source", "codex,claude,opencode", "--period", "all"]);
    let mut golden = fixture_envelope("mixed");
    normalize_generation(&mut observed);
    normalize_generation(&mut golden);
    assert_eq!(observed, golden);
}

fn compress(fixture: &Fixture, path: &str, records: &[Value]) {
    let path = fixture.0.path().join(path);
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    let input: String = records.iter().map(|record| format!("{record}\n")).collect();
    let bytes = zstd::stream::encode_all(input.as_bytes(), 0).unwrap();
    fs::write(path, bytes).unwrap();
}

#[test]
fn archived_and_compressed_copies_share_usage_scope_and_plain_files_take_precedence() {
    let fixture = Fixture::new();
    let records = [
        meta("2026-01-01T01:00:00Z", "one", "/home/user/demo-one", "main"),
        prompt("2026-01-01T01:00:00Z", "Original"),
        call("2026-01-01T01:01:00Z", "exec", "call-one", "cat file"),
        token_count("2026-01-01T01:12:00Z", "model-a", 10, 0),
    ];
    let copy = [
        meta(
            "2026-01-01T01:00:00Z",
            "one",
            "/home/user/wrong-copy",
            "main",
        ),
        call("2026-01-01T01:01:00Z", "exec", "wrong-id", "find file"),
        token_count("2026-01-01T01:12:00Z", "wrong-model", 1000, 0),
    ];
    fixture.write("codex/sessions/deep/one.jsonl", &records);
    fixture.write("codex/archived_sessions/deep/one.jsonl", &copy);
    compress(&fixture, "codex/sessions/deep/one.jsonl.zst", &copy);
    compress(&fixture, "codex/archived_sessions/one.jsonl.zst", &records);
    compress(
        &fixture,
        "codex/archived_sessions/two.jsonl.zst",
        &[
            meta("2026-01-01T02:00:00Z", "two", "/home/user/demo-two", "main"),
            call("2026-01-01T02:10:00Z", "exec", "call-two", "sed -n 1p file"),
            token_count("2026-01-01T02:20:00Z", "model-a", 20, 0),
        ],
    );
    let observed = fixture.run(&["--period", "2026"]);
    let behavior = &observed["stats"]["codexBehavior"];
    assert_eq!(behavior["status"], "complete");
    assert_eq!(behavior["observedFiles"], 2);
    assert_eq!(behavior["observedSessions"], 2);
    assert_eq!(behavior["totalToolCalls"], 2);
    assert_eq!(
        behavior["toolClassCounts"],
        json!([{ "toolClass": "чтение", "calls": 2, "sessions": 2 }])
    );
    assert_eq!(observed["stats"]["usage"]["totalTokens"], 30);
    assert_eq!(
        observed["blocklist"]["projectTokens"],
        json!(["demo-one", "demo-two"])
    );
}

#[test]
fn fork_removes_inherited_events_and_preserves_new_calls_and_real_starts() {
    let fixture = Fixture::new();
    let inherited_prompt = prompt("2025-12-31T22:01:00Z", "Try $readable");
    let inherited_call = call("2025-12-31T22:04:00Z", "exec", "parent-call", "rg hello");
    fixture.write(
        "codex/archived_sessions/parent.jsonl",
        &[
            meta("2025-12-31T22:00:00Z", "parent", "/tmp/project-b", "main"),
            inherited_prompt.clone(),
            inherited_call.clone(),
        ],
    );
    let mut fork = meta("2026-01-01T04:00:00Z", "child", "/tmp/project-a", "main");
    fork["payload"]["forked_from_id"] = json!("parent");
    fixture.write(
        "codex/sessions/child.jsonl",
        &[
            fork,
            inherited_prompt,
            inherited_call,
            prompt("2026-01-01T04:10:00Z", "Thank you"),
            call("2026-01-01T04:14:00Z", "exec", "", "sed -i substitute file"),
            call("2026-01-01T04:14:01Z", "exec", "", "cat file"),
            call("2027-01-01T04:14:02Z", "exec", "outside", "find file"),
        ],
    );
    let observed = fixture.run(&["--period", "2026"]);
    let behavior = &observed["stats"]["codexBehavior"];
    assert_eq!(observed["stats"]["period"]["empty"], true);
    assert_eq!(behavior["status"], "complete");
    assert_eq!(behavior["observedFiles"], 1);
    assert_eq!(behavior["observedSessions"], 1);
    assert_eq!(behavior["humanPromptsCount"], 1);
    assert_eq!(behavior["toolCallsWithoutCallId"], 2);
    assert_eq!(behavior["totalToolCalls"], 2);
    assert_eq!(behavior["hourlyStarts24"][4], 1);
    assert_eq!(behavior["hourlyStarts24"][22], 0);
    assert_eq!(behavior["firstMoveClass"], "терминал");
    assert_eq!(behavior["signaturePairTo"], "чтение");

    let both = fixture.run(&["--period", "last-365d"]);
    let behavior = &both["stats"]["codexBehavior"];
    assert_eq!(behavior["observedSessions"], 2);
    assert_eq!(behavior["humanPromptsCount"], 2);
    assert_eq!(behavior["totalToolCalls"], 3);
    assert_eq!(behavior["hourlyStarts24"][22], 1);
    assert_eq!(behavior["hourlyStarts24"][4], 1);

    let parent = fixture.dir("codex/archived_sessions").join("parent.jsonl");
    fs::remove_file(parent).unwrap();
    let observed = fixture.run(&["--period", "2026"]);
    assert_eq!(observed["stats"]["codexBehavior"]["status"], "partial");
}

#[test]
fn sanitizes_dynamic_names_before_they_reach_stats_or_allowlists() {
    let fixture = Fixture::new();
    fixture.write("codex/sessions/canary.jsonl", &[
        meta("2026-01-01T01:00:00Z", "internal-session-id", "/Users/private-user/Workspace/Treasury", "feature/Private-Model"),
        prompt("2026-01-01T01:01:00Z", "<environment_context>Fake $wrapper-secret</environment_context>Try $Treasury and $safe-slug"),
        prompt("2026-01-01T01:02:00Z", "# AGENTS.md instructions\n<INSTRUCTIONS>$hidden-secret</INSTRUCTIONS>"),
        prompt("2026-01-01T01:03:00Z", "<tool_output>$fake-tool</tool_output>"),
        event("2026-01-01T01:04:00Z", json!({ "type": "function_call_output", "output": "$fake-output" })),
        call("2026-01-01T01:05:00Z", "mcp__treasury__tool", "mcp-private", ""),
        call("2026-01-01T01:06:00Z", "mcp__sk-superprivatekey123__tool", "mcp-secret", ""),
        call("2026-01-01T01:07:00Z", "mcp__safe-server__tool", "mcp-safe", ""),
        token_count("2026-01-01T01:08:00Z", "Private-Model", 10, 0),
        token_count("2026-01-01T01:09:00Z", "sk-do-not-leak-this", 20, 0),
        token_count("2026-01-01T01:10:00Z", "/Users/private-user/not-a-model", 30, 0),
        token_count("2026-01-01T01:11:00Z", "gpt-5", 40, 0),
    ]);
    let observed = fixture.run(&["--period", "2026"]);
    let stats = &observed["stats"];
    let behavior = &stats["codexBehavior"];
    let blocklist = &observed["blocklist"];
    assert_eq!(stats["usage"]["totalTokens"], 100);
    assert_eq!(
        blocklist["projectTokens"],
        json!(["private-model", "treasury"])
    );
    assert_eq!(
        blocklist["allowedSkillNames"],
        json!(["private-skill-1", "safe-slug"])
    );
    assert_eq!(
        blocklist["allowedMcpNames"],
        json!(["private-mcp-1", "private-mcp-2", "safe-server"])
    );
    assert_eq!(
        blocklist["allowedModelNames"],
        json!([
            "custom-model-1",
            "custom-model-2",
            "custom-model-3",
            "gpt-5"
        ])
    );
    assert_eq!(behavior["humanPromptsCount"], 1);
    assert_eq!(behavior["totalToolCalls"], 3);
    assert_eq!(behavior["topSkills"][0]["mentions"], 1);
    for secret in [
        "/Users",
        "private-user",
        "internal-session-id",
        "treasury",
        "private-model",
        "superprivatekey",
        "do-not-leak",
        "hidden-secret",
        "wrapper-secret",
        "fake-tool",
        "fake-output",
    ] {
        assert!(
            !stats.to_string().to_lowercase().contains(secret),
            "{secret}"
        );
        for allowed in ["allowedModelNames", "allowedSkillNames", "allowedMcpNames"] {
            assert!(
                !blocklist[allowed]
                    .to_string()
                    .to_lowercase()
                    .contains(secret),
                "{secret}"
            );
        }
    }

    let disabled = fixture.run(&["--period", "2026", "--no-enrich"]);
    assert_eq!(disabled["stats"]["codexBehavior"]["status"], "disabled");
    assert_eq!(
        disabled["stats"]["codexBehavior"]["totalToolCalls"],
        Value::Null
    );
    assert_eq!(
        disabled["blocklist"]["projectTokens"],
        blocklist["projectTokens"]
    );
    assert_eq!(
        disabled["blocklist"]["allowedModelNames"],
        blocklist["allowedModelNames"]
    );
}

#[test]
fn explicit_root_replaces_inherited_home_and_extra_roots_append_once() {
    let fixture = Fixture::new();
    for (directory, model, tokens) in [
        ("codex", "ignored", 100),
        ("explicit", "model-a", 10),
        ("extra", "model-b", 20),
    ] {
        fixture.write(
            &format!("{directory}/rollout.jsonl"),
            &[
                meta(
                    "2026-01-01T00:00:00Z",
                    model,
                    &format!("/tmp/{directory}"),
                    "main",
                ),
                token_count("2026-01-01T00:10:00Z", model, tokens, 0),
            ],
        );
    }
    let observed = fixture.run(&[
        "--period",
        "2026",
        "--sessions-dir",
        "explicit",
        "--sessions-dir",
        "./explicit",
        "--extra-sessions-dir",
        "extra",
    ]);
    assert_eq!(observed["stats"]["usage"]["totalTokens"], 30);
    assert_eq!(observed["stats"]["codexBehavior"]["observedFiles"], 2);
    assert_eq!(
        observed["blocklist"]["projectTokens"],
        json!(["explicit", "extra"])
    );
}

#[test]
fn qwen_session_window_keeps_last_activity_semantics_and_model_extras() {
    let fixture = Fixture::new();
    fixture.write(
        "qwen/projects/test/chats/chat.jsonl",
        &[
            json!({
                "type": "assistant", "model": "qwen3-coder-plus",
                "timestamp": "2026-01-02T23:30:00Z", "sessionId": "session-qwen",
                "usageMetadata": {
                    "promptTokenCount": 100, "candidatesTokenCount": 50,
                    "thoughtsTokenCount": 10, "cachedContentTokenCount": 5, "totalTokenCount": 160
                }
            }),
            json!({
                "type": "assistant", "model": "qwen3-coder-plus",
                "timestamp": "2026-01-03T00:30:00Z", "sessionId": "session-qwen",
                "usageMetadata": { "promptTokenCount": 20, "candidatesTokenCount": 3 }
            }),
        ],
    );
    let output = fixture
        .command()
        .env("QWEN_DATA_DIR", fixture.dir("qwen"))
        .args(["--source", "qwen", "--period", "last-365d"])
        .output()
        .unwrap();
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let observed: Value = serde_json::from_slice(&output.stdout).unwrap();
    let usage = &observed["stats"]["usage"];
    assert_eq!(usage["totalTokens"], 160);
    assert_eq!(usage["inputTokens"], 95);
    assert_eq!(usage["outputTokens"], 50);
    assert_eq!(
        usage["models"],
        json!([{
            "model": "qwen3-coder-plus", "tokens": 160, "inputTokens": 95, "outputTokens": 50,
            "cacheCreationTokens": 0, "cacheReadTokens": 5, "breakdownInconsistent": false
        }])
    );
    assert_eq!(usage["reportedSessions"], 0);
    assert_eq!(usage["reasoningOutputTokens"], Value::Null);
}

#[test]
fn unavailable_and_outside_period_starts_have_distinct_coverage() {
    let fixture = Fixture::new();
    let empty = fixture.run(&["--period", "all"]);
    assert_eq!(empty["stats"]["period"]["startDate"], "2026-01-02");
    assert_eq!(empty["stats"]["period"]["endDate"], "2026-01-02");
    assert_eq!(empty["stats"]["codexBehavior"]["status"], "unavailable");
    assert_eq!(
        empty["stats"]["codexBehavior"]["hourlyStarts24"],
        Value::Null
    );

    fixture.write(
        "codex/usage.jsonl",
        &[
            meta(
                "2025-12-31T01:00:00Z",
                "early-thread",
                "/tmp/early-project",
                "main",
            ),
            call("2026-01-01T07:00:00Z", "exec", "call-one", "cat file"),
            token_count("2026-01-01T07:30:00Z", "model-a", 40, 0),
        ],
    );
    let after_start = fixture.run(&["--period", "2026"]);
    let stats = &after_start["stats"];
    assert_eq!(stats["usage"]["reasoningOutputTokens"], 0);
    assert_eq!(stats["codexBehavior"]["observedSessions"], 1);
    assert_eq!(
        stats["codexBehavior"]["hourlyStarts24"],
        json!([0; 24].to_vec())
    );
    assert_eq!(stats["codexBehavior"]["totalToolCalls"], 1);
}

#[test]
fn rejects_tokens_outside_js_safe_integer_range_without_stdout() {
    let fixture = Fixture::new();
    fixture.claude(1 << 53);
    let output = fixture.output(&["--source", "claude", "--period", "all"]);
    assert_eq!(output.status.code(), Some(1));
    assert!(output.stdout.is_empty());
    assert!(
        String::from_utf8_lossy(&output.stderr).starts_with("VIBERECAP_ERR:safe_int_overflow\n")
    );
}

#[test]
fn late_metadata_protects_model_names_even_when_enrichment_is_disabled() {
    let fixture = Fixture::new();
    fixture.write(
        "codex/rollout.jsonl",
        &[
            token_count("2026-01-01T07:30:00Z", "late-canary", 10, 0),
            meta(
                "2026-01-01T07:30:00Z",
                "private-thread",
                "/tmp/late-canary",
                "main",
            ),
            token_count("2026-01-01T07:31:00Z", "private-thread", 20, 0),
        ],
    );
    let observed = fixture.run(&["--period", "2026", "--no-enrich"]);
    assert_eq!(
        observed["blocklist"]["projectTokens"],
        json!(["late-canary"])
    );
    assert_eq!(
        observed["blocklist"]["allowedModelNames"],
        json!(["custom-model-1", "custom-model-2"])
    );
    assert_eq!(observed["stats"]["usage"]["totalTokens"], 30);
}

#[test]
fn canonical_messages_win_over_different_legacy_payloads_in_the_same_turn() {
    let fixture = Fixture::new();
    fixture.write("codex/rollout.jsonl", &[
        meta("2026-01-01T10:00:00Z", "thread", "/tmp/report-project", "main"),
        json!({"timestamp": "2026-01-01T10:00:00Z", "type": "turn_context", "payload": {"turn_id": "t1"}}),
        json!({"timestamp": "2026-01-01T10:01:00Z", "type": "event_msg", "payload": {
            "type": "user_message", "message": "Legacy representation with $legacy-skill"
        }}),
        prompt("2026-01-01T10:01:00.100Z", "Try $canonical-skill"),
        json!({"timestamp": "2026-01-01T10:02:00Z", "type": "turn_context", "payload": {"turn_id": "t2"}}),
        json!({"timestamp": "2026-01-01T10:03:00Z", "type": "event_msg", "payload": {
            "type": "user_message", "message": "Спасибо"
        }}),
        json!({"timestamp": "2026-01-01T10:04:00Z", "type": "compacted", "payload": {
            "compaction_response_id": "compaction-one"
        }}),
        json!({"timestamp": "2026-01-01T10:04:00.100Z", "type": "event_msg", "payload": {
            "type": "context_compacted", "response_id": "compaction-one"
        }}),
    ]);
    let observed = fixture.run(&["--period", "2026"]);
    let behavior = &observed["stats"]["codexBehavior"];
    assert_eq!(behavior["humanPromptsCount"], 2);
    assert_eq!(behavior["politenessCount"], 1);
    assert_eq!(behavior["compactionsCount"], 1);
    assert_eq!(
        observed["blocklist"]["allowedSkillNames"],
        json!(["canonical-skill"])
    );
}

#[test]
fn unreadable_metadata_fails_closed_for_dynamic_labels_without_losing_usage() {
    let fixture = Fixture::new();
    fixture.write(
        "codex/sessions/known.jsonl",
        &[
            meta(
                "2026-01-01T10:00:00Z",
                "thread",
                "/tmp/report-project",
                "main",
            ),
            token_count("2026-01-01T10:01:00Z", "otherwise-safe", 20, 0),
        ],
    );
    let archive = fixture.dir("codex/archived_sessions");
    fs::write(archive.join("private-archive.jsonl.zst"), b"not zstd").unwrap();

    for args in [
        &["--period", "2026"][..],
        &["--period", "2026", "--no-enrich"],
    ] {
        let output = fixture.output(args);
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
        assert!(!String::from_utf8_lossy(&output.stderr).contains("private-archive"));
        let observed: Value = serde_json::from_slice(&output.stdout).unwrap();
        assert_eq!(observed["stats"]["usage"]["totalTokens"], 20);
        assert_eq!(
            observed["stats"]["usage"]["reasoningOutputTokens"],
            Value::Null
        );
        assert_eq!(
            observed["blocklist"]["allowedModelNames"],
            json!(["custom-model-1"])
        );
    }
}

#[test]
fn pi_project_names_are_blocklisted_before_model_mcp_and_skill_sanitization() {
    let fixture = Fixture::new();
    fixture.write("pi/pi-canary/agent_pi-thread.jsonl", &[
        json!({"type": "session", "id": "pi-thread", "timestamp": "2026-01-01T00:00:00Z"}),
        json!({
            "type": "message", "timestamp": "2026-01-01T01:00:00Z",
            "message": {"role": "assistant", "model": "pi-canary", "usage": {"input": 9, "output": 1}}
        }),
    ]);
    let pi = fixture.run(&["--source", "pi", "--period", "2026"]);
    assert_eq!(pi["blocklist"]["projectTokens"], json!(["pi-canary"]));
    assert_eq!(
        pi["stats"]["usage"]["models"],
        json!([{
            "model": "custom-model-1", "tokens": 10, "inputTokens": 9, "outputTokens": 1,
            "cacheCreationTokens": 0, "cacheReadTokens": 0, "breakdownInconsistent": false
        }])
    );
    assert_eq!(
        pi["blocklist"]["allowedModelNames"],
        json!(["custom-model-1"])
    );

    fixture.write(
        "codex/sample.jsonl",
        &[
            meta(
                "2026-01-01T04:00:00Z",
                "mixed-thread",
                "/tmp/codex-canary",
                "main",
            ),
            prompt("2026-01-01T04:01:00Z", "Use $pi-canary"),
            call(
                "2026-01-01T04:02:00Z",
                "mcp__pi-canary__lookup",
                "lookup",
                "",
            ),
            token_count("2026-01-01T04:03:00Z", "gpt-5", 20, 0),
        ],
    );
    let mixed = fixture.run(&["--source", "codex,pi", "--period", "2026"]);
    assert_eq!(
        mixed["blocklist"]["projectTokens"],
        json!(["codex-canary", "pi-canary"])
    );
    assert_eq!(mixed["stats"]["usage"]["totalTokens"], 30);
    assert_eq!(
        mixed["blocklist"]["allowedModelNames"],
        json!(["custom-model-1", "gpt-5"])
    );
    assert_eq!(
        mixed["blocklist"]["allowedSkillNames"],
        json!(["private-skill-1"])
    );
    assert_eq!(
        mixed["blocklist"]["allowedMcpNames"],
        json!(["private-mcp-1"])
    );
    assert!(!mixed["stats"].to_string().contains("pi-canary"));
}

#[cfg(unix)]
#[test]
fn failed_plus_absent_exits_without_an_envelope_but_a_usable_source_can_continue() {
    let fixture = Fixture::new();
    std::os::unix::fs::symlink(
        fixture.0.path().join("missing"),
        fixture.dir("claude/projects").join("private-canary.jsonl"),
    )
    .unwrap();
    let output = fixture.output(&["--source", "claude,codex", "--period", "all"]);
    assert_eq!(output.status.code(), Some(1));
    assert!(output.stdout.is_empty());
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(stderr.starts_with("VIBERECAP_ERR:source_read_failed\n"));
    assert!(!stderr.contains("private-canary"));

    fixture.write(
        "codex/sample.jsonl",
        &[
            meta(
                "2026-01-01T04:00:00Z",
                "good-thread",
                "/tmp/project",
                "main",
            ),
            token_count("2026-01-01T04:03:00Z", "gpt-5", 20, 0),
        ],
    );
    let mixed = fixture.run(&["--source", "claude,codex", "--period", "all"]);
    assert_eq!(mixed["stats"]["sources"][0]["status"], "failed");
    assert_eq!(mixed["stats"]["usage"]["totalTokens"], 20);
}

#[test]
fn missing_and_invalid_codex_metadata_fail_closed_in_both_modes() {
    let time = "2026-01-01T04:00:00Z";
    let mut missing_cwd = meta(time, "thread", "/tmp/unused", "main");
    missing_cwd["payload"]
        .as_object_mut()
        .unwrap()
        .remove("cwd");
    let mut invalid_cwd = missing_cwd.clone();
    invalid_cwd["payload"]["cwd"] = json!(["private-path"]);
    let invalid_payload = json!({"timestamp": time, "type": "session_meta", "payload": []});
    let mut invalid_branch = meta(time, "thread", "/tmp/known", "main");
    invalid_branch["payload"]["git"]["branch"] = json!({"branch": "wrong-type"});
    for header in [
        None,
        Some(missing_cwd),
        Some(invalid_cwd),
        Some(invalid_payload),
        Some(invalid_branch),
    ] {
        let fixture = Fixture::new();
        let mut records: Vec<_> = header.into_iter().collect();
        records.push(token_count("2026-01-01T04:03:00Z", "otherwise-safe", 20, 0));
        records.push(call(
            "2026-01-01T04:04:00Z",
            "mcp__otherwise-safe__lookup",
            "lookup",
            "",
        ));
        records.push(prompt("2026-01-01T04:05:00Z", "Use $otherwise-safe"));
        fixture.write("codex/sample.jsonl", &records);

        let enabled = fixture.run(&["--period", "2026"]);
        assert_eq!(enabled["stats"]["codexBehavior"]["status"], "partial");
        assert_eq!(
            enabled["blocklist"]["allowedMcpNames"],
            json!(["private-mcp-1"])
        );
        assert_eq!(
            enabled["blocklist"]["allowedSkillNames"],
            json!(["private-skill-1"])
        );
        for observed in [enabled, fixture.run(&["--period", "2026", "--no-enrich"])] {
            assert_eq!(observed["stats"]["usage"]["totalTokens"], 20);
            assert_eq!(
                observed["stats"]["usage"]["reasoningOutputTokens"],
                Value::Null
            );
            assert_eq!(
                observed["blocklist"]["allowedModelNames"],
                json!(["custom-model-1"])
            );
            assert!(!observed["stats"].to_string().contains("otherwise-safe"));
        }
    }

    let fixture = Fixture::new();
    let mut valid = meta(time, "thread", "/tmp/known", "main");
    valid["payload"].as_object_mut().unwrap().remove("git");
    fixture.write(
        "codex/sample.jsonl",
        &[valid, token_count("2026-01-01T04:03:00Z", "gpt-5", 20, 0)],
    );
    for args in [
        &["--period", "2026"][..],
        &["--period", "2026", "--no-enrich"],
    ] {
        let observed = fixture.run(args);
        assert_eq!(observed["blocklist"]["projectTokens"], json!(["known"]));
        assert_eq!(observed["blocklist"]["allowedModelNames"], json!(["gpt-5"]));
    }
}

#[test]
fn numeric_project_names_remain_blocklisted_and_aliases_avoid_collisions() {
    let fixture = Fixture::new();
    fixture.write(
        "codex/sample.jsonl",
        &[
            meta(
                "2026-01-01T04:00:00Z",
                "thread",
                "/Users/me/Documents/Codex/2026-04-25/2026/model/mcp/skill/secret-slug",
                "main",
            ),
            token_count("2026-01-01T04:02:00Z", "2026", 10, 0),
            token_count("2026-01-01T04:03:00Z", "model", 20, 0),
            prompt("2026-01-01T04:04:00Z", "Use $skill"),
            call("2026-01-01T04:05:00Z", "mcp__mcp__lookup", "lookup", ""),
        ],
    );
    let observed = fixture.run(&["--period", "2026"]);
    assert_eq!(
        observed["blocklist"]["projectTokens"],
        json!(["2026", "2026-04-25", "mcp", "model", "secret-slug", "skill"])
    );
    assert_eq!(
        observed["blocklist"]["allowedModelNames"],
        json!(["anon-a-1", "anon-a-2"])
    );
    assert_eq!(
        observed["stats"]["usage"]["models"],
        json!([
            input_only_model("anon-a-2", 20),
            input_only_model("anon-a-1", 10)
        ])
    );
    assert_eq!(
        observed["blocklist"]["allowedMcpNames"],
        json!(["anon-b-1"])
    );
    assert_eq!(
        observed["blocklist"]["allowedSkillNames"],
        json!(["anon-c-1"])
    );
}

#[test]
fn engineering_topics_count_one_primary_topic_per_session_and_require_two_sessions() {
    let fixture = Fixture::new();
    for (session, prompts) in [
        ("deploy-one", &["задеплой и прогони тесты"][..]),
        ("deploy-two", &["задеплой и прогони тесты"][..]),
        (
            "deploy-tie",
            &["задеплой и прогони тесты", "прогони тесты"][..],
        ),
        (
            "architecture-one",
            &["спроектируй контракт", "прогони тесты", "прогони тесты"][..],
        ),
        (
            "architecture-two",
            &["спроектируй контракт", "прогони тесты", "прогони тесты"][..],
        ),
        ("tests-one", &["напиши юнит-тесты и моки"][..]),
        ("tests-two", &["напиши юнит-тесты и моки"][..]),
        ("single-debug-session", &["исправь ошибку"; 10][..]),
    ] {
        let mut records = vec![meta(
            "2025-12-31T04:00:00Z",
            session,
            "/tmp/project",
            "main",
        )];
        records.push(prompt("2025-12-31T04:01:00Z", "Сделай рефакторинг"));
        // Chronological order is determined by timestamps, even for a rollout
        // whose prompts were written out of order.
        for (index, text) in prompts.iter().enumerate().rev() {
            records.push(prompt(&format!("2026-01-01T04:{:02}:00Z", index + 1), text));
        }
        fixture.write(&format!("codex/{session}.jsonl"), &records);
    }
    let observed = fixture.run(&["--period", "2026"]);
    assert_eq!(
        observed["stats"]["codexBehavior"]["engineeringTopics"],
        json!([
            {"topic": "инфраструктура и деплой", "sessions": 3},
            {"topic": "архитектура и контракты", "sessions": 2},
            {"topic": "тестирование", "sessions": 2},
        ])
    );
}

#[test]
fn shifted_fork_replay_deduplicates_only_calls_in_known_ancestry() {
    let fixture = Fixture::new();
    fixture.write(
        "codex/parent.jsonl",
        &[
            meta("2026-01-01T04:00:00Z", "parent", "/tmp/project", "main"),
            prompt("2026-01-01T04:01:00Z", "Original question"),
            call("2026-01-01T04:02:00Z", "exec", "replayed", "rg secret"),
        ],
    );
    let mut child = meta("2026-01-01T04:03:00Z", "child", "/tmp/project", "main");
    child["payload"]["parent_thread_id"] = json!("parent");
    fixture.write(
        "codex/child.jsonl",
        &[
            child,
            prompt("2026-01-01T04:01:01Z", "Original question"),
            call("2026-01-01T04:02:01Z", "exec", "replayed", "rg secret"),
            call("2026-01-01T04:04:00Z", "exec", "new", "cat file"),
        ],
    );
    fixture.write(
        "codex/unrelated.jsonl",
        &[
            meta("2026-01-01T05:00:00Z", "unrelated", "/tmp/project", "main"),
            call(
                "2026-01-01T05:02:00Z",
                "exec",
                "replayed",
                "rg another-file",
            ),
        ],
    );

    let observed = fixture.run(&["--period", "2026"]);
    let behavior = &observed["stats"]["codexBehavior"];
    assert_eq!(behavior["status"], "partial");
    assert_eq!(behavior["observedSessions"], 3);
    assert_eq!(behavior["totalToolCalls"], 3);
    assert_eq!(
        behavior["toolClassCounts"],
        json!([
            {"toolClass": "поиск", "calls": 2, "sessions": 2},
            {"toolClass": "чтение", "calls": 1, "sessions": 1},
        ])
    );
}

#[test]
fn byte_prefilter_preserves_escaped_tags_and_ignores_nested_call_markers_in_outputs() {
    let fixture = Fixture::new();
    let header = meta("2026-01-01T04:00:00Z", "thread", "/tmp/project-a", "main")
        .to_string()
        .replace("session_meta", r"session_\u006deta");
    let call = call("2026-01-01T04:01:00Z", "exec", "one", "cat file")
        .to_string()
        .replace("function_call", r"function_\u0063all");
    let output = event(
        "2026-01-01T04:02:00Z",
        json!({
            "type": "function_call_output",
            "output": {"type": "function_call", "name": "private-canary"}
        }),
    );
    let path = fixture.dir("codex").join("escaped.jsonl");
    fs::write(path, format!("{header}\n{call}\n{output}\n")).unwrap();
    let observed = fixture.run(&["--period", "2026"]);
    assert_eq!(observed["blocklist"]["projectTokens"], json!(["project-a"]));
    assert_eq!(observed["stats"]["codexBehavior"]["status"], "complete");
    assert_eq!(observed["stats"]["codexBehavior"]["totalToolCalls"], 1);
    assert!(!observed["stats"].to_string().contains("private-canary"));
}

#[test]
fn missing_explicit_roots_report_safe_invalid_path_prefix() {
    let fixture = Fixture::new();
    for flag in ["--sessions-dir", "--codex-home", "--extra-sessions-dir"] {
        let output = fixture.output(&[flag, "private-project-canary"]);
        assert_eq!(output.status.code(), Some(2));
        assert!(output.stdout.is_empty());
        let stderr = String::from_utf8_lossy(&output.stderr);
        assert!(stderr.starts_with("VIBERECAP_ERR:invalid_path\n"));
        assert!(!stderr.contains("private-project-canary"));
    }
}

#[test]
fn earliest_top_level_timestamp_of_a_skipped_record_controls_yearly_starts() {
    let fixture = Fixture::new();
    let header = meta("2026-01-01T00:01:00Z", "thread", "/tmp/project-a", "main");
    let next = token_count("2026-01-01T00:05:00Z", "gpt-5", 10, 0);
    let next_prompt = prompt("2026-01-01T00:04:00Z", "Continue.");
    for skipped in [
        // Normal Codex key order and a nested decoy timestamp.
        r#"{"timestamp":"2025-12-31T22:00:00Z","type":"event_msg","payload":{"type":"agent_message","timestamp":"2025-12-30T01:00:00Z"}}"#,
        // Imported records can put a nested timestamp before the outer key.
        r#"{"payload":{"type":"agent_message","timestamp":"2025-12-30T01:00:00Z"},"type":"event_msg","timestamp":"2025-12-31T22:00:00Z"}"#,
    ] {
        fs::write(
            fixture.dir("codex").join("unsorted.jsonl"),
            format!("{header}\n{skipped}\n{next_prompt}\n{next}\n"),
        )
        .unwrap();
        let before = fixture.run(&["--period", "2025"]);
        let after = fixture.run(&["--period", "2026"]);
        let before_hours = &before["stats"]["codexBehavior"]["hourlyStarts24"];
        let after_hours = &after["stats"]["codexBehavior"]["hourlyStarts24"];
        assert_eq!(before_hours[22], 1);
        assert_eq!(before_hours[1], 0);
        assert_eq!(after_hours, &json!([0; 24].to_vec()));
        assert_eq!(after["stats"]["usage"]["totalTokens"], 10);
        assert_eq!(after["stats"]["codexBehavior"]["observedSessions"], 1);
    }
}

#[test]
fn skill_mentions_exclude_shell_variables_and_inline_code() {
    let fixture = Fixture::new();
    fixture.write("codex/sample.jsonl", &[
        meta("2026-01-01T04:00:00Z", "thread", "/tmp/project-a", "main"),
        prompt("2026-01-01T04:01:00Z", "Use $PWD, $f, $PATH and $recap. Here is an inline example: `$ignored` or ``$also-ignored``."),
        prompt("2026-01-01T04:02:00Z", "Try $grill-me. Ignore $HOME and $XDG_DATA_HOME."),
    ]);
    let observed = fixture.run(&["--period", "2026"]);
    assert_eq!(
        observed["blocklist"]["allowedSkillNames"],
        json!(["grill-me", "recap"])
    );
    assert_eq!(
        observed["stats"]["codexBehavior"]["topSkills"],
        json!([
            {"name": "grill-me", "mentions": 1, "sessions": 1},
            {"name": "recap", "mentions": 1, "sessions": 1},
        ])
    );
}

#[test]
fn successful_source_without_project_paths_preserves_only_public_models() {
    for (model, published) in [
        ("gpt-4o", "gpt-4o"),
        ("gpt-internal-client-model", "custom-model-1"),
        ("gpt-5.4-7319", "custom-model-1"),
        ("gpt-5.4-sonnet-mini", "custom-model-1"),
    ] {
        let fixture = Fixture::new();
        fixture.claude(60);
        fixture.write(
            "claude/projects/project/other.jsonl",
            &[json!({
                "timestamp": "2026-01-01T00:23:00Z",
                "sessionId": "other-session",
                "requestId": "other-request",
                "message": {
                    "id": "other-message",
                    "model": model,
                    "usage": { "input_tokens": 15, "output_tokens": 5 }
                }
            })],
        );

        let observed = fixture.run(&["--source", "claude", "--period", "2026"]);
        assert_eq!(observed["stats"]["sources"][0]["status"], "ok");
        assert_eq!(observed["blocklist"]["projectTokens"], json!([]));
        assert_eq!(
            observed["blocklist"]["allowedModelNames"],
            json!(["claude-sonnet-4-5", published])
        );
        let usage = &observed["stats"]["usage"];
        assert_eq!(usage["totalTokens"], 80);
        assert_eq!(
            usage["models"],
            json!([
                input_only_model("claude-sonnet-4-5", 60),
                {"model": published, "tokens": 20, "inputTokens": 15, "outputTokens": 5,
                    "cacheCreationTokens": 0, "cacheReadTokens": 0, "breakdownInconsistent": false}
            ]),
            "{model}"
        );
        if model != published {
            assert!(!observed.to_string().contains(model));
        }
    }
}

#[test]
fn truncated_skipped_line_cannot_move_a_session_start_into_the_previous_year() {
    let fixture = Fixture::new();
    let header = meta("2026-01-01T00:01:00Z", "thread", "/tmp/project-a", "main");
    let prompt = prompt("2026-01-01T00:04:00Z", "Continue.");
    let usage = token_count("2026-01-01T00:05:00Z", "gpt-5", 10, 0);
    let valid = r#"{"timestamp":"2025-12-31T22:00:00Z","type":"event_msg","payload":{"type":"agent_message","message":"Earlier."}}"#;
    let truncated = &valid[..valid.len() - 2];
    for (tail, starts, status, malformed) in
        [(valid, 0, "complete", 0), (truncated, 1, "partial", 1)]
    {
        fs::write(
            fixture.dir("codex").join("unsorted.jsonl"),
            format!("{header}\n{prompt}\n{usage}\n{tail}"),
        )
        .unwrap();
        let observed = fixture.run(&["--period", "2026"]);
        let stats = &observed["stats"];
        assert_eq!(stats["usage"]["totalTokens"], 10);
        assert_eq!(stats["codexBehavior"]["hourlyStarts24"][0], starts);
        assert_eq!(stats["codexBehavior"]["status"], status);
        assert_eq!(stats["diagnostics"]["malformedLinesCount"], malformed);
    }
}

#[test]
fn codex_orchestration_and_builtin_tools_have_dedicated_classes() {
    let fixture = Fixture::new();
    let time = "2026-01-01T04:00:00Z";
    let mut records = vec![meta(time, "tools", "/tmp/example-project", "main")];
    for name in [
        "spawn_agent",
        "wait",
        "wait_agent",
        "send_message",
        "send_input",
        "followup_task",
        "close_agent",
        "resume_agent",
        "agent",
        "subagent",
        "task",
        "invoke_subagent",
        "multi_agent_v1.spawn_agent",
        "sleep",
        "view_image",
        "list_mcp_resources",
        "read_mcp_resource",
        "web_search",
        "search_web",
        "grep_search",
        "find_by_name",
        "unknown_tool",
    ] {
        records.push(call(time, name, name, ""));
    }
    fixture.write("codex/tools.jsonl", &records);

    let envelope = fixture.run(&["--period", "2026"]);
    let behavior = &envelope["stats"]["codexBehavior"];
    assert_eq!(behavior["totalToolCalls"], 22);
    assert_eq!(
        behavior["toolClassCounts"],
        json!([
            {"toolClass": "агенты", "calls": 13, "sessions": 1},
            {"toolClass": "поиск", "calls": 4, "sessions": 1},
            {"toolClass": "MCP", "calls": 2, "sessions": 1},
            {"toolClass": "прочее", "calls": 1, "sessions": 1},
            {"toolClass": "терминал", "calls": 1, "sessions": 1},
            {"toolClass": "чтение", "calls": 1, "sessions": 1},
        ])
    );
    assert_eq!(behavior["topMcpServers"], json!([]));
}

#[test]
fn codex_exec_classifies_wrapped_command_strings_and_argv() {
    let fixture = Fixture::new();
    let time = "2026-01-01T04:00:00Z";
    for (command, class) in [
        (
            json!(["/bin/zsh", "-lc", "cd repo && rg private-pattern"]),
            "поиск",
        ),
        (
            json!(["bash", "-lc", "FOO=1 sed -n 1,20p file.ts"]),
            "чтение",
        ),
        (json!(["bash", "-lc", "cargo test"]), "терминал"),
        (json!(["/usr/bin/env", "sh", "-c", "cd repo;tree"]), "поиск"),
        (json!(["/bin/sh", "-lic", "env FOO=1 wc -l file"]), "чтение"),
        (
            json!(r#"/usr/bin/env bash -ic "cd 'repo;with spaces'; FOO=1 ls""#),
            "поиск",
        ),
        (
            json!(r#"zsh -c 'cd "a && b";env FOO="hello world" nl file'"#),
            "чтение",
        ),
        (json!(r#"sh -c 'cd repo && FOO=1 apply_patch'"#), "правка"),
        (
            json!(r#"bash -lc "cd repo && env FOO=1 sed -E -n 1p file""#),
            "чтение",
        ),
        (json!("cd repo && sed -i s/from/to/ file"), "терминал"),
        (json!(["sh", "-c", "\ncd repo &&\n  ls"]), "поиск"),
        (json!("cd repo || rg canary"), "терминал"),
        (json!("echo rg"), "терминал"),
        (json!(["bash", "rg file"]), "терминал"),
    ] {
        fixture.write(
            "codex/exec.jsonl",
            &[
                meta(time, "exec", "/tmp/example-project", "main"),
                event(
                    time,
                    json!({
                        "type": "function_call",
                        "name": "exec_command",
                        "call_id": "command",
                        "arguments": json!({ "cmd": command }).to_string(),
                    }),
                ),
            ],
        );
        let output = fixture.output(&["--period", "2026"]);
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
        let envelope: Value = serde_json::from_slice(&output.stdout).unwrap();
        assert_eq!(
            envelope["stats"]["codexBehavior"]["toolClassCounts"],
            json!([{"toolClass": class, "calls": 1, "sessions": 1}]),
            "{command}"
        );
        assert!(!String::from_utf8_lossy(&output.stdout).contains("private-pattern"));
        assert!(output.stderr.is_empty());
    }
}

#[test]
fn codex_wait_classifies_exec_cells_and_agent_lifecycle_without_changing_call_count() {
    let fixture = Fixture::new();
    let time = "2026-01-01T04:00:00Z";
    let mut records = vec![meta(time, "wait-tools", "/tmp/example-project", "main")];
    let calls = [
        ("functions.wait", None, json!({"cell_id": "c1"})),
        ("wait", Some("functions"), json!({})),
        ("wait", None, json!({"session_id": "c2"})),
        ("wait", None, json!({"cell_id": "c3", "ids": ["agent-one"]})),
        ("wait", None, json!({"agent_id": "agent-one"})),
        ("wait", None, json!({"thread_id": "agent-thread"})),
        ("collaboration.wait", None, json!({})),
        ("collaboration.wait_agent", None, json!({})),
        ("collaboration.list_agents", None, json!({})),
        ("collaboration.interrupt_agent", None, json!({})),
        ("list_agents", None, json!({})),
        ("interrupt_agent", None, json!({})),
    ];
    let expected_calls = calls.len();
    for (index, (name, namespace, args)) in calls.into_iter().enumerate() {
        records.push(event(
            time,
            json!({
                "type": "function_call", "name": name, "namespace": namespace,
                "call_id": format!("wait-{index}"), "arguments": args.to_string()
            }),
        ));
    }
    fixture.write("codex/wait.jsonl", &records);

    let envelope = fixture.run(&["--period", "2026"]);
    let behavior = &envelope["stats"]["codexBehavior"];
    assert_eq!(behavior["totalToolCalls"], expected_calls);
    assert_eq!(
        behavior["toolClassCounts"],
        json!([
            {"toolClass": "агенты", "calls": 9, "sessions": 1},
            {"toolClass": "терминал", "calls": 3, "sessions": 1}
        ])
    );
}

#[test]
fn v3_token_breakdown_keeps_both_row_discrepancies_even_when_the_period_sums_match() {
    let fixture = Fixture::new();
    let mut first = token_count("2026-01-01T09:00:00Z", "gpt-5.4", 12, 3);
    first["payload"]["info"]["last_token_usage"]["cache_creation_input_tokens"] = json!(2);
    first["payload"]["info"]["last_token_usage"]["output_tokens"] = json!(5);
    first["payload"]["info"]["last_token_usage"]["total_tokens"] = json!(30);
    let mut second = token_count("2026-01-02T09:00:00Z", "gpt-5.4", 18, 7);
    second["payload"]["info"]["last_token_usage"]["cache_creation_input_tokens"] = json!(4);
    second["payload"]["info"]["last_token_usage"]["output_tokens"] = json!(5);
    second["payload"]["info"]["last_token_usage"]["total_tokens"] = json!(10);
    fixture.write(
        "codex/usage.jsonl",
        &[
            meta(
                "2026-01-01T08:00:00Z",
                "breakdown",
                "/tmp/example-project",
                "main",
            ),
            first,
            second,
        ],
    );
    let observed = fixture.run(&["--period", "all"]);
    let usage = &observed["stats"]["usage"];
    assert_eq!(observed["protocolVersion"], 1);
    assert_eq!(observed["stats"]["schemaVersion"], 3);
    assert_eq!(
        usage["days"],
        json!([
            {"date": "2026-01-01", "tokens": 30, "inputTokens": 7, "outputTokens": 5,
                "cacheCreationTokens": 2, "cacheReadTokens": 3, "breakdownInconsistent": false},
            {"date": "2026-01-02", "tokens": 10, "inputTokens": 7, "outputTokens": 5,
                "cacheCreationTokens": 4, "cacheReadTokens": 7, "breakdownInconsistent": true}
        ])
    );
    let categories = [
        "inputTokens",
        "outputTokens",
        "cacheCreationTokens",
        "cacheReadTokens",
    ];
    for (key, count) in categories.into_iter().zip([14, 10, 6, 10]) {
        assert_eq!(usage[key], count);
        assert_eq!(usage["months"][0][key], count);
        assert_eq!(usage["agents"][0][key], count);
        assert_eq!(usage["models"][0][key], count);
    }
    assert_eq!(usage["totalTokens"], 40);
    assert_eq!(usage["breakdownInconsistent"], true);
    assert_eq!(usage["months"][0]["breakdownInconsistent"], true);
    assert_eq!(usage["agents"][0]["breakdownInconsistent"], true);
    assert_eq!(usage["models"][0]["breakdownInconsistent"], false);
    assert_eq!(
        usage["quarterlyModels"],
        json!([
            {"quarter": "2026-Q1", "totalTokens": 40, "topModel": "gpt-5.4",
                "models": [{"model": "gpt-5.4", "tokens": 40}]}
        ])
    );
}

#[test]
fn reasoning_retains_reported_values_even_when_they_exceed_output() {
    let fixture = Fixture::new();
    fixture.claude(60);
    for reasoning in [0, 9] {
        let mut codex = token_count("2026-01-01T09:00:00Z", "gpt-5.4", 10, 0);
        codex["payload"]["info"]["last_token_usage"]["output_tokens"] = json!(2);
        codex["payload"]["info"]["last_token_usage"]["total_tokens"] = json!(12);
        codex["payload"]["info"]["last_token_usage"]["reasoning_output_tokens"] = json!(reasoning);
        fixture.write(
            "codex/usage.jsonl",
            &[
                meta(
                    "2026-01-01T08:00:00Z",
                    "reasoning",
                    "/tmp/example-project",
                    "main",
                ),
                codex,
            ],
        );
        let codex_only = fixture.run(&["--source", "codex", "--period", "all"]);
        let usage = &codex_only["stats"]["usage"];
        assert_eq!(usage["reasoningOutputTokens"], reasoning);
        assert_eq!(usage["outputTokens"], 2);
        assert_eq!(usage["totalTokens"], 12);
        assert_eq!(usage["breakdownInconsistent"], false);
        let mixed = fixture.run(&["--source", "codex,claude", "--period", "all"]);
        assert_eq!(
            mixed["stats"]["usage"]["reasoningOutputTokens"],
            Value::Null
        );
    }
}

#[test]
fn v3_rejects_an_unsafe_token_category_even_with_a_safe_reported_total() {
    let fixture = Fixture::new();
    let mut codex = token_count("2026-01-01T09:00:00Z", "gpt-5.4", 1 << 53, 0);
    codex["payload"]["info"]["last_token_usage"]["total_tokens"] = json!(1);
    fixture.write(
        "codex/usage.jsonl",
        &[
            meta(
                "2026-01-01T08:00:00Z",
                "overflow",
                "/tmp/example-project",
                "main",
            ),
            codex,
        ],
    );
    let output = fixture.output(&["--period", "all"]);
    assert_eq!(output.status.code(), Some(1));
    assert!(output.stdout.is_empty());
    assert!(
        String::from_utf8_lossy(&output.stderr).starts_with("VIBERECAP_ERR:safe_int_overflow\n")
    );
}

fn reasoning_count(time: &str, reasoning: Option<u64>) -> Value {
    let mut record = token_count(time, "gpt-5.4", 10, 0);
    let usage = record["payload"]["info"]["last_token_usage"]
        .as_object_mut()
        .unwrap();
    usage.insert("output_tokens".into(), json!(20));
    usage.insert("total_tokens".into(), json!(30));
    if let Some(count) = reasoning {
        usage.insert("reasoning_output_tokens".into(), json!(count));
    } else {
        usage.remove("reasoning_output_tokens");
    }
    record
}

#[test]
fn codex_reasoning_distinguishes_missing_zero_and_nonzero_measurements() {
    let fixture = Fixture::new();
    for (fields, expected) in [
        (json!({}), Value::Null),
        (json!({"reasoning_output_tokens": 0}), json!(0)),
        (json!({"reasoning_output_tokens": 2}), json!(2)),
        (json!({"reasoning_output_tokens": "0"}), json!(0)),
        (
            json!({"reasoning_output_tokens": "2", "output_tokens": "20"}),
            json!(2),
        ),
        (json!({"reasoning_tokens": 0}), json!(0)),
        (json!({"reasoning_tokens": 2}), json!(2)),
        (json!({"reasoning_tokens": "0"}), json!(0)),
        (
            json!({"reasoning_tokens": "2", "input_tokens": "10", "output_tokens": "20", "total_tokens": "30"}),
            json!(2),
        ),
        (
            json!({"reasoning_output_tokens": 0, "reasoning_tokens": "2"}),
            json!(0),
        ),
        (
            json!({"reasoning_output_tokens": null, "reasoning_tokens": "2"}),
            json!(2),
        ),
    ] {
        let mut record = reasoning_count("2026-01-01T09:00:00Z", None);
        record["payload"]["info"]["last_token_usage"]
            .as_object_mut()
            .unwrap()
            .extend(fields.as_object().unwrap().clone());
        fixture.write(
            "codex/reasoning.jsonl",
            &[
                meta(
                    "2026-01-01T08:00:00Z",
                    "reasoning",
                    "/tmp/example-project",
                    "main",
                ),
                record,
            ],
        );
        let full = fixture.run(&["--period", "2026"]);
        let usage = &full["stats"]["usage"];
        assert_eq!(usage["outputTokens"], 20);
        assert_eq!(usage["reasoningOutputTokens"], expected, "{fields}");
        let disabled = fixture.run(&["--period", "2026", "--no-enrich"]);
        assert_eq!(disabled["stats"]["usage"]["outputTokens"], 20);
        assert_eq!(
            disabled["stats"]["usage"]["reasoningOutputTokens"],
            Value::Null
        );
    }
}

#[test]
fn codex_reasoning_requires_coverage_across_sessions_in_the_selected_window() {
    let fixture = Fixture::new();
    fixture.write(
        "codex/older.jsonl",
        &[
            meta(
                "2025-12-31T08:00:00Z",
                "older",
                "/tmp/example-project",
                "main",
            ),
            reasoning_count("2025-12-31T09:00:00Z", None),
        ],
    );
    let mut first = reasoning_count("2026-01-01T09:00:00Z", None);
    first["payload"]["info"]["last_token_usage"]["reasoning_tokens"] = json!("2");
    fixture.write(
        "codex/a.jsonl",
        &[
            meta(
                "2026-01-01T08:00:00Z",
                "session-a",
                "/tmp/example-project",
                "main",
            ),
            first,
        ],
    );
    for (second, expected) in [(Some(3), Some(5)), (None, None)] {
        fixture.write(
            "codex/b.jsonl",
            &[
                meta(
                    "2026-01-02T08:00:00Z",
                    "session-b",
                    "/tmp/example-project",
                    "main",
                ),
                reasoning_count("2026-01-02T09:00:00Z", second),
            ],
        );
        let observed = fixture.run(&["--period", "2026"]);
        let usage = &observed["stats"]["usage"];
        assert_eq!(usage["outputTokens"], 40);
        assert_eq!(usage["reportedSessions"], 2);
        assert_eq!(usage["reasoningOutputTokens"], json!(expected));
    }
}

#[test]
fn codex_reads_reasoning_from_the_usage_variant_that_supplies_the_delta() {
    let fixture = Fixture::new();
    let first = reasoning_count("2025-12-31T09:00:00Z", None);
    let header = meta(
        "2025-12-31T08:00:00Z",
        "cumulative",
        "/tmp/example-project",
        "main",
    );
    let mut old_snapshot = first;
    let older_info = old_snapshot["payload"]["info"].as_object_mut().unwrap();
    let older_totals = older_info.remove("last_token_usage").unwrap();
    older_info.insert("total_token_usage".into(), older_totals.clone());

    let current = reasoning_count("2026-01-01T09:00:00Z", Some(2));
    let mut with_delta = current.clone();
    let next_totals = json!({
        "input_tokens": 20, "output_tokens": 40, "total_tokens": 60, "reasoning_output_tokens": 2
    });
    with_delta["payload"]["info"]["total_token_usage"] = next_totals.clone();
    let mut cumulative_only = current;
    cumulative_only["payload"]["info"] = json!({"total_token_usage": next_totals});
    for (row, expected) in [(with_delta, Some(2)), (cumulative_only, None)] {
        fixture.write(
            "codex/cumulative.jsonl",
            &[header.clone(), old_snapshot.clone(), row],
        );
        let observed = fixture.run(&["--period", "2026"]);
        let usage = &observed["stats"]["usage"];
        assert_eq!(usage["outputTokens"], 20);
        assert_eq!(usage["reasoningOutputTokens"], json!(expected));
    }
}

#[test]
fn progress_env_emits_safe_stderr_events_without_polluting_stdout() {
    let fixture = Fixture::new();
    fixture.write(
        "codex/progress.jsonl",
        &[
            meta(
                "2026-01-01T08:00:00Z",
                "progress-session",
                "/tmp/super-secret-project-name",
                "secret-branch",
            ),
            reasoning_count("2026-01-01T09:00:00Z", Some(2)),
        ],
    );
    let output = Command::new(env!("CARGO_BIN_EXE_viberecap-scanner"))
        .env("VIBERECAP_PROGRESS", "1")
        .env("CODEX_HOME", fixture.0.path().join("codex"))
        .args(["--source", "codex", "--period", "2026", "--timezone", "UTC"])
        .output()
        .expect("run scanner with progress");
    assert!(output.status.success());
    let envelope: Value = serde_json::from_slice(&output.stdout).expect("clean json stdout");
    assert_eq!(envelope["stats"]["usage"]["outputTokens"], 20);
    let stderr = String::from_utf8(output.stderr).expect("utf8 stderr");
    assert!(stderr.contains("VIBERECAP_PROGRESS:phase=usage_days,"));
    assert!(stderr.contains("VIBERECAP_PROGRESS:phase=usage_sessions,"));
    assert!(stderr.contains("VIBERECAP_PROGRESS:phase=codex_enrich,done=1,total=1"));
    assert!(stderr.contains("VIBERECAP_PROGRESS:phase=finalize"));
    assert!(!stderr.contains("super-secret-project-name"));
    assert!(!stderr.contains("secret-branch"));
}
