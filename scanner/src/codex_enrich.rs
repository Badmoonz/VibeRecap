mod events;
mod reasoning;
mod summary;

use std::{
    cell::{Cell, OnceCell},
    collections::{BTreeSet, HashMap, HashSet},
    ops::ControlFlow,
    path::{Path, PathBuf},
    sync::{
        LazyLock,
        atomic::{AtomicUsize, Ordering},
    },
    thread,
};

use ccusage_adapter_common::{
    chunk_file_indexes_by_size, collect_files_matching,
    jsonl::{self, Interruption, ReadPolicy},
};
use ccusage_core::{Diagnostics, Skip, SkipKind};
use jiff::Timestamp;
use memchr::{memchr, memmem::Finder};
use serde::Deserialize;
use serde_json::{Value, json, value::RawValue};

use crate::{
    cli::{Config, Window, rollout_dirs},
    privacy::{is_uuid, project_tokens},
    progress,
};
use events::{Event, EventKey, text, timestamp};

#[derive(Default)]
pub struct Enrichment {
    pub behavior: Value,
    pub project_tokens: BTreeSet<String>,
    pub private_labels: BTreeSet<String>,
    pub metadata_incomplete: bool,
    pub codex_reasoning_complete: bool,
    pub allowed_mcp: BTreeSet<String>,
    pub allowed_skills: BTreeSet<String>,
}

fn inactive(status: &str) -> Value {
    json!({
        "source": "codex",
        "status": status,
        "observedFiles": 0,
        "observedSessions": 0,
        "totalToolCalls": null,
        "toolCallsWithoutCallId": null,
        "humanPromptsCount": null,
        "compactionsCount": null,
        "politenessCount": null,
        "hourlyStarts24": null,
        "toolClassCounts": [],
        "firstMoveClass": null,
        "firstMoveCount": null,
        "firstMoveSessionsTotal": null,
        "signaturePairFrom": null,
        "signaturePairTo": null,
        "signatureSessions": null,
        "topMcpServers": [],
        "topSkills": [],
        "engineeringTopics": [],
        "peakDay": null,
    })
}

#[derive(Default)]
struct Rollout {
    session_id: Option<String>,
    parents: Vec<String>,
    history_reference: bool,
    metadata_start: Option<Timestamp>,
    earliest: Option<Timestamp>,
    events: Vec<Event>,
    files: usize,
}

impl Rollout {
    fn merge_copy(&mut self, mut copy: Self) {
        // Two encodings or locations can represent an overlapping prefix of one
        // session. Keep the maximum occurrence count of each event across copies.
        let mut counts = HashMap::new();
        for event in &self.events {
            let count = counts.entry(event.key()).or_insert(Cell::new(0_usize));
            count.set(count.get() + 1);
        }
        copy.events.retain(|event| {
            let Some(count) = counts.get(&event.key()) else {
                return true;
            };
            if count.get() == 0 {
                true
            } else {
                count.set(count.get() - 1);
                false
            }
        });
        if !copy.events.is_empty() || min_time(self.earliest, copy.earliest) != self.earliest {
            self.files += 1;
        }
        self.events.extend(copy.events);
        self.earliest = min_time(self.earliest, copy.earliest);
        self.metadata_start = min_time(self.metadata_start, copy.metadata_start);
        if self.parents.is_empty() {
            self.parents = copy.parents;
            self.history_reference = copy.history_reference;
        }
    }
}

fn min_time(first: Option<Timestamp>, second: Option<Timestamp>) -> Option<Timestamp> {
    first.into_iter().chain(second).min()
}

