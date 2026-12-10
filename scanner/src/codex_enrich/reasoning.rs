use ccusage_core::{TimestampMs, date_at, parse_ts_timestamp};
use jiff::tz::TimeZone;
use serde::{Deserialize, Deserializer, de::Visitor};
use serde_json::value::RawValue;

use super::{PayloadHeader, RecordHeader, Window};

#[derive(Default)]
pub(super) struct Coverage {
    seen: bool,
    missing: bool,
}

impl Coverage {
    pub(super) fn merge(&mut self, other: Self) {
        self.seen |= other.seen;
        self.missing |= other.missing;
    }

    pub(super) fn complete(&self) -> bool {
        self.seen && !self.missing
    }

    fn observe(&mut self, date: Option<bool>, explicit: bool) {
        match date {
            Some(true) => {
                self.seen = true;
                self.missing |= !explicit;
            }
            None => self.missing = true,
            Some(false) => {}
        }
    }
}

#[derive(Clone, Copy, Default)]
struct Sample {
    // In the same order as the pinned adapter's normalized usage counters.
    input: u64,
    output: u64,
    cache_read: u64,
    cache_creation: u64,
    reasoning: Option<u64>,
    total_tokens: u64,
}

impl Sample {
    fn components(self) -> [u64; 5] {
        [
            self.input,
            self.output,
            self.cache_read,
            self.cache_creation,
            self.reasoning.unwrap_or(0),
        ]
    }

    fn differs_from(self, previous: Self) -> bool {
        self.total_tokens != previous.total_tokens || self.components() != previous.components()
    }

    fn advanced(self, previous: Self) -> bool {
        self.components()
            .into_iter()
            .zip(previous.components())
            .any(|(current, before)| current > before)
    }
}

#[derive(Default)]
struct UsageCount(Option<u64>);

impl<'de> Deserialize<'de> for UsageCount {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        struct CountVisitor;

        impl Visitor<'_> for CountVisitor {
            type Value = UsageCount;

            fn expecting(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                formatter.write_str("a Codex usage counter")
            }

            fn visit_u64<E>(self, value: u64) -> Result<UsageCount, E> {
                Ok(UsageCount(Some(value)))
            }

            fn visit_str<E>(self, value: &str) -> Result<UsageCount, E> {
                Ok(UsageCount(value.trim().parse().ok()))
            }

            fn visit_unit<E>(self) -> Result<UsageCount, E> {
                Ok(UsageCount(None))
            }

            // Match the pinned adapter: these scalar shapes are missing.
            // Containers are invalid and fail the coverage probe.
            fn visit_i64<E>(self, _: i64) -> Result<UsageCount, E> {
                Ok(UsageCount(None))
            }

            fn visit_f64<E>(self, _: f64) -> Result<UsageCount, E> {
                Ok(UsageCount(None))
            }

            fn visit_bool<E>(self, _: bool) -> Result<UsageCount, E> {
                Ok(UsageCount(None))
            }
        }

        deserializer.deserialize_any(CountVisitor)
    }
}

#[derive(Default, Deserialize)]
#[serde(default)]
struct RawUsage {
    input_tokens: UsageCount,
    prompt_tokens: UsageCount,
    input: UsageCount,
    output_tokens: UsageCount,
    completion_tokens: UsageCount,
    output: UsageCount,
    cached_input_tokens: UsageCount,
    cache_read_input_tokens: UsageCount,
    cached_tokens: UsageCount,
    cache_write_input_tokens: UsageCount,
    cache_creation_input_tokens: UsageCount,
    reasoning_output_tokens: UsageCount,
    reasoning_tokens: UsageCount,
    total_tokens: UsageCount,
}

impl RawUsage {
    fn sample(self) -> Sample {
        let input = self
            .input_tokens
            .0
            .or(self.prompt_tokens.0)
            .or(self.input.0)
            .unwrap_or(0);
        let output = self
            .output_tokens
            .0
            .or(self.completion_tokens.0)
            .or(self.output.0)
            .unwrap_or(0);
        let cache_read = self
            .cached_input_tokens
            .0
            .or(self.cache_read_input_tokens.0)
            .or(self.cached_tokens.0)
            .unwrap_or(0)
            .min(input);
        let cache_creation = self
            .cache_write_input_tokens
            .0
            .or(self.cache_creation_input_tokens.0)
            .unwrap_or(0)
            .min(input - cache_read);
        Sample {
            input,
            output,
            cache_read,
            cache_creation,
            reasoning: self.reasoning_output_tokens.0.or(self.reasoning_tokens.0),
            total_tokens: self
                .total_tokens
                .0
                .filter(|&total| total > 0)
                .unwrap_or_else(|| input.saturating_add(output)),
        }
    }
}

#[derive(Deserialize)]
struct TokenCountInfo {
    last_token_usage: Option<RawUsage>,
    total_token_usage: Option<RawUsage>,
}

