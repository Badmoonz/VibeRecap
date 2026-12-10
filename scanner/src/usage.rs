use std::{cmp::Reverse, collections::BTreeMap};

use ccusage_adapter_common::{rows::RowUsage, source::LoadKind};
use ccusage_core::{Diagnostics, ModelBreakdown};
use jiff::{Span, civil::Date};
use serde::Serialize;
use serde_json::{Value, json};

use crate::{
    cli::{Config, Error, Period, Window},
    codex_enrich::Enrichment,
    privacy::{Names, is_public_model},
    sources::{self, Reports, ScanDiagnostics},
};

pub fn load(config: &Config) -> Result<(Window, Reports, Reports), Error> {
    let today = config.today();
    let mut days = None;
    let window = match config.period {
        Period::All => {
            let reports = sources::load(&config.sources, &config.shared(None), LoadKind::Day);
            let bounds = observed_bounds(&reports);
            days = Some(reports);
            let (start, end) = bounds.unwrap_or((today, today));
            Window {
                start,
                end,
                year: None,
            }
        }
        Period::Auto => {
            let previous_year = today.year() - 1;
            if today.month() <= 2 && previous_year >= 1 {
                let previous = Window::year(previous_year);
                let reports = sources::load(
                    &config.sources,
                    &config.shared(Some(previous)),
                    LoadKind::Day,
                );
                if usage_dates(&reports, false).any(|date| previous.contains(date)) {
                    days = Some(reports);
                }
            }
            Window::year(if days.is_some() {
                previous_year
            } else {
                today.year()
            })
        }
        Period::Year(year) => Window::year(year),
        Period::Last365Days => Window {
            start: today
                .checked_sub(Span::new().days(364))
                .map_err(|_| Error::operation("report window exceeds supported dates"))?,
            end: today,
            year: None,
        },
    };
    if window.start.year() < 1 || window.end.year() < 1 {
        return Err(Error::operation("report window exceeds supported dates"));
    }
    let shared = config.shared((!matches!(config.period, Period::All)).then_some(window));
    let days = days.unwrap_or_else(|| sources::load(&config.sources, &shared, LoadKind::Day));
    let sessions = sources::load(&config.sources, &shared, LoadKind::Session);
    Ok((window, days, sessions))
}

fn usage_dates(reports: &Reports, include_zero_total: bool) -> impl Iterator<Item = Date> + '_ {
    reports
        .values()
        .filter_map(|report| report.as_ref().ok())
        .flat_map(|report| &report.rows)
        .filter(move |row| {
            row.total_tokens > 0
                || (include_zero_total && TokenTotals::from(&row.usage).has_usage())
        })
        .filter_map(|row| row.period.parse().ok())
}

fn observed_bounds(reports: &Reports) -> Option<(Date, Date)> {
    usage_dates(reports, true).fold(None, |bounds, date| {
        Some(bounds.map_or((date, date), |(first, last): (Date, Date)| {
            (first.min(date), last.max(date))
        }))
    })
}

pub struct Summary {
    pub sources: Vec<Value>,
    pub usage: Value,
    pub period: Value,
}

#[derive(Default)]
struct Quarter {
    tokens: u64,
    models: BTreeMap<String, u64>,
}

#[derive(Default, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
struct TokenTotals {
    #[serde(skip)]
    tokens: u64,
    input_tokens: u64,
    output_tokens: u64,
    cache_creation_tokens: u64,
    cache_read_tokens: u64,
    breakdown_inconsistent: bool,
}

impl TokenTotals {
    fn new(tokens: u64, input: u64, output: u64, creation: u64, read: u64) -> Self {
        let sum = u128::from(input) + u128::from(output) + u128::from(creation) + u128::from(read);
        Self {
            tokens,
            input_tokens: input,
            output_tokens: output,
            cache_creation_tokens: creation,
            cache_read_tokens: read,
            breakdown_inconsistent: sum > u128::from(tokens),
        }
    }

    fn has_usage(self) -> bool {
        self.tokens > 0 || self.breakdown_inconsistent
    }

    fn merge(&mut self, other: Self) {
        add(&mut self.tokens, other.tokens);
        add(&mut self.input_tokens, other.input_tokens);
        add(&mut self.output_tokens, other.output_tokens);
        add(&mut self.cache_creation_tokens, other.cache_creation_tokens);
        add(&mut self.cache_read_tokens, other.cache_read_tokens);
        // Keep source contradictions even if other rows offset them.
        self.breakdown_inconsistent |= other.breakdown_inconsistent;
    }