pub fn scan(
    config: &Config,
    window: Window,
    project_tokens: BTreeSet<String>,
    diagnostics: &Diagnostics,
) -> Enrichment {
    let mut enrichment = Enrichment {
        private_labels: project_tokens.clone(),
        project_tokens,
        ..Enrichment::default()
    };
    if !config.has_codex {
        return enrichment;
    }
    let files = discover(&config.roots, diagnostics);
    if !files.is_empty() {
        progress::codex_files(0, files.len());
    }
    let mut rollouts = Vec::<Rollout>::new();
    let mut thread_indices = HashMap::new();

    let mut reasoning = reasoning::Coverage::default();
    for (index, file) in read_files(&files, config, window, diagnostics) {
        reasoning.merge(file.reasoning);
        enrichment.project_tokens.extend(file.project_tokens);
        enrichment.private_labels.extend(file.private_labels);
        enrichment.metadata_incomplete |= !file.valid_metadata || file.invalid_metadata;
        let rollout = file.rollout;
        if !config.enrich || rollout.files == 0 {
            continue;
        }
        let id = rollout
            .session_id
            .clone()
            .or_else(|| filename_id(&files[index]).map(str::to_owned));
        if let Some(id) = id {
            if let Some(&index) = thread_indices.get(&id) {
                let same: &mut Rollout = &mut rollouts[index];
                same.merge_copy(rollout);
                continue;
            }
            thread_indices.insert(id, rollouts.len());
        }
        rollouts.push(rollout);
    }
    enrichment
        .private_labels
        .extend(enrichment.project_tokens.iter().cloned());
    // If some metadata was unreadable, its project tokens cannot be checked
    // against otherwise publishable labels.
    enrichment.metadata_incomplete |= crate::sources::ScanDiagnostics::read_skips(diagnostics) != 0;
    if !config.enrich {
        enrichment.behavior = inactive("disabled");
        return enrichment;
    }
    if rollouts.is_empty() {
        enrichment.behavior = inactive("unavailable");
        return enrichment;
    }
    for rollout in &mut rollouts {
        rollout.events = events::canonicalize(std::mem::take(&mut rollout.events));
    }

    let files_incomplete = enrichment.metadata_incomplete || crate::sources::skips(diagnostics) > 0;
    let mut partial = files_incomplete;
    let mut lineage_incomplete = false;
    let indexes: Vec<OnceCell<ReplayIndex<'_>>> =
        rollouts.iter().map(|_| OnceCell::new()).collect();
    let mut retained = Vec::with_capacity(rollouts.len());
    for (index, child) in rollouts.iter().enumerate() {
        let ancestors = ancestors(index, &rollouts, &thread_indices, &mut lineage_incomplete);
        let parent_events: Vec<_> = ancestors
            .iter()
            .map(|&parent| indexes[parent].get_or_init(|| replay_index(&rollouts[parent].events)))
            .collect();
        let prefix = if child.history_reference {
            0
        } else {
            parent_events
                .iter()
                .map(|parent| replay_prefix(&child.events, parent))
                .max()
                .unwrap_or(0)
        };
        let events = &child.events[prefix..];
        let mut repeated = HashSet::new();
        if !parent_events.is_empty() {
            for event in events {
                if let EventKey::ToolId(id) = event.key()
                    && parent_events
                        .iter()
                        .any(|parent| parent.contains_key(&EventKey::ToolId(id)))
                {
                    repeated.insert(id);
                }
            }
        }
        // A known call survived prefix matching. Drop the confirmed duplicate;
        // the rest of the divergent history cannot be resolved with certainty.
        partial |= !repeated.is_empty();
        let mut session = RetainedSession {
            start: None,
            files: child.files,
            events,
            repeated,
        };
        session.start = child
            .metadata_start
            .filter(|_| !child.parents.is_empty())
            .or_else(|| {
                if child.parents.is_empty() {
                    min_time(child.metadata_start, child.earliest)
                } else {
                    session.events().next().map(|event| event.time)
                }
            });
        retained.push(session);
    }

    enrichment.codex_reasoning_complete =
        !files_incomplete && !lineage_incomplete && reasoning.complete();
    summary::aggregate(
        &mut enrichment,
        retained,
        window,
        config.timezone.zone(),
        partial || lineage_incomplete,
    );
    enrichment
}