#[derive(Deserialize)]
struct ResultFields<'a> {
    #[serde(borrow)]
    usage: Option<&'a RawValue>,
    #[serde(borrow)]
    timestamp: Option<&'a RawValue>,
    #[serde(borrow)]
    created_at: Option<&'a RawValue>,
    #[serde(rename = "createdAt", borrow)]
    created_at_camel: Option<&'a RawValue>,
}

impl ResultFields<'_> {
    fn time(&self) -> Option<TimestampMs> {
        usage_timestamp(self.timestamp)
            .or_else(|| usage_timestamp(self.created_at))
            .or_else(|| usage_timestamp(self.created_at_camel))
    }
}

fn usage_timestamp(raw: Option<&RawValue>) -> Option<TimestampMs> {
    let text = raw?.get();
    if text.starts_with('"') {
        let value: std::borrow::Cow<'_, str> = serde_json::from_str(text).ok()?;
        return parse_ts_timestamp(value.trim());
    }
    let number = text.parse::<u64>().ok()?;
    let millis = if number > 10_000_000_000 {
        number
    } else {
        number.checked_mul(1_000)?
    };
    TimestampMs::from_instant_millis(i64::try_from(millis).ok()?)
}

#[derive(Default)]
pub(super) struct Observer {
    pub(super) coverage: Coverage,
    previous_totals: Option<Sample>,
}

impl Observer {
    pub(super) fn record(
        &mut self,
        header: &RecordHeader<'_>,
        payload: Option<&PayloadHeader<'_>>,
        window: Window,
        zone: &TimeZone,
    ) {
        if self.coverage.missing {
            return;
        }
        let in_window = |time: Option<TimestampMs>| {
            date_at(time?, zone)
                .civil()
                .map(|date| window.contains(date))
        };
        let outer_type = header.kind.as_deref();
        if matches!(outer_type, Some("event_msg" | "token_usage_record"))
            && header.payload.is_some()
            && payload.is_none()
        {
            self.coverage.missing = true;
            return;
        }
        let payload_type = payload.and_then(|p| p.kind.as_deref());
        match (outer_type, payload_type) {
            (Some("event_msg"), Some("token_count")) => {
                if let Some(info) = payload.and_then(|payload| payload.info) {
                    self.token_count(info, in_window(usage_timestamp(header.timestamp)));
                }
            }
            (Some("token_usage_record"), _) => {
                if let Some(usage) = payload.and_then(|payload| payload.usage) {
                    self.direct_usage(usage, in_window(usage_timestamp(header.timestamp)));
                }
            }
            (Some("session_meta" | "turn_context" | "compacted"), _)
            | (Some("event_msg"), Some("thread_settings_applied")) => {}
            _ => {
                // Some headless rollouts report usage at the top level or
                // inside data/result/response, without a token_count event.
                let mut time = usage_timestamp(header.timestamp)
                    .or_else(|| usage_timestamp(header.created_at))
                    .or_else(|| usage_timestamp(header.created_at_camel));
                let mut usage = header.usage;
                for raw in [header.data, header.result, header.response]
                    .into_iter()
                    .flatten()
                {
                    if let Ok(fields) = serde_json::from_str::<ResultFields<'_>>(raw.get()) {
                        usage = usage.or(fields.usage);
                        time = time.or_else(|| fields.time());
                    }
                }
                if let Some(usage) = usage {
                    self.direct_usage(usage, in_window(time));
                }
            }
        }
    }

    fn token_count(&mut self, info: &RawValue, date: Option<bool>) {
        let Ok(info) = serde_json::from_str::<TokenCountInfo>(info.get()) else {
            // A malformed snapshot can also obscure the baseline for the
            // next cumulative count, even when this line is out of period.
            self.coverage.missing = true;
            return;
        };
        let previous = self.previous_totals;
        let cumulative = info.total_token_usage.map(RawUsage::sample);
        if let Some(cumulative) = cumulative {
            self.previous_totals = Some(cumulative);
        }
        if cumulative.is_none_or(|now| previous.is_none_or(|before| now.differs_from(before)))
            && let Some(last) = info.last_token_usage.map(RawUsage::sample)
        {
            if last.advanced(Sample::default()) {
                self.coverage.observe(date, last.reasoning.is_some());
            }
        } else if let Some(now) = cumulative
            && now.advanced(previous.unwrap_or_default())
        {
            // A cumulative delta needs a known reasoning counter on both
            // sides. The first snapshot is compared with the initial zero.
            self.coverage.observe(
                date,
                now.reasoning.is_some() && previous.is_none_or(|before| before.reasoning.is_some()),
            );
        }
    }

    fn direct_usage(&mut self, usage: &RawValue, date: Option<bool>) {
        match serde_json::from_str::<RawUsage>(usage.get()) {
            Ok(usage) => {
                let sample = usage.sample();
                if sample.advanced(Sample::default()) {
                    self.coverage.observe(date, sample.reasoning.is_some());
                }
            }
            Err(_) => self.coverage.observe(date, false),
        }
    }
}
