mod cli;
mod codex_enrich;
mod privacy;
mod progress;
mod sources;
mod usage;

use std::{
    io::{self, Write},
    process::ExitCode,
};

use ring::{
    digest::{self, SHA256},
    rand::{SecureRandom, SystemRandom},
};
use serde_json::{Value, json};

use crate::{
    cli::{Config, Error, Failure},
    sources::ScanDiagnostics,
};

fn main() -> ExitCode {
    // Adapter panic messages may contain paths or decoded log records.
    std::panic::set_hook(Box::new(|_| {
        let _ = Error::operation("internal adapter error").report();
    }));
    match std::panic::catch_unwind(run) {
        Ok(Ok(status)) => status,
        Ok(Err(error)) => error.report(),
        Err(_) => ExitCode::FAILURE,
    }
}

fn run() -> Result<ExitCode, Error> {
    let config = Config::parse()?;
    if let Some(exit) = cli::run_with_resolved_roots(&config)? {
        return Ok(exit);
    }
    let (window, days, sessions) = usage::load(&config)?;
    let mut diagnostics = ScanDiagnostics::default();
    let codex_diagnostics = ccusage_core::Diagnostics::new("codex");
    let mut project_tokens = std::collections::BTreeSet::new();
    for path in sessions
        .values()
        .filter_map(|result| result.as_ref().ok())
        .flat_map(|report| &report.rows)
        .filter_map(|row| row.metadata.as_ref()?.project_path.as_deref())
    {
        privacy::project_tokens(&mut project_tokens, path, "");
    }
    let enrichment = codex_enrich::scan(&config, window, project_tokens, &codex_diagnostics);
    progress::phase("finalize");
    let summary = usage::summarize(
        &config,
        window,
        &days,
        &sessions,
        &enrichment,
        &codex_diagnostics,
        &mut diagnostics,
    )?;

    let seed_hash = seed_hash(&summary.usage, &enrichment.behavior);
    let generation_id = generation_id()?;
    let allowed_models = summary.usage["models"].as_array().expect("models array");
    let mut allowed_models: Vec<_> = allowed_models.iter().map(|row| &row["model"]).collect();
    allowed_models.sort_unstable_by_key(|value| value.as_str().expect("model name"));
    let envelope = json!({
        "protocolVersion": 1,
        "stats": {
            "schemaVersion": 3,
            "generationId": generation_id,
            "generatedAt": config.now.to_string(),
            "timezone": config.timezone.name(),
            "period": summary.period,
            "sources": summary.sources,
            "usage": summary.usage,
            "codexBehavior": enrichment.behavior,
            "diagnostics": diagnostics,
            "seedHash": seed_hash,
        },
        "blocklist": {
            "schemaVersion": 1,
            "generationId": generation_id,
            "projectTokens": enrichment.project_tokens,
            "allowedMcpNames": enrichment.allowed_mcp,
            "allowedSkillNames": enrichment.allowed_skills,
            "allowedModelNames": allowed_models,
        },
    });
    if !is_js_safe(&envelope) {
        return Err(Error::new(
            Failure::SafeIntOverflow,
            "usage exceeds the supported integer range",
        ));
    }
    let mut stdout = io::BufWriter::new(io::stdout().lock());
    serde_json::to_writer(&mut stdout, &envelope)
        .map_err(|_| Error::operation("cannot write scanner envelope"))?;
    stdout
        .write_all(b"\n")
        .and_then(|_| stdout.flush())
        .map_err(|_| Error::operation("cannot write scanner envelope"))?;
    Ok(ExitCode::SUCCESS)
}

fn is_js_safe(value: &Value) -> bool {
    match value {
        Value::Array(values) => values.iter().all(is_js_safe),
        Value::Object(fields) => fields.values().all(is_js_safe),
        Value::Number(value) => value.as_u64().is_some_and(|int| int < (1 << 53)),
        _ => true,
    }
}

fn generation_id() -> Result<String, Error> {
    let mut bytes = [0; 12];
    SystemRandom::new()
        .fill(&mut bytes)
        .map_err(|_| Error::operation("cannot generate a scanner generation ID"))?;
    Ok(hex(&bytes))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

fn seed_hash(usage: &Value, behavior: &Value) -> String {
    let model_rows = usage["models"].as_array().expect("models array");
    let mut models: Vec<_> = model_rows
        .iter()
        .map(|model| [&model["model"], &model["tokens"]])
        .collect();
    models.sort_unstable_by_key(|model| model[0].as_str().expect("model name"));
    let agent_rows = usage["agents"].as_array().expect("agents array");
    let mut agents: Vec<_> = agent_rows
        .iter()
        .map(|agent| [&agent["id"], &agent["tokens"], &agent["reportedSessions"]])
        .collect();
    agents.sort_unstable_by_key(|agent| agent[0].as_str().expect("source ID"));
    let pair = [&behavior["signaturePairFrom"], &behavior["signaturePairTo"]];
    let pair = pair.iter().all(|kind| !kind.is_null()).then_some(pair);

    let seed = json!([
        usage["activeDays"],
        usage["totalTokens"],
        usage["reportedSessions"],
        models,
        agents,
        behavior["hourlyStarts24"],
        behavior["firstMoveClass"],
        pair,
    ]);
    let digest = digest::digest(&SHA256, seed.to_string().as_bytes());
    hex(&digest.as_ref()[..8])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_seed_matches_both_reference_envelopes() {
        for fixture in [
            include_str!("../tests/fixtures/mixed-envelope.json"),
            include_str!("../tests/fixtures/usage-only-envelope.json"),
        ] {
            let envelope: Value = serde_json::from_str(fixture).unwrap();
            let stats = &envelope["stats"];
            assert_eq!(
                seed_hash(&stats["usage"], &stats["codexBehavior"]),
                stats["seedHash"]
            );
        }
    }
}
