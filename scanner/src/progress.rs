use std::sync::OnceLock;

fn enabled() -> bool {
    static ENABLED: OnceLock<bool> = OnceLock::new();
    *ENABLED.get_or_init(|| std::env::var_os("VIBERECAP_PROGRESS").is_some_and(|v| v == "1"))
}

pub fn usage(phase: &str, done: usize, total: usize, source: &str) {
    if enabled() {
        eprintln!("VIBERECAP_PROGRESS:phase={phase},done={done},total={total},source={source}");
    }
}

pub fn codex_files(done: usize, total: usize) {
    if enabled() {
        eprintln!("VIBERECAP_PROGRESS:phase=codex_enrich,done={done},total={total}");
    }
}

pub fn phase(name: &str) {
    if enabled() {
        eprintln!("VIBERECAP_PROGRESS:phase={name}");
    }
}
