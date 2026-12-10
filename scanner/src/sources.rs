use std::{collections::HashMap, thread};

use ccusage_adapter_common::{
    claims,
    source::{LoadKind, LoadRequest, LoadedRows, ProgressOwner, UsageSource},
};
use ccusage_core::{Diagnostics, SkipKind, cli::SharedArgs};

use crate::progress;

use ccusage_adapter_claude as claude;
use ccusage_adapter_opencode as opencode;

pub static SOURCES: [&dyn UsageSource; 20] = [
    &claude::SOURCE,
    &ccusage_adapter_codex::SOURCE,
    &opencode::SOURCE,
    &ccusage_adapter_amp::SOURCE,
    &ccusage_adapter_droid::SOURCE,
    &ccusage_adapter_codebuff::SOURCE,
    &ccusage_adapter_hermes::SOURCE,
    &ccusage_adapter_pi::SOURCE,
    &ccusage_adapter_goose::SOURCE,
    &ccusage_adapter_openclaw::SOURCE,
    &ccusage_adapter_kilo::SOURCE,
    &ccusage_adapter_copilot::SOURCE,
    &ccusage_adapter_gemini::SOURCE,
    &ccusage_adapter_antigravity::SOURCE,
    &ccusage_adapter_kimi::SOURCE,
    &ccusage_adapter_qwen::SOURCE,
    &ccusage_adapter_grok::SOURCE,
    &ccusage_adapter_zcode::SOURCE,
    &ccusage_adapter_cline::SOURCE,
    &ccusage_adapter_dsh::SOURCE,
];

pub type Reports = HashMap<&'static str, ccusage_core::Result<LoadedRows>>;

pub fn load(sources: &[&dyn UsageSource], shared: &SharedArgs, kind: LoadKind) -> Reports {
    let phase = match kind {
        LoadKind::Day => "usage_days",
        LoadKind::Session => "usage_sessions",
    };
    let total = sources.len();
    let request = LoadRequest {
        kind,
        shared,
        options: Default::default(),
        pricing: None,
        progress: ProgressOwner::Caller,
    };
    let paired = ["claude", "opencode"]
        .iter()
        .all(|id| sources.iter().any(|source| source.id() == *id));
    let mut reports = Reports::new();
    let mut completed = 0_usize;
    if paired {
        progress::usage(phase, completed, total, "claude+opencode");
        let (tx, rx) = claims::channel();
        thread::scope(|scope| {
            let claude = scope.spawn(|| claude::SOURCE.load_with_claims(&request, tx));
            let opencode = scope.spawn(|| opencode::SOURCE.load_with_claims(&request, rx));
            for (id, worker) in [("claude", claude), ("opencode", opencode)] {
                reports.insert(
                    id,
                    worker
                        .join()
                        .unwrap_or_else(|_| Err(ccusage_core::cli_error("adapter worker failed"))),
                );
                completed += 1;
                progress::usage(phase, completed, total, id);
            }
        });
    }
    for source in sources {
        if reports.contains_key(source.id()) {
            continue;
        }
        progress::usage(phase, completed, total, source.id());
        reports.insert(source.id(), source.load_rows(&request));
        completed += 1;
        progress::usage(phase, completed, total, source.id());
    }
    reports
}

#[derive(Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanDiagnostics {
    pub read_errors_count: u64,
    pub malformed_lines_count: u64,
    pub skipped_files_count: u64,
}

pub fn skips(d: &Diagnostics) -> u64 {
    [
        SkipKind::Unreadable,
        SkipKind::ReadInterrupted,
        SkipKind::UndecodedUsage,
        SkipKind::InvalidTimestamp,
        SkipKind::Invariant,
        SkipKind::InvalidData,
        SkipKind::UnreadableForkParent,
        SkipKind::MissingForkParent,
    ]
    .into_iter()
    .fold(0_u64, |sum, kind| sum.saturating_add(d.skipped(kind)))
}

impl ScanDiagnostics {
    pub fn read_skips(d: &Diagnostics) -> u64 {
        d.skipped(SkipKind::Unreadable)
            .saturating_add(d.skipped(SkipKind::ReadInterrupted))
    }

    pub fn record(&mut self, d: &Diagnostics) {
        let reads = Self::read_skips(d);
        let malformed = d
            .skipped(SkipKind::UndecodedUsage)
            .saturating_add(d.skipped(SkipKind::InvalidTimestamp))
            .saturating_add(d.skipped(SkipKind::InvalidData))
            .saturating_add(d.skipped(SkipKind::Invariant));
        self.read_errors_count = self.read_errors_count.saturating_add(reads);
        self.malformed_lines_count = self.malformed_lines_count.saturating_add(malformed);
        self.skipped_files_count = self
            .skipped_files_count
            .saturating_add(d.skipped(SkipKind::Unreadable));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn registry_matches_built_in_agent_names_in_order() {
        let registered = SOURCES.map(|source| source.id());
        assert_eq!(
            registered.as_slice(),
            ccusage_core::cli::BUILT_IN_AGENT_NAMES
        );
    }
}