    fn with_breakdown(self, fields: Value) -> Value {
        #[derive(Serialize)]
        struct Slice {
            #[serde(flatten)]
            fields: Value,
            #[serde(flatten)]
            breakdown: TokenTotals,
        }
        json!(Slice {
            fields,
            breakdown: self
        })
    }
}

impl From<&RowUsage> for TokenTotals {
    fn from(row: &RowUsage) -> Self {
        Self::new(
            row.total_tokens,
            row.input_tokens,
            row.output_tokens,
            row.cache_creation_tokens,
            row.cache_read_tokens,
        )
    }
}

impl From<&ModelBreakdown> for TokenTotals {
    fn from(row: &ModelBreakdown) -> Self {
        Self::new(
            row.total_tokens(),
            row.input_tokens,
            row.output_tokens,
            row.cache_creation_tokens,
            row.cache_read_tokens,
        )
    }
}

pub fn summarize(
    config: &Config,
    window: Window,
    days: &Reports,
    sessions: &Reports,
    enrichment: &Enrichment,
    codex_diagnostics: &Diagnostics,
    diagnostics: &mut ScanDiagnostics,
) -> Result<Summary, Error> {
    let mut labels = Names::new("custom-model", "a", &enrichment.private_labels, false);
    labels.prepare_models(
        config
            .sources
            .iter()
            .filter_map(|source| {
                let id = source.id();
                days[id].as_ref().ok().map(|day| (id, day))
            })
            .flat_map(|(id, day)| {
                let mask = ScanDiagnostics::read_skips(&day.diagnostics) != 0
                    || sessions[id].as_ref().map_or(true, |session| {
                        ScanDiagnostics::read_skips(&session.diagnostics) != 0
                            || match id {
                                "codex" => {
                                    enrichment.metadata_incomplete || session.rows.is_empty()
                                }
                                "pi" => {
                                    session.rows.is_empty()
                                        || session.rows.iter().any(|row| {
                                            row.metadata
                                                .as_ref()
                                                .and_then(|meta| meta.project_path.as_deref())
                                                .is_none_or(|path| path.trim().is_empty())
                                        })
                                }
                                _ => false,
                            }
                    });
                // Only Pi provides unified project paths at this pin. Codex
                // obtains its own through session_meta. Other adapters report
                // usage without proving that a model label is safe to publish.
                let public_only = !matches!(id, "pi" | "codex");
                day.rows
                    .iter()
                    .flat_map(|row| &row.model_breakdowns)
                    .map(move |model| {
                        let name = model.model_name.as_str();
                        (name, mask || (public_only && !is_public_model(name)))
                    })
            }),
    );

    let mut calendar = BTreeMap::<Date, TokenTotals>::new();
    let mut quarters = BTreeMap::<(i16, i8), Quarter>::new();
    let mut models = BTreeMap::<String, TokenTotals>::new();
    let mut agents = Vec::new();
    let mut statuses = Vec::new();
    let mut failed = false;

    let mut total = TokenTotals::default();
    let mut reasoning = None;
    let mut reasoning_covered = true;
    let mut reported_sessions = 0_usize;

    for source in &config.sources {
        let id = source.id();
        let label = if id == "claude" {
            "Claude Code"
        } else {
            source.label()
        };
        let (day, session) = (&days[id], &sessions[id]);
        let mut detected = false;
        let mut errors = 0;
        let merged = Diagnostics::new(id);
        for result in [day, session] {
            match result {
                Ok(data) => {
                    detected |= data.detected;
                    merged.merge(&data.diagnostics);
                }
                Err(_) => errors += 1,
            }
        }
        if id == "codex" {
            merged.merge(codex_diagnostics);
        }
        let skipped_items = sources::skips(&merged).saturating_add(errors);
        diagnostics.record(&merged);
        diagnostics.read_errors_count = diagnostics.read_errors_count.saturating_add(errors);

        let mut agent = TokenTotals::default();
        if let Ok(report) = day {
            for row in &report.rows {
                let date = row
                    .period
                    .parse::<Date>()
                    .map_err(|_| Error::operation("adapter returned an invalid day"))?;
                if !window.contains(date) {
                    continue;
                }
                let row_totals = TokenTotals::from(&row.usage);
                agent.merge(row_totals);
                if row_totals.has_usage() {
                    calendar.entry(date).or_default().merge(row_totals);
                } else if row.model_breakdowns.is_empty() {
                    continue;
                }

                let quarter = quarters
                    .entry((date.year(), (date.month() - 1) / 3 + 1))
                    .or_default();
                add(&mut quarter.tokens, row.total_tokens);
                for model in &row.model_breakdowns {
                    let name = labels.get(&model.model_name);
                    let model_totals = TokenTotals::from(model);
                    models
                        .entry(name.to_owned())
                        .or_default()
                        .merge(model_totals);
                    add(
                        quarter.models.entry(name.to_owned()).or_default(),
                        model_totals.tokens,
                    );
                }
            }
        }

        let session_rows = session
            .as_ref()
            .ok()
            .map_or(&[][..], |data| data.rows.as_slice());
        let session_count = session_rows.len();
        reported_sessions += session_count;
        total.merge(agent);
        if agent.has_usage() {
            // Codex normalizes missing reasoning to zero. Trust its deduplicated
            // session sum only when the raw rollout pass proves coverage.
            reasoning_covered &= errors == 0
                && skipped_items == 0
                && !session_rows.is_empty()
                && (id != "codex" || enrichment.codex_reasoning_complete);
            for row in session_rows {
                match row
                    .metadata
                    .as_ref()
                    .and_then(|meta| meta.reasoning_output_tokens)
                {
                    Some(count) => add(reasoning.get_or_insert(0), count),
                    None => reasoning_covered = false,
                }
            }
        }

        let has_rows = agent.has_usage() || session_count > 0;
        let read_failed = ScanDiagnostics::read_skips(&merged) != 0;
        failed |= errors != 0 || read_failed;
        let status = if !has_rows && (errors != 0 || read_failed) {
            "failed"
        } else if skipped_items != 0 {
            "partial"
        } else if has_rows {
            "ok"
        } else if detected {
            "empty"
        } else {
            "absent"
        };
        statuses.push(
            json!({ "id": id, "label": label, "status": status, "skippedItems": skipped_items }),
        );
        if has_rows {
            agents.push(agent.with_breakdown(json!({
                "id": id, "label": label, "tokens": agent.tokens, "reportedSessions": session_count
            })));
        }
    }
    if failed && calendar.is_empty() {
        return Err(Error::read(
            "source read failed and no usable usage was available",
        ));
    }

    let model_tokens = models
        .values()
        .map(|row| row.tokens)
        .fold(0_u64, u64::saturating_add);
    let attribution = if model_tokens > total.tokens {
        "inconsistent"
    } else if model_tokens < total.tokens {
        "partial"
    } else {
        "complete"
    };
    let quarterly_models = quarters
        .into_iter()
        .map(|((year, quarter), data)| {
            let models = sorted_models(data.models, |tokens| *tokens)
                .map(|(model, tokens)| json!({ "model": model, "tokens": tokens }))
                .collect::<Vec<_>>();
            json!({
                "quarter": format!("{year:04}-Q{quarter}"),
                "totalTokens": data.tokens,
                "topModel": models.first().map(|model| &model["model"]),
                "models": models,
            })
        })
        .collect::<Vec<_>>();

    let mut months = BTreeMap::<(i16, i8), (usize, TokenTotals)>::new();
    let mut active_dates = Vec::new();
    for (&date, &day) in &calendar {
        let (days, month) = months.entry((date.year(), date.month())).or_default();
        month.merge(day);
        if day.tokens > 0 {
            *days += 1;
            active_dates.push(date);
        }
    }
    let months = months
        .into_iter()
        .map(|((year, month), (days, totals))| {
            totals.with_breakdown(json!({
            "month": format!("{year:04}-{month:02}"), "activeDays": days, "tokens": totals.tokens
        }))
        })
        .collect::<Vec<_>>();
    let active_days = active_dates.len();
    let span_days = if let (Some(&first), Some(&last)) = (active_dates.first(), active_dates.last())
    {
        i64::from(first.until(last).expect("valid dates").get_days()) + 1
    } else {
        0
    };
    let (streak_days, streak_start, streak_end) = longest_streak(active_dates.into_iter());
    let calendar = calendar
        .into_iter()
        .map(|(date, totals)| {
            totals.with_breakdown(json!({ "date": date.to_string(), "tokens": totals.tokens }))
        })
        .collect::<Vec<_>>();
    let read = u128::from(total.cache_read_tokens);
    let denom = u128::from(total.input_tokens) + u128::from(total.cache_creation_tokens) + read;
    let cache_rate = (denom > 0).then(|| ((read * 100 + denom / 2) / denom) as u64);
    let empty = total.tokens == 0 && active_days == 0;
    let models = sorted_models(models, |row| row.tokens)
        .map(|(model, totals)| {
            totals.with_breakdown(json!({ "model": model, "tokens": totals.tokens }))
        })
        .collect::<Vec<_>>();

    Ok(Summary {
        sources: statuses,
        period: json!({
            "mode": config.period.mode(),
            "year": window.year,
            "startDate": window.start.to_string(),
            "endDate": window.end.to_string(),
            "spanDays": span_days,
            "shortHistory": !empty && (active_days < 5 || (reported_sessions < 5 && span_days < 30)),
            "empty": empty,
        }),
        usage: total.with_breakdown(json!({
            "totalTokens": total.tokens,
            "cacheHitRatePct": cache_rate,
            "reasoningOutputTokens": reasoning.filter(|_| reasoning_covered),
            "reportedSessions": reported_sessions,
            "activeDays": active_days,
            "longestStreakDays": streak_days,
            "longestStreakStart": streak_start,
            "longestStreakEnd": streak_end,
            "modelAttributionStatus": attribution,
            "unattributedModelTokens": total.tokens.saturating_sub(model_tokens),
            "days": calendar,
            "months": months,
            "models": models,
            "quarterlyModels": quarterly_models,
            "agents": agents,
        })),
    })
}

