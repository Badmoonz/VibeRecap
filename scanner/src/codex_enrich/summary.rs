use std::{
    cmp::Reverse,
    collections::{BTreeMap, HashSet},
};

use jiff::{Timestamp, civil::Date, tz::TimeZone};
use serde_json::{Value, json};

use super::{
    Enrichment, RetainedSession,
    events::{DOMAIN_TOPIC_COUNT, Event, Kind, OTHER, TOPICS},
};
use crate::{cli::Window, privacy::Names};

#[derive(Default)]
struct Count {
    events: usize,
    sessions: usize,
    last_session: Option<usize>,
}

impl Count {
    fn record(&mut self, session: usize) {
        self.events += 1;
        if self.last_session != Some(session) {
            self.sessions += 1;
            self.last_session = Some(session);
        }
    }
}

#[derive(Default)]
struct Day {
    count: Count,
    timestamps: Option<(Timestamp, Timestamp)>,
    tools: Vec<(Timestamp, &'static str)>,
}

impl Day {
    fn record(&mut self, session: usize, event: &Event) {
        self.count.record(session);
        let (first, last) = self.timestamps.get_or_insert((event.time, event.time));
        *first = (*first).min(event.time);
        *last = (*last).max(event.time);
        if let Kind::Tool { class, .. } = event.kind {
            self.tools.push((event.time, class));
        }
    }

    fn json(mut self, date: Date) -> Value {
        self.tools.sort_unstable();
        let mut counts = BTreeMap::new();
        for (_, class) in &self.tools {
            *counts.entry(class).or_insert(0_usize) += 1;
        }
        let top = counts
            .into_iter()
            .min_by_key(|(class, calls)| (Reverse(*calls), **class));
        let timeline_length = self.tools.len().min(16);
        let timeline: Vec<_> = (0..timeline_length)
            .map(|index| self.tools[index * self.tools.len() / timeline_length].1)
            .collect();
        let (first, last) = self.timestamps.expect("day has recorded events");
        let span = last.as_millisecond() - first.as_millisecond();
        json!({
            "date": date.to_string(),
            "sessions": self.count.sessions,
            "events": self.count.events,
            "spanMinutes": ((span + 30_000) / 60_000).max(1),
            "timelineClasses": timeline,
            "topClass": top.map_or(OTHER, |(class, _)| *class),
        })
    }
}

#[derive(Default)]
struct Behavior<'a> {
    observed_sessions: usize,
    observed_files: usize,
    starts: [u64; 24],
    calls: usize,
    calls_without_id: usize,
    prompts: usize,
    polite: usize,
    compactions: usize,
    tools: BTreeMap<&'static str, Count>,
    mcp: BTreeMap<&'a str, Count>,
    skills: BTreeMap<&'a str, Count>,
    topics: BTreeMap<&'static str, usize>,
    days: BTreeMap<Date, Day>,
    first_moves: BTreeMap<&'static str, (usize, Timestamp)>,
    pairs: BTreeMap<(&'static str, &'static str), (usize, Timestamp)>,
}

pub fn aggregate(
    enrichment: &mut Enrichment,
    sessions: Vec<RetainedSession<'_>>,
    window: Window,
    zone: &TimeZone,
    partial: bool,
) {
    let mut stats = Behavior::default();
    let mut mcp_names = Names::new(
        "private-mcp",
        "b",
        &enrichment.private_labels,
        enrichment.metadata_incomplete,
    );
    let mut skill_names = Names::new(
        "private-skill",
        "c",
        &enrichment.private_labels,
        enrichment.metadata_incomplete,
    );
    let events = || {
        sessions
            .iter()
            .flat_map(RetainedSession::events)
            .filter(|event| window.contains(event.time.to_zoned_datetime(zone.clone()).date()))
    };
    mcp_names.prepare(events().filter_map(|event| match &event.kind {
        Kind::Tool {
            mcp: Some(server), ..
        } => Some(server.as_str()),
        _ => None,
    }));
    skill_names.prepare(
        events()
            .filter_map(|event| match &event.kind {
                Kind::Prompt(prompt) => Some(prompt.skills.iter().map(String::as_str)),
                _ => None,
            })
            .flatten(),
    );

    for (session, retained) in sessions.iter().enumerate() {
        let start = retained
            .start
            .map(|time| time.to_zoned_datetime(zone.clone()))
            .filter(|start| window.contains(start.date()));
        if let Some(ref start) = start {
            stats.starts[start.hour() as usize] += 1;
        }
        let mut tools = Vec::new();
        let mut topic_scores = [0_usize; TOPICS.len()];
        let mut first_prompt = true;
        let mut observed = start.is_some();
        for event in retained.events() {
            let date = event.time.to_zoned_datetime(zone.clone()).date();
            if !window.contains(date) {
                continue;
            }
            observed = true;
            stats.days.entry(date).or_default().record(session, event);
            match &event.kind {
                Kind::Prompt(prompt) => {
                    stats.prompts += 1;
                    stats.polite += usize::from(prompt.polite);
                    for name in &prompt.skills {
                        stats
                            .skills
                            .entry(skill_names.get(name))
                            .or_default()
                            .record(session);
                    }
                    for &topic in &prompt.topics {
                        topic_scores[topic] += if !first_prompt {
                            1
                        } else if topic < DOMAIN_TOPIC_COUNT {
                            3
                        } else {
                            2
                        };
                    }
                    first_prompt = false;
                }
                Kind::Tool { class, mcp, id, .. } => {
                    stats.calls += 1;
                    stats.calls_without_id += usize::from(id.is_none());
                    stats.tools.entry(class).or_default().record(session);
                    tools.push((event.time, *class));
                    if let Some(server) = mcp {
                        stats
                            .mcp
                            .entry(mcp_names.get(server))
                            .or_default()
                            .record(session);
                    }
                }
                Kind::Compaction(_) => stats.compactions += 1,
            }
        }
        if observed {
            stats.observed_sessions += 1;
            stats.observed_files += retained.files;
        }
        // TOPICS lists domain topics first, then provides a stable order
        // among tied topics of the same kind.
        if let Some((topic, _)) = topic_scores
            .into_iter()
            .enumerate()
            .filter(|&(_, score)| score > 0)
            .min_by_key(|&(topic, score)| (Reverse(score), topic))
        {
            *stats.topics.entry(TOPICS[topic].0).or_default() += 1;
        }
        stats.record_transitions(&tools);
    }

    enrichment.allowed_mcp = stats.mcp.keys().map(|name| (*name).to_owned()).collect();
    enrichment.allowed_skills = stats.skills.keys().map(|name| (*name).to_owned()).collect();
    enrichment.behavior = stats.json(if partial { "partial" } else { "complete" });
}

