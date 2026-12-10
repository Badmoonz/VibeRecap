# VibeRecap

Spotify Wrapped–style 9:16 recap for your local coding agents (**Codex**, **Claude Code**, **OpenCode**, **Gemini CLI**, **Antigravity**, and 15+ more via [`ccusage`](https://github.com/ccusage/ccusage)).

Generates a single self-contained offline HTML player (`recap.html`) with animated Canvas infographics, VibeBeat audio, and one-click **MP4 / WebM / PNG / ZIP** export — **100% local, zero network requests after install**.

## Quick Start (zero build, requires Node.js 20+)

```bash
npx @badmoonz/viberecap
```

This single command:
1. Scans all detected local coding-agent logs (`--source all --period auto`) using a prebuilt native Rust scanner installed automatically for your OS/CPU (no Rust toolchain needed).
2. Builds a ready-to-watch `./viberecap-output/recap.html` (protected by a Privacy Lint Guard and an auto-created `./viberecap-output/.gitignore`).
3. Prints the absolute path to `recap.html` — open it in Chrome, Edge, or Safari to play and export.

Useful flags:

```bash
# Scan all time instead of auto year
npx @badmoonz/viberecap --period all

# Scan specific sources only
npx @badmoonz/viberecap --source codex,claude,opencode

# Force a specific language (default: machine locale, fallback English)
npx @badmoonz/viberecap --locale ru

# Custom output folder or HTML path
npx @badmoonz/viberecap --output-dir ./my-recap --out ./my-recap/2026.html
```

> **Privacy reminder:** share only `recap.html` or exported MP4/WebM/PNG files. Never share the sibling `.lint-blocklist.json`, which stays local to guard against leaking project/branch names.

## AI Storytelling & Personalization

The default command builds a solid data-driven recap immediately. To let your coding agent craft a custom Wrapped-style narrative (custom hook, two-signal earned title, Standard / Roast / Hype voice, or translation into any BCP-47 language):

### Option A — Without cloning the repo

Print the self-contained skill directly and hand it to your agent:

```bash
npx @badmoonz/viberecap skill --reference
```

Or install the skill via the open Agent Skills ecosystem:

```bash
npx skills add Badmoonz/VibeRecap --skill recap
```

### Option B — Inside a cloned repo

The canonical skill lives at [`.agents/skills/recap/SKILL.md`](.agents/skills/recap/SKILL.md) with thin cross-platform adapters for popular clients:

| Client | Entry point | How to invoke |
| --- | --- | --- |
| **Codex** | `.agents/skills/recap/SKILL.md` (and `.codex/skills/recap/SKILL.md`) | `$recap` or ask "Make my coding recap" |
| **Claude Code** | `.claude/skills/recap/SKILL.md` + `CLAUDE.md` | `/recap` |
| **Cursor** | `.cursor/rules/recap.mdc` (and `.agents/skills/`) | `@recap` |
| **VS Code / Copilot** | `.agents/skills/recap/SKILL.md` + `.github/prompts/recap.prompt.md` | `/recap` |
| **Antigravity / OpenCode / Gemini CLI / Amp / Goose** | `.agents/skills/recap/SKILL.md` | Built-in Agent Skills discovery |

## Languages

- **Default:** English (`en`), with built-in **Russian (`ru`)** support.
- **Auto-detection:** in the skill (`explicit request > prompt language > machine locale > en`); in CLI (`--locale > LC_ALL/LC_MESSAGES/LANG > Intl > en`).
- **Any BCP-47 language:** pass `--locale ja`, `--locale es`, `--locale ar`, etc. Numbers, dates, CJK unspaced wrapping, and RTL Canvas rendering are supported; third languages require a full translated `uiLabels` dictionary (see `npx @badmoonz/viberecap skill --reference`).

## Supported Log Sources vs. Authoring Agents

Any agent above can **author** the recap story. The scanner independently measures **usage logs** across all 20 built-in `ccusage` adapters:

`amp`, `antigravity`, `claude`, `cline`, `codebuff`, `codex`, `copilot`, `droid`, `dsh`, `gemini`, `goose`, `grok`, `hermes`, `kilo`, `kimi`, `openclaw`, `opencode`, `pi`, `qwen`, `zcode`.

- **Token & model analytics** (input, output, cache read, cache write, quarterly models, calendar streak) work across all 20 sources.
- **Behavioral analytics** (delegation depth, tool classes including `agents`, compactions, start-hour histogram, peak day, primary session topics) are enriched from local **Codex** rollouts when present.
- Note: **Cursor** does not have a dedicated log adapter in `ccusage` yet, but you can still use Cursor with `@recap` to personalize a recap built from your Codex/Claude/OpenCode/etc. logs.

## Audio

The player ships with three built-in tracks (**VibeBeat 1–3**, with **VibeBeat 1** selected by default), a built-in procedural synthesizer, and a local file picker so you can drop in any custom MP3/M4A/WAV track in the browser.

## Privacy & Local Execution

- **Zero network calls at runtime:** once installed by npm, `viberecap-scanner` and the CLI run strictly offline against local files (no telemetry, no pricing API calls, no uploads).
- **Fail-closed Privacy Lint Guard:** project paths, repository/branch names, private model aliases, MCP/skill names colliding with project tokens, and raw prompt text are stripped or blocked before HTML publication.
- **Verifiable builds:** npm packages are published from GitHub Actions with `--provenance` attestations and matching SHA-256 checksums in GitHub Releases.

## Prebuilt Platform Support

Prebuilt scanner packages are published via `optionalDependencies` (no `postinstall` download scripts):

- macOS Apple Silicon (`darwin-arm64`)
- macOS Intel (`darwin-x64`)
- Linux x64 glibc (`linux-x64-gnu`)
- Linux arm64 glibc (`linux-arm64-gnu`)
- Windows x64 MSVC (`win32-x64-msvc`)

## Build from Source

Requires **Node.js 20+** and **Rust** (`rustup` automatically picks up the pinned nightly in `scanner/rust-toolchain.toml`, required by upstream `ccusage` adapters).

```bash
git clone https://github.com/Badmoonz/VibeRecap.git
cd VibeRecap
npm ci
npm run build:scanner
npm run build:prebuilt

# Run tests
npm run typecheck
npm test
cargo test --manifest-path scanner/Cargo.toml --locked
```

Then run locally:

```bash
node prebuilt/cli.mjs --period auto
```

Or point to a custom scanner binary via `VIBERECAP_SCANNER_BIN=/path/to/viberecap-scanner`.

## Step-by-Step CLI Reference

```bash
# 1. Scan logs into ./viberecap-output/stats.json + .lint-blocklist.json
npx @badmoonz/viberecap parse --source all --period auto

# 2. Generate editable scenario ./viberecap-output/recap.json
npx @badmoonz/viberecap init-recap --locale en

# 3. Validate schema + Privacy Lint Guard
npx @badmoonz/viberecap validate

# 4. Build standalone offline HTML
npx @badmoonz/viberecap build
```

## License

MIT — see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
