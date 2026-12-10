use std::{
    env, fs,
    path::{Path, PathBuf},
    process::ExitCode,
};

use ccusage_adapter_common::{roots::RootsEnv, source::UsageSource};
use ccusage_core::cli::{CostMode, ReportClock, ReportTimezone, SharedArgs, home};
use clap::{Parser, error::ErrorKind};
use jiff::{Timestamp, civil::Date, tz::TimeZone};

use crate::sources::SOURCES;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Failure {
    InvalidArgs,
    InvalidPath,
    SourceReadFailed,
    SafeIntOverflow,
    Internal,
}

impl Failure {
    fn code(self) -> ExitCode {
        match self {
            Self::InvalidArgs | Self::InvalidPath => ExitCode::from(2),
            Self::SourceReadFailed | Self::SafeIntOverflow | Self::Internal => ExitCode::FAILURE,
        }
    }

    fn tag(self) -> &'static str {
        match self {
            Self::InvalidArgs => "invalid_args",
            Self::InvalidPath => "invalid_path",
            Self::SourceReadFailed => "source_read_failed",
            Self::SafeIntOverflow => "safe_int_overflow",
            Self::Internal => "internal",
        }
    }
}

#[derive(Debug)]
pub struct Error {
    kind: Failure,
    message: &'static str,
}

impl Error {
    pub fn new(kind: Failure, message: &'static str) -> Self {
        Self { kind, message }
    }

    fn argument(message: &'static str) -> Self {
        Self::new(Failure::InvalidArgs, message)
    }

    fn path(message: &'static str) -> Self {
        Self::new(Failure::InvalidPath, message)
    }

    pub fn read(message: &'static str) -> Self {
        Self::new(Failure::SourceReadFailed, message)
    }

    pub fn operation(message: &'static str) -> Self {
        Self::new(Failure::Internal, message)
    }

    pub fn report(self) -> ExitCode {
        // The TypeScript bridge matches the machine-readable first line exactly.
        eprintln!("VIBERECAP_ERR:{}\n{}", self.kind.tag(), self.message);
        self.kind.code()
    }
}

#[derive(Parser)]
#[command(about = "Scan local agent logs and emit one VibeRecap JSON envelope")]
struct Args {
    #[arg(long, default_value = "codex", value_delimiter = ',')]
    source: Vec<String>,
    #[arg(long, default_value = "auto")]
    period: String,
    #[arg(long)]
    timezone: Option<String>,
    #[arg(long)]
    now: Option<String>,
    #[arg(long, conflicts_with = "sessions_dir")]
    codex_home: Vec<PathBuf>,
    #[arg(long)]
    sessions_dir: Vec<PathBuf>,
    #[arg(long)]
    extra_sessions_dir: Vec<PathBuf>,
    #[arg(long)]
    no_enrich: bool,
    #[arg(long, hide = true)]
    exclude_cwd: bool,
}

#[derive(Clone, Copy)]
pub enum Period {
    Auto,
    Year(i16),
    Last365Days,
    All,
}

impl Period {
    pub fn mode(self) -> &'static str {
        match self {
            Self::Auto => "auto",
            Self::Year(_) => "year",
            Self::Last365Days => "last-365d",
            Self::All => "all",
        }
    }
}

#[derive(Clone, Copy)]
pub struct Window {
    pub start: Date,
    pub end: Date,
    pub year: Option<i16>,
}

impl Window {
    pub fn year(year: i16) -> Self {
        Self {
            start: Date::new(year, 1, 1).expect("valid year"),
            end: Date::new(year, 12, 31).expect("valid year"),
            year: Some(year),
        }
    }

    pub fn contains(self, date: Date) -> bool {
        (self.start..=self.end).contains(&date)
    }
}

pub struct Config {
    pub sources: Vec<&'static dyn UsageSource>,
    pub period: Period,
    pub now: Timestamp,
    pub timezone: ReportTimezone,
    pub roots: Vec<PathBuf>,
    pub enrich: bool,
    pub has_codex: bool,
}