impl Behavior<'_> {
    fn record_transitions(&mut self, tools: &[(Timestamp, &'static str)]) {
        if let Some(&(time, class)) = tools.first()
            && tools
                .iter()
                .take_while(|(other, _)| *other == time)
                .all(|(_, other)| *other == class)
        {
            record_transition(&mut self.first_moves, class, time);
        }

        let mut seen = HashSet::new();
        for &[from, to] in tools.array_windows::<2>() {
            if from.0 < to.0 && from.1 != to.1 && seen.insert((from.1, to.1)) {
                record_transition(&mut self.pairs, (from.1, to.1), from.0);
            }
        }
    }

    fn json(self, status: &str) -> Value {
        let first = best_transition(&self.first_moves);
        let pair = best_transition(&self.pairs);
        let peak = self
            .days
            .into_iter()
            .max_by_key(|(date, day)| (day.count.sessions, day.count.events, *date))
            .map(|(date, day)| day.json(date));
        let mut topics: Vec<_> = self
            .topics
            .into_iter()
            .filter(|&(_, sessions)| sessions >= 2)
            .collect();
        topics.sort_unstable_by_key(|&(topic, sessions)| (Reverse(sessions), topic));
        json!({
            "source": "codex",
            "status": status,
            "observedFiles": self.observed_files,
            "observedSessions": self.observed_sessions,
            "totalToolCalls": self.calls,
            "toolCallsWithoutCallId": self.calls_without_id,
            "humanPromptsCount": self.prompts,
            "compactionsCount": self.compactions,
            "politenessCount": self.polite,
            "hourlyStarts24": (self.observed_sessions != 0).then_some(self.starts),
            "toolClassCounts": sorted_counts(self.tools).map(|(class, count)| {
                json!({ "toolClass": class, "calls": count.events, "sessions": count.sessions })
            }).collect::<Vec<_>>(),
            "firstMoveClass": first.map(|(class, _)| class),
            "firstMoveCount": first.map_or(0, |(_, sessions)| sessions),
            "firstMoveSessionsTotal": self.first_moves.values().map(|(count, _)| count).sum::<usize>(),
            "signaturePairFrom": pair.map(|((from, _), _)| from),
            "signaturePairTo": pair.map(|((_, to), _)| to),
            "signatureSessions": pair.map_or(0, |(_, sessions)| sessions),
            "topMcpServers": sorted_counts(self.mcp).map(|(name, count)| {
                json!({ "name": name, "calls": count.events, "sessions": count.sessions })
            }).collect::<Vec<_>>(),
            "topSkills": sorted_counts(self.skills).map(|(name, count)| {
                json!({ "name": name, "mentions": count.events, "sessions": count.sessions })
            }).collect::<Vec<_>>(),
            "engineeringTopics": topics.into_iter().map(|(topic, sessions)| {
                json!({ "topic": topic, "sessions": sessions })
            }).collect::<Vec<_>>(),
            "peakDay": peak,
        })
    }
}

fn sorted_counts(counts: BTreeMap<&str, Count>) -> impl Iterator<Item = (&str, Count)> {
    let mut counts: Vec<_> = counts.into_iter().collect();
    counts.sort_unstable_by_key(|(name, count)| (Reverse(count.events), *name));
    counts.into_iter()
}

fn record_transition<K: Ord>(
    counts: &mut BTreeMap<K, (usize, Timestamp)>,
    key: K,
    time: Timestamp,
) {
    let count = counts.entry(key).or_insert((0, time));
    count.0 += 1;
    count.1 = count.1.min(time);
}

fn best_transition<K: Copy + Ord>(counts: &BTreeMap<K, (usize, Timestamp)>) -> Option<(K, usize)> {
    counts
        .iter()
        .min_by_key(|&(key, &(sessions, time))| (Reverse(sessions), time, *key))
        .map(|(&key, &(sessions, _))| (key, sessions))
}