fn ancestors(
    index: usize,
    rollouts: &[Rollout],
    indices: &HashMap<String, usize>,
    partial: &mut bool,
) -> Vec<usize> {
    let mut ancestors = Vec::new();
    let mut visited = HashSet::from([index]);
    let mut parent_ids = rollouts[index].parents.clone();
    while let Some(parent_id) = parent_ids.pop() {
        if let Some(&parent) = indices.get(&parent_id) {
            if parent == index {
                *partial = true;
                continue;
            }
            if visited.insert(parent) {
                ancestors.push(parent);
                parent_ids.extend(rollouts[parent].parents.iter().cloned());
            }
        } else {
            *partial = true;
        }
    }
    ancestors
}

struct RetainedSession<'a> {
    start: Option<Timestamp>,
    files: usize,
    events: &'a [Event],
    repeated: HashSet<&'a str>,
}

impl<'a> RetainedSession<'a> {
    fn events(&self) -> impl Iterator<Item = &'a Event> {
        self.events.iter().filter(
            |event| !matches!(event.key(), EventKey::ToolId(id) if self.repeated.contains(id)),
        )
    }
}

type ReplayIndex<'a> = HashMap<EventKey<'a>, Vec<usize>>;

fn replay_index(events: &[Event]) -> ReplayIndex<'_> {
    let mut positions = ReplayIndex::new();
    for (index, event) in events.iter().enumerate() {
        positions.entry(event.replay_key()).or_default().push(index);
    }
    positions
}

fn replay_prefix(child: &[Event], positions: &ReplayIndex<'_>) -> usize {
    let mut next = 0;
    child
        .iter()
        .take_while(|event| {
            let Some(matches) = positions.get(&event.replay_key()) else {
                return false;
            };
            let index = matches.partition_point(|&position| position < next);
            let Some(&position) = matches.get(index) else {
                return false;
            };
            next = position + 1;
            true
        })
        .count()
}

fn discover(roots: &[PathBuf], diagnostics: &Diagnostics) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    for root in roots {
        let mut seen = HashSet::new();
        for dir in rollout_dirs(root) {
            let mut files = Vec::new();
            collect_files_matching(&dir, &is_rollout, &mut files, diagnostics);
            // The adapter visits active before archive and the plain encoding
            // before its compressed sibling in each directory.
            let plain_keys: HashSet<_> = files
                .iter()
                .filter(|file| !compressed(file))
                .cloned()
                .collect();
            for file in files {
                let plain = plain_path(&file);
                if compressed(&file) && plain_keys.contains(&plain) {
                    continue;
                }
                let key = plain.strip_prefix(&dir).unwrap_or(&plain);
                if seen.insert(key.to_path_buf()) {
                    paths.push(file);
                }
            }
        }
    }
    paths
}

fn is_rollout(path: &Path) -> bool {
    path.extension().is_some_and(|ext| ext == "jsonl") || compressed(path)
}

fn compressed(path: &Path) -> bool {
    path.extension().is_some_and(|ext| ext == "zst")
        && path.file_stem().is_some_and(|stem| {
            Path::new(stem)
                .extension()
                .is_some_and(|ext| ext == "jsonl")
        })
}

fn plain_path(path: &Path) -> PathBuf {
    if compressed(path) {
        path.with_extension("")
    } else {
        path.to_path_buf()
    }
}

fn other_encoding(path: &Path) -> PathBuf {
    if compressed(path) {
        plain_path(path)
    } else {
        let mut alternate = path.as_os_str().to_owned();
        alternate.push(".zst");
        alternate.into()
    }
}

fn filename_id(path: &Path) -> Option<&str> {
    let name = path.file_name()?.to_str()?;
    let name = name
        .strip_suffix(".zst")
        .unwrap_or(name)
        .strip_suffix(".jsonl")?;
    let identity = name.strip_prefix("rollout-")?.get(20..)?;
    let thread = identity.split('_').next()?;
    is_uuid(thread).then_some(thread)
}

