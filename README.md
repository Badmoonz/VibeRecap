# VibeRecap

Spotify Wrapped–style 9:16 recap for your local coding agents (**Codex**, **Claude Code**, **OpenCode**, **Gemini CLI**, **Antigravity**, and 15+ more via [`ccusage`](https://github.com/ccusage/ccusage)).

Your AI coding agent scans your local session logs, writes a personalized Wrapped-style story in your language (Standard, Roast, or Hype mode), and builds a self-contained offline HTML player (`recap.html`) with animated Canvas infographics, VibeBeat audio, and one-click **MP4 / WebM / PNG / ZIP** export — **100% local, zero network requests after install**.

## Quick Start — Personalized Recap with Your AI Agent

The best way to use VibeRecap is through your coding agent: it builds the recap **and** lets you iterate on the story, tone, language, theme, background, or music right in chat.

### Option 1 — Install the skill in one command (recommended)

```bash
npx skills add Badmoonz/VibeRecap --skill recap
```

Then ask your agent (**Claude Code**, **Codex**, **Cursor**, **OpenCode**, **Antigravity**, **Gemini CLI**, **VS Code / Copilot**):

> *"Make my coding recap"*  
> *"Make my 2026 recap in Roast mode"*  
> *"Сделай мой рекап за всё время"*  
> *"Build my recap in Japanese with the neon-wrapped theme"*

Your agent will:
1. Run `npx @badmoonz/viberecap` to scan all detected local agent logs with the prebuilt native Rust scanner (no Rust toolchain needed).
2. Draft a custom hook, two-signal earned title, and callback closer grounded strictly in your real numbers (no raw prompts, project names, or paths ever leave your machine).
3. Validate everything through the **Privacy Lint Guard** and output `./viberecap-output/recap.html`.
4. Let you tweak any slide, switch Standard / Roast / Hype voice, change the language, theme preset (`vibe-dark`, `cyber-violet`, `minimal-mono`, `neon-wrapped`), background, or audio track and rebuild in seconds.

### Option 2 — Without installing the skill

Print the self-contained skill instructions and paste or pass them to any agent:

```bash
npx @badmoonz/viberecap skill --reference
```

### Option 3 — Inside a cloned repo

The canonical skill lives at [`.agents/skills/recap/SKILL.md`](.agents/skills/recap/SKILL.md) with thin cross-platform adapters for popular clients:

| Client | Entry point | How to invoke |
| --- | --- | --- |
| **Codex** | `.agents/skills/recap/SKILL.md` (and `.codex/skills/recap/SKILL.md`) | `$recap` or ask "Make my coding recap" |
| **Claude Code** | `.claude/skills/recap/SKILL.md` + `CLAUDE.md` | `/recap` |
| **Cursor** | `.cursor/rules/recap.mdc` (and `.agents/skills/`) | `@recap` |
| **VS Code / Copilot** | `.agents/skills/recap/SKILL.md` + `.github/prompts/recap.prompt.md` | `/recap` |
| **Antigravity / OpenCode / Gemini CLI / Amp / Goose** | `.agents/skills/recap/SKILL.md` | Built-in Agent Skills discovery |

> **Privacy reminder:** share only `recap.html` or exported MP4/WebM/PNG files. Never share the sibling `.lint-blocklist.json`, which stays local (inside an auto-`.gitignore`d `./viberecap-output/`) to guard against leaking project/branch names.

## Instant CLI Mode (No AI Required)

Want a data-driven recap immediately without opening an agent? Run one command (requires Node.js 20+):

```bash
npx @badmoonz/viberecap
```

It automatically scans all detected local coding-agent logs (`--source all --period auto`), generates a default scenario, validates privacy, and writes `./viberecap-output/recap.html`.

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

You can always ask your agent to personalize the generated `./viberecap-output/recap.json` afterward — re-running `parse` preserves your authored edits.

## Languages

- **Default:** English (`en`), with built-in **Russian (`ru`)** support.
- **Auto-detection:** in the skill (`explicit request > prompt language > machine locale > en`); in CLI (`--locale > LC_ALL/LC_MESSAGES/LANG > Intl > en`).
- **Any BCP-47 language:** pass `--locale ja`, `--locale es`, `--locale ar`, etc. Numbers, dates, CJK unspaced wrapping, and RTL Canvas rendering are supported; third languages require a full translated `uiLabels` dictionary (included in `npx @badmoonz/viberecap skill --reference`).

## Supported Log Sources vs. Authoring Agents

Any agent above can **author and personalize** your recap story. The scanner independently measures **usage logs** across all 20 built-in `ccusage` adapters:

`amp`, `antigravity`, `claude`, `cline`, `codebuff`, `codex`, `copilot`, `droid`, `dsh`, `gemini`, `goose`, `grok`, `hermes`, `kilo`, `kimi`, `openclaw`, `opencode`, `pi`, `qwen`, `zcode`.

- **Token & model analytics** (input, output, cache read, cache write, quarterly models, calendar streak) work across all 20 sources.
- **Behavioral analytics** (delegation depth, tool classes including `agents`, compactions, start-hour histogram, peak day, primary session focus topics) are enriched from local **Codex** rollouts when present.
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