impl Config {
    pub fn parse() -> Result<Self, Error> {
        let args = match Args::try_parse() {
            Ok(args) => args,
            Err(err) if err.kind() == ErrorKind::DisplayHelp => err.exit(),
            Err(err) if err.kind() == ErrorKind::ArgumentConflict => {
                return Err(Error::argument(
                    "--codex-home and --sessions-dir cannot be combined",
                ));
            }
            // Clap may echo untrusted argument values, including private paths.
            Err(_) => {
                return Err(Error::argument(
                    "invalid arguments (see --help); --exclude-cwd is unsupported",
                ));
            }
        };
        if args.exclude_cwd {
            return Err(Error::argument("--exclude-cwd is unsupported"));
        }
        let mut sources = Vec::new();
        for id in &args.source {
            if id == "all" {
                for source in SOURCES {
                    if !sources
                        .iter()
                        .any(|item: &&dyn UsageSource| item.id() == source.id())
                    {
                        sources.push(source);
                    }
                }
                continue;
            }
            let source = SOURCES
                .iter()
                .find(|source| source.id() == id)
                .ok_or_else(|| {
                    Error::argument("invalid --source (expected a built-in source ID or all)")
                })?;
            if !sources.iter().any(|item| item.id() == id) {
                sources.push(*source);
            }
        }
        let period = match args.period.as_str() {
            "auto" => Period::Auto,
            "last-365d" => Period::Last365Days,
            "all" => Period::All,
            raw if raw.len() == 4 && raw.bytes().all(|byte| byte.is_ascii_digit()) => {
                let year = raw
                    .parse::<i16>()
                    .map_err(|_| Error::argument("invalid --period year"))?;
                if year == 0 {
                    return Err(Error::argument(
                        "invalid --period year (expected 0001 through 9999)",
                    ));
                }
                Period::Year(year)
            }
            _ => {
                return Err(Error::argument(
                    "invalid --period (expected auto, YYYY, last-365d or all)",
                ));
            }
        };
        let timezone = args
            .timezone
            .as_deref()
            .map_or_else(
                || {
                    let zone = TimeZone::system();
                    zone.iana_name().unwrap_or("UTC").parse()
                },
                |name| {
                    // The public option accepts IANA names, not ccusage's local keyword.
                    TimeZone::get(name).and_then(|_| name.parse())
                },
            )
            .map_err(|_| Error::argument("invalid --timezone (expected an IANA timezone)"))?;
        let now = args.now.as_deref().map_or_else(
            || Ok(Timestamp::now()),
            |now| {
                // Timestamp also accepts alternate ISO spellings. Require RFC 3339's
                // date, time and offset components at the public boundary.
                if !rfc3339_shape(now) {
                    return Err(Error::argument("invalid --now (expected RFC3339)"));
                }
                now.parse()
                    .map_err(|_| Error::argument("invalid --now (expected RFC3339)"))
            },
        )?;

        let has_codex = sources.iter().any(|source| source.id() == "codex");
        let roots = if has_codex {
            resolve_roots(&args)?
        } else {
            if !args.codex_home.is_empty()
                || !args.sessions_dir.is_empty()
                || !args.extra_sessions_dir.is_empty()
            {
                return Err(Error::argument("Codex path options require --source codex"));
            }
            vec![]
        };
        Ok(Self {
            sources,
            period,
            now,
            timezone,
            roots,
            enrich: !args.no_enrich,
            has_codex,
        })
    }

    pub fn shared(&self, window: Option<Window>) -> SharedArgs {
        let bound = |date: Date| date.to_string().parse().expect("valid date bound");
        SharedArgs {
            clock: ReportClock::Fixed(self.now),
            since: window.map(|window| bound(window.start)),
            until: window.map(|window| bound(window.end)),
            json: true,
            mode: CostMode::Display,
            offline: true,
            timezone: Some(self.timezone.clone()),
            ..SharedArgs::default()
        }
    }

    pub fn today(&self) -> Date {
        self.now
            .to_zoned_datetime(self.timezone.zone().clone())
            .date()
    }
}

fn rfc3339_shape(raw: &str) -> bool {
    let bytes = raw.as_bytes();
    let zone = bytes.get(19..).and_then(|tail| {
        let offset = tail
            .iter()
            .position(|byte| matches!(byte, b'Z' | b'z' | b'+' | b'-'))?;
        if offset != 0
            && !(tail[0] == b'.' && offset > 1 && tail[1..offset].iter().all(u8::is_ascii_digit))
        {
            return None;
        }
        Some(&tail[offset..])
    });
    bytes.get(4) == Some(&b'-')
        && bytes.get(7) == Some(&b'-')
        && matches!(bytes.get(10), Some(b'T' | b't'))
        && bytes.get(13) == Some(&b':')
        && bytes.get(16) == Some(&b':')
        && matches!(zone, Some([b'Z' | b'z'] | [b'+' | b'-', _, _, b':', _, _]))
}