#[derive(Default)]
struct FileScan {
    rollout: Rollout,
    project_tokens: BTreeSet<String>,
    private_labels: BTreeSet<String>,
    valid_metadata: bool,
    invalid_metadata: bool,
    reasoning: reasoning::Coverage,
}

fn read_files(
    files: &[PathBuf],
    config: &Config,
    window: Window,
    diagnostics: &Diagnostics,
) -> Vec<(usize, FileScan)> {
    let total = files.len();
    let step = (total / 40).max(1);
    let completed = AtomicUsize::new(0);
    let workers = thread::available_parallelism()
        .map_or(1, usize::from)
        .min(8)
        .min(total);
    let read = |index: usize| {
        let scan = read_rollout(&files[index], config, window, diagnostics);
        let done = completed.fetch_add(1, Ordering::Relaxed) + 1;
        if done == total || done.is_multiple_of(step) {
            progress::codex_files(done, total);
        }
        (index, scan)
    };
    if workers <= 1 {
        return (0..total).map(read).collect();
    }

    let chunks = chunk_file_indexes_by_size(files, workers);
    let mut scans = thread::scope(|scope| {
        let tasks: Vec<_> = chunks
            .into_iter()
            .map(|chunk| scope.spawn(move || chunk.into_iter().map(read).collect::<Vec<_>>()))
            .collect();
        tasks
            .into_iter()
            .flat_map(|task| task.join().expect("rollout scanner worker"))
            .collect::<Vec<_>>()
    });
    scans.sort_unstable_by_key(|(index, _)| *index);
    scans
}

static TYPE_KEY: LazyLock<Finder<'static>> = LazyLock::new(|| Finder::new(b"\"type\""));
static USAGE_KEY: LazyLock<Finder<'static>> = LazyLock::new(|| Finder::new(br#""usage""#));
static META_TAG: LazyLock<Finder<'static>> = LazyLock::new(|| Finder::new(b"session_meta"));
static JSON_ESCAPE: LazyLock<Finder<'static>> = LazyLock::new(|| Finder::new(b"\\u"));

fn candidate(bytes: &[u8]) -> bool {
    for position in TYPE_KEY.find_iter(bytes) {
        let tail = bytes[position + b"\"type\"".len()..].trim_ascii_start();
        let Some(value) = tail.strip_prefix(b":") else {
            continue;
        };
        let Some(value) = value.trim_ascii_start().strip_prefix(b"\"") else {
            continue;
        };
        let Some(end) = memchr(b'"', value) else {
            continue;
        };
        if matches!(
            &value[..end],
            b"session_meta"
                | b"turn_context"
                | b"compacted"
                | b"message"
                | b"user_message"
                | b"function_call"
                | b"custom_tool_call"
                | b"task_started"
                | b"turn_started"
                | b"context_compacted"
                | b"token_count"
                | b"token_usage_record"
        ) {
            return true;
        }
    }
    // The normal Codex writer emits plain ASCII tags. Preserve JSON-equivalent
    // escaped tags when importing third-party or hand-written rollouts.
    USAGE_KEY.find(bytes).is_some() || JSON_ESCAPE.find(bytes).is_some()
}

#[derive(Deserialize)]
struct RecordHeader<'a> {
    #[serde(rename = "type", borrow)]
    kind: Option<std::borrow::Cow<'a, str>>,
    #[serde(borrow)]
    timestamp: Option<&'a RawValue>,
    #[serde(borrow)]
    payload: Option<&'a RawValue>,
    #[serde(borrow)]
    usage: Option<&'a RawValue>,
    #[serde(borrow)]
    data: Option<&'a RawValue>,
    #[serde(borrow)]
    result: Option<&'a RawValue>,
    #[serde(borrow)]
    response: Option<&'a RawValue>,
    #[serde(borrow)]
    created_at: Option<&'a RawValue>,
    #[serde(rename = "createdAt", borrow)]
    created_at_camel: Option<&'a RawValue>,
}