fn add(total: &mut u64, count: u64) {
    *total = total.saturating_add(count);
}

fn sorted_models<T>(
    models: BTreeMap<String, T>,
    tokens: impl Fn(&T) -> u64,
) -> impl Iterator<Item = (String, T)> {
    let mut models: Vec<_> = models.into_iter().collect();
    models.sort_unstable_by(|(a, first), (b, second)| {
        (Reverse(tokens(first)), a).cmp(&(Reverse(tokens(second)), b))
    });
    models.into_iter()
}

fn longest_streak(dates: impl Iterator<Item = Date>) -> (u64, Option<String>, Option<String>) {
    let mut best = (0, None, None);
    let mut start = None;
    let mut prev: Option<Date> = None;
    let mut count = 0;
    for day in dates {
        if prev.is_none_or(|prev| prev.tomorrow().ok() != Some(day)) {
            start = Some(day);
            count = 0;
        }
        count += 1;
        prev = Some(day);
        if count > best.0 {
            best = (count, start, prev);
        }
    }
    (
        best.0,
        best.1.map(|date| date.to_string()),
        best.2.map(|date| date.to_string()),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use ccusage_adapter_common::{
        rows::{RowUsage, SourceRow},
        source::{LoadedRows, UsageSource},
    };
    use ccusage_core::cli::ReportTimezone;

    fn report(id: &'static str, model: &str) -> LoadedRows {
        LoadedRows {
            rows: vec![SourceRow {
                agent: id,
                usage: RowUsage {
                    period: "2026-01-01".into(),
                    models_used: vec![model.into()],
                    input_tokens: 10,
                    output_tokens: 0,
                    cache_creation_tokens: 0,
                    cache_read_tokens: 0,
                    total_tokens: 10,
                    total_cost: 0.0,
                    model_breakdowns: vec![ModelBreakdown {
                        model_name: model.into(),
                        input_tokens: 10,
                        ..ModelBreakdown::default()
                    }],
                },
                metadata: None,
            }],
            detected: true,
            diagnostics: Diagnostics::new(id),
        }
    }

    #[test]
    fn successful_day_with_failed_sessions_masks_only_models_with_uncertain_coverage() {
        let selected: Vec<&dyn UsageSource> = vec![
            &ccusage_adapter_claude::SOURCE,
            &ccusage_adapter_pi::SOURCE,
            &ccusage_adapter_opencode::SOURCE,
        ];
        let config = Config {
            sources: selected,
            period: Period::Year(2026),
            now: "2026-01-02T12:00:00Z".parse().unwrap(),
            timezone: ReportTimezone::UTC,
            roots: vec![],
            enrich: false,
            has_codex: false,
        };
        let days = Reports::from([
            ("claude", Ok(report("claude", "claude-private-project"))),
            ("pi", Ok(report("pi", "pi-private-project"))),
            ("opencode", Ok(report("opencode", "gemini-2.5-pro"))),
        ]);
        for pi_session in [
            Err(ccusage_core::cli_error("synthetic Session error")),
            Ok(report("pi", "pi-private-project")), // Pi normally exposes project_path, but this row lost it.
        ] {
            let sessions = Reports::from([
                (
                    "claude",
                    Err(ccusage_core::cli_error("synthetic Session error")),
                ),
                ("pi", pi_session),
                ("opencode", Ok(report("opencode", "gemini-2.5-pro"))),
            ]);
            let mut diagnostics = ScanDiagnostics::default();
            let summary = summarize(
                &config,
                Window::year(2026),
                &days,
                &sessions,
                &Enrichment::default(),
                &Diagnostics::new("codex"),
                &mut diagnostics,
            )
            .unwrap();
            assert_eq!(summary.sources[0]["status"], "partial");
            assert_eq!(summary.usage["totalTokens"], 30);
            assert_eq!(
                summary.usage["models"],
                json!(["custom-model-1", "custom-model-2", "gemini-2.5-pro"].map(|model| {
                    json!({
                        "model": model, "tokens": 10, "inputTokens": 10, "outputTokens": 0,
                        "cacheCreationTokens": 0, "cacheReadTokens": 0, "breakdownInconsistent": false
                    })
                }))
            );
        }
    }
    #[test]
    fn zero_total_observations_extend_all_bounds_and_split_streaks_without_counting_as_active() {
        let config = Config {
            sources: vec![&ccusage_adapter_claude::SOURCE],
            period: Period::All,
            now: "2026-01-02T12:00:00Z".parse().unwrap(),
            timezone: ReportTimezone::UTC,
            roots: vec![],
            enrich: false,
            has_codex: false,
        };
        let mut report = report("claude", "claude-sonnet-4-5");
        report.rows = [
            ("2025-12-31", 0, 7),
            ("2026-01-01", 5, 5),
            ("2026-01-02", 0, 4),
            ("2026-01-03", 6, 6),
        ]
        .map(|(date, total, input)| {
            let mut row = report.rows[0].clone();
            row.period = date.into();
            row.total_tokens = total;
            row.input_tokens = input;
            row.model_breakdowns.clear();
            row
        })
        .into();
        let days = Reports::from([("claude", Ok(report))]);
        let (start, end) = observed_bounds(&days).unwrap();
        let window = Window {
            start,
            end,
            year: None,
        };
        let sessions = Reports::from([(
            "claude",
            Ok(LoadedRows {
                rows: vec![],
                detected: true,
                diagnostics: Diagnostics::new("claude"),
            }),
        )]);
        let summary = summarize(
            &config,
            window,
            &days,
            &sessions,
            &Enrichment::default(),
            &Diagnostics::new("codex"),
            &mut ScanDiagnostics::default(),
        )
        .unwrap();
        assert_eq!(summary.period["startDate"], "2025-12-31");
        assert_eq!(summary.period["endDate"], "2026-01-03");
        assert_eq!(summary.period["spanDays"], 3);
        assert_eq!(summary.usage["activeDays"], 2);
        assert_eq!(summary.usage["longestStreakDays"], 1);
        assert_eq!(summary.usage["inputTokens"], 22);
        assert_eq!(summary.usage["totalTokens"], 11);
        assert_eq!(summary.usage["breakdownInconsistent"], true);
        assert_eq!(
            summary.usage["days"][0],
            json!({
                "date": "2025-12-31", "tokens": 0, "inputTokens": 7, "outputTokens": 0,
                "cacheCreationTokens": 0, "cacheReadTokens": 0, "breakdownInconsistent": true
            })
        );
        assert_eq!(summary.usage["days"][2]["tokens"], 0);
        assert_eq!(summary.usage["days"][2]["breakdownInconsistent"], true);
        assert_eq!(summary.usage["months"][0]["activeDays"], 0);
        assert_eq!(summary.usage["months"][0]["inputTokens"], 7);
        assert_eq!(summary.usage["months"][0]["breakdownInconsistent"], true);
        assert_eq!(summary.usage["months"][1]["activeDays"], 2);
        assert_eq!(summary.usage["months"][1]["inputTokens"], 15);
        assert_eq!(summary.usage["months"][1]["breakdownInconsistent"], true);
        assert_eq!(summary.usage["agents"][0]["inputTokens"], 22);
        assert_eq!(summary.usage["agents"][0]["breakdownInconsistent"], true);
        assert_eq!(
            summary.usage["quarterlyModels"][0],
            json!({
                "quarter": "2025-Q4", "totalTokens": 0, "topModel": null, "models": []
            })
        );
    }
}