fn resolve_roots(args: &Args) -> Result<Vec<PathBuf>, Error> {
    let mut roots = Vec::new();
    if args.codex_home.is_empty() && args.sessions_dir.is_empty() {
        let defaults = || {
            home::home_dir()
                .map(|home| home.join(".codex"))
                .into_iter()
                .collect()
        };
        for path in RootsEnv::List("CODEX_HOME").candidates(defaults) {
            match fs::metadata(&path) {
                Ok(_) => add_root(&mut roots, &path, false, Error::read)?,
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
                Err(_) => return Err(Error::read("cannot read a configured Codex root")),
            }
        }
    }
    for path in &args.codex_home {
        add_root(&mut roots, path, false, Error::path)?;
    }
    for path in args.sessions_dir.iter().chain(&args.extra_sessions_dir) {
        add_root(&mut roots, path, true, Error::path)?;
    }

    let mut scopes: Vec<(&Path, PathBuf)> = Vec::new();
    for root in &roots {
        for dir in rollout_dirs(root) {
            // Child directories can be symlinks to another root's tree.
            let dir = home::path_identity(&dir);
            if scopes
                .iter()
                .any(|(scope, other)| *scope != root && overlaps(other, &dir))
            {
                return Err(Error::path(
                    "overlapping Codex roots; use --codex-home for sibling session directories",
                ));
            }
            scopes.push((root, dir));
        }
    }
    Ok(roots)
}

fn add_root(
    roots: &mut Vec<PathBuf>,
    path: &Path,
    direct: bool,
    unreadable: fn(&'static str) -> Error,
) -> Result<(), Error> {
    validate_path_string(path)?;
    let path = path
        .canonicalize()
        .map_err(|_| unreadable("cannot read a Codex root directory"))?;
    validate_path_string(&path)?;
    fs::read_dir(&path).map_err(|_| unreadable("cannot read a Codex root directory"))?;
    if direct
        && ["sessions", "archived_sessions"]
            .iter()
            .any(|child| path.join(child).is_dir())
    {
        return Err(Error::path(
            "direct rollout directory contains Codex home directories; use --codex-home",
        ));
    }
    if roots.contains(&path) {
        return Ok(());
    }
    if roots.iter().any(|other| {
        overlaps(other, &path)
            || (other.parent() == path.parent() && session_dir(other) && session_dir(&path))
    }) {
        return Err(Error::path(
            "overlapping Codex roots; use --codex-home for sibling session directories",
        ));
    }
    roots.push(path);
    Ok(())
}

fn validate_path_string(path: &Path) -> Result<(), Error> {
    let Some(path) = path.to_str() else {
        return Err(Error::path("Codex paths must be UTF-8"));
    };
    if path.contains(',') || path != path.trim() || path.is_empty() {
        return Err(Error::path(
            "Codex paths cannot contain commas or surrounding whitespace",
        ));
    }
    Ok(())
}

fn overlaps(first: &Path, second: &Path) -> bool {
    first.starts_with(second) || second.starts_with(first)
}

fn session_dir(path: &Path) -> bool {
    path.file_name()
        .is_some_and(|name| name == "sessions" || name == "archived_sessions")
}

pub fn rollout_dirs(root: &Path) -> Vec<PathBuf> {
    let mut children: Vec<_> = ["sessions", "archived_sessions"]
        .map(|child| root.join(child))
        .into_iter()
        .filter(|child| child.is_dir())
        .collect();
    if children.is_empty() {
        children.push(root.to_path_buf());
    }
    children
}

pub fn run_with_resolved_roots(config: &Config) -> Result<Option<ExitCode>, Error> {
    if config.roots.is_empty() {
        return Ok(None);
    }
    let homes = config
        .roots
        .iter()
        .map(|path| path.to_str().expect("validated path"))
        .collect::<Vec<_>>()
        .join(",");
    if env::var("CODEX_HOME").as_deref() == Ok(homes.as_str()) {
        return Ok(None);
    }
    // The pinned adapter takes its roots from CODEX_HOME. Start a child with
    // the validated list before adapter threads start, leaving this process's environment intact.
    let executable =
        env::current_exe().map_err(|_| Error::operation("cannot resolve scanner executable"))?;
    let status = std::process::Command::new(executable)
        .args(env::args_os().skip(1))
        .env("CODEX_HOME", homes)
        .status()
        .map_err(|_| Error::operation("cannot start scanner with resolved Codex roots"))?;
    let code = status
        .code()
        .and_then(|code| u8::try_from(code).ok())
        .ok_or_else(|| Error::operation("scanner child was interrupted"))?;
    Ok(Some(ExitCode::from(code)))
}