#[derive(Deserialize)]
struct RecordTimestamp<'a> {
    #[serde(borrow)]
    timestamp: Option<&'a RawValue>,
}

fn parse_record_timestamp(raw: Option<&RawValue>) -> Option<Timestamp> {
    let value = serde_json::from_str::<std::borrow::Cow<'_, str>>(raw?.get()).ok()?;
    value.parse().ok()
}

fn skipped_timestamp(bytes: &[u8]) -> Option<Timestamp> {
    // Codex writes timestamp as the first outer key. Read only that string
    // on the hot path, regardless of the size of the later payload.
    let first = bytes
        .trim_ascii_start()
        .strip_prefix(b"{")?
        .trim_ascii_start();
    if let Some(tail) = first.strip_prefix(b"\"timestamp\"")
        && let Some(value) = tail.trim_ascii_start().strip_prefix(b":")
        && let Some(value) = value.trim_ascii_start().strip_prefix(b"\"")
        && let Some(end) = memchr(b'"', value)
        && !value[..end].contains(&b'\\')
    {
        return std::str::from_utf8(&value[..end]).ok()?.parse().ok();
    }
    // Imported records may reorder keys or escape a timestamp. A borrowed
    // projection skips nested values and never mistakes one for the outer key.
    let record = serde_json::from_slice::<RecordTimestamp<'_>>(bytes).ok()?;
    parse_record_timestamp(record.timestamp)
}

#[derive(Deserialize)]
struct PayloadHeader<'a> {
    #[serde(rename = "type", borrow)]
    kind: Option<std::borrow::Cow<'a, str>>,
    #[serde(borrow)]
    role: Option<std::borrow::Cow<'a, str>>,
    #[serde(borrow)]
    info: Option<&'a RawValue>,
    #[serde(borrow)]
    usage: Option<&'a RawValue>,
}

impl RecordHeader<'_> {
    fn relevant(&self, payload: Option<&PayloadHeader<'_>>, enrich: bool) -> bool {
        match self.kind.as_deref() {
            Some("session_meta") => true,
            Some("turn_context" | "compacted") => enrich,
            Some("response_item" | "event_msg") if enrich => {
                let Some(payload) = payload else {
                    return false;
                };
                match (self.kind.as_deref(), payload.kind.as_deref()) {
                    (Some("response_item"), Some("message")) => {
                        payload.role.as_deref() == Some("user")
                    }
                    (Some("response_item"), Some("function_call" | "custom_tool_call"))
                    | (
                        Some("event_msg"),
                        Some(
                            "user_message" | "task_started" | "turn_started" | "context_compacted",
                        ),
                    ) => true,
                    _ => false,
                }
            }
            _ => false,
        }
    }
}

fn read_rollout(
    path: &Path,
    config: &Config,
    window: Window,
    diagnostics: &Diagnostics,
) -> FileScan {
    let enrich = config.enrich;
    let zone = config.timezone.zone();
    let mut reasoning = reasoning::Observer::default();
    let policy = ReadPolicy {
        compressed: compressed(path),
        capacity: 64 * 1024,
        retry_missing: Some(other_encoding),
        open_failure: Some("rollout open failed"),
        interrupted: |failure| {
            if failure.complete_lines > 0 {
                Interruption::KeepRecords(SkipKind::ReadInterrupted, "rollout read interrupted")
            } else {
                Interruption::RejectRecords(failure.incomplete("rollout read interrupted"))
            }
        },
        ..ReadPolicy::PLAIN
    };
    let mut file = FileScan::default();
    let rollout = &mut file.rollout;
    if let Some(id) = filename_id(path) {
        file.private_labels.insert(id.to_lowercase());
    }
    let mut turn = None;
    let result = jsonl::read(path, Some(diagnostics), policy, |line, path, _| {
        let bytes = line.bytes();
        let selected = if enrich {
            candidate(bytes)
        } else {
            META_TAG.find(bytes).is_some() || JSON_ESCAPE.find(bytes).is_some()
        };
        if !selected {
            if enrich
                && let Some(time) = skipped_timestamp(bytes)
                && rollout.earliest.is_none_or(|earliest| time < earliest)
            {
                // The fast path may see a valid timestamp before the point
                // where an interrupted write cut off the rest of the record.
                if serde_json::from_slice::<serde::de::IgnoredAny>(bytes).is_ok() {
                    rollout.files = 1;
                    rollout.earliest = Some(time);
                } else {
                    diagnostics.record(Skip::record(
                        path,
                        line.number(),
                        SkipKind::InvalidData,
                        "invalid JSON at candidate session start",
                    ));
                }
            }
            return ControlFlow::Continue(());
        }

        let Some(header) = line.record::<RecordHeader<'_>>(path, diagnostics, None) else {
            file.invalid_metadata |= META_TAG.find(bytes).is_some();
            return ControlFlow::Continue(());
        };
        let time = parse_record_timestamp(header.timestamp);
        rollout.files = 1;
        rollout.earliest = min_time(rollout.earliest, time);
        let payload = header
            .payload
            .and_then(|raw| serde_json::from_str::<PayloadHeader<'_>>(raw.get()).ok());
        if enrich {
            reasoning.record(&header, payload.as_ref(), window, zone);
        }
        if !header.relevant(payload.as_ref(), enrich) {
            return ControlFlow::Continue(());
        }
        let Some(record) = line.record::<Value>(path, diagnostics, None) else {
            file.invalid_metadata |= header.kind.as_deref() == Some("session_meta");
            return ControlFlow::Continue(());
        };

        if record["type"] == "session_meta" {
            let payload = &record["payload"];
            let cwd = text(&payload["cwd"]);
            let git = &payload["git"];
            let branch = &git["branch"];
            let valid = cwd.is_some()
                && (git.is_null() || git.is_object())
                && (branch.is_null() || branch.is_string());
            file.valid_metadata |= valid;
            file.invalid_metadata |= !valid;
            project_tokens(
                &mut file.project_tokens,
                cwd.unwrap_or_default(),
                text(branch).unwrap_or_default(),
            );

            let id = text(&payload["id"]).or_else(|| text(&payload["session_id"]));
            let parents = [
                &payload["forked_from_id"],
                &payload["parent_thread_id"],
                &payload["source"]["subagent"]["thread_spawn"]["parent_thread_id"],
            ];
            file.private_labels.extend(
                id.into_iter()
                    .chain(parents.into_iter().filter_map(text))
                    .map(|label| label.trim().to_lowercase()),
            );

            if !enrich && valid {
                return ControlFlow::Break(());
            }
            if rollout.session_id.is_none() {
                rollout.session_id = id.map(str::to_owned);
            }
            rollout.metadata_start = min_time(
                rollout.metadata_start,
                min_time(time, timestamp(&payload["timestamp"])),
            );
            rollout.parents = parents
                .into_iter()
                .filter_map(text)
                .map(str::to_owned)
                .collect();
            rollout.history_reference = payload
                .get("history_base")
                .is_some_and(|history| !history.is_null());
        } else if let Some(kind) = events::parse(&record, &mut turn) {
            if let Some(time) = time {
                rollout.events.push(Event { time, kind });
            } else {
                diagnostics.record(Skip::record(
                    path,
                    line.number(),
                    SkipKind::InvalidTimestamp,
                    "invalid event timestamp",
                ));
            }
        }
        ControlFlow::Continue(())
    });
    if let Err(error) = result {
        file.invalid_metadata |= !file.valid_metadata;
        error.record(path, diagnostics);
    }
    file.reasoning = reasoning.coverage;
    file
}
