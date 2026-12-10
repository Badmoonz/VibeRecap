---
name: recap
description: Build or personalize a VibeRecap from local coding-agent stats, translate its story, or edit its presentation.
---

# VibeRecap

Turn local coding-agent stats into a sharp, personal 9-slide recap that feels like a smart teammate broke down your year in code — clear, punchy, and genuinely worth sharing.

## Editorial voice (read this before writing a single word)

- **Speak directly to the user ("you" / на «ты»).** Sound like a sharp engineer who just looked at their charts and noticed what actually stands out — never like a log report and never like a corporate stand-up comedian.
- **Clarity and insight beat forced jokes.** Do NOT try to squeeze a pun, rhetorical question, or sitcom gag onto every slide. Most slides should land through **scale, contrast, or a crisp behavioral insight**; keep dry wit light and sparing (1–2 moments at most, only when it flows naturally).
- **Interpret the chart — never recite its axis labels.** The Canvas card already prints the raw number. Your headline states **what that number means**; your subline gives the sharpest supporting detail, contrast, or human perspective.
- **Give the user a title they are proud to share.** `persona.title` (2–3 words) should sound like a sharp, instantly understandable engineering identity backed by **two independent, non-trivial signals** (for example, *Subagent Architect* / *Архитектор с флотом* when architecture leads primary session topics and agent tools appear across a large share of sessions). Never use bland single-word job titles (*Coordinator*, *Analyst*, *Developer*) and never use forced novelty gags (*Desk for…*, *Bureau of…*, *TV Show with…*).
- **Skip predictable environment defaults — anchor on what is genuinely personal.** Never build the hook, title, or main takeaway around patterns that come from the tool itself rather than the user's style:
  1. **Terminal/shell as default transport:** in Codex, `terminal` (`exec_command`) carries most actions — never treat "started in the terminal" or "terminal led tool calls" as a personal trait.
  2. **Heavy `cache read` skew:** prompt caching naturally makes cache reads dominate long agent sessions. Let the `Scale` chart show the breakdown; never treat high cache read share or tiny generation share as a hook, title, or surprise. Focus instead on generated output (`outputTokensFormatted`), fresh tokens (`freshTokensFormatted`), active days, and sessions.
  3. **Upgrading to newer models over the year:** new models launch regularly and moving to newer releases is expected — never treat "new leader each quarter" or "upgraded to newer models" as a personal revelation. On `Models`, highlight stack breadth (`distinctModelsCount`), the main workhorse (`topModel` + share of tokens), or cross-provider mix if present.
- **Focus on genuinely distinctive personal signals:** calendar streaks and active days, sharp personal pace jumps (`intensityGrowthMultiplier` / peak month), delegation depth (`delegationRatio`), subagent workflows (`agents` calls / `signaturePairLabel`), context compactions, favorite skills (`topSkill`) and MCP servers (`topMcpServer`), primary session focus (`topEngineeringTopicsSummary`), and peak single-day intensity.
- **Modes:**
  - **Standard (default):** warm, direct, observant, confident.
  - **Roast (only when requested):** light, accurate teasing of a real personal habit (e.g., marathon streaks, heavy compactions, or favorite skills), always respectful.
  - **Hype (only when requested):** bolder pacing and energy, still grounded in real numbers.

## Anti-patterns to cut on sight

- **Report-speak / bureaucracy:** "activity was recorded", "tokens were accounted for", "accessed tools", "context compression events", «в журналах зафиксировано», «учтено токенов», «обращался к инструментам», «событий сжатия контекста», «активность за каждый день». Use plain human verbs.
- **Universal banalities:** "terminal was #1", "97% came from cache / tiny output share", "you upgraded to newer models each quarter".
- **Forced copywriter gimmicks:** repeating cute questions on every slide ("Who hid the button?", "Where's the collapse button?", "Got a TL;DR?"). If a line sounds like an ad agency trying too hard to be funny, rewrite it straight.
- **Weak leftover closers:** never end Summary with a stray stat ("After that there were 37 more days"). Close by tying back to the opening hook with human scale or completing the story cleanly.
- **Cliché titles:** "Code Ninja/Wizard/Guru", "Terminal Master", "Coordinator", "Engineer on the Rise".

## Write Hook, Persona and Summary together

For each enabled slide, pick a genuinely personal fact first. Name what the chart already says, then write the one observation a teammate might miss. Use your own wording. If only one signal holds, keep the title modest.

| Slide | Role | Move (illustrating tone and exact denominators — write fresh lines for the actual stats) |
| --- | --- | --- |
| `hook` | Open with the single most distinctive personal hook: a marathon streak, dramatic pace surge, heavy subagent delegation, or huge generated output. Headline ~20–50 chars, clear on first glance. Subline adds the sharpest supporting detail. | *"70 days straight without missing a beat."* / *"You averaged {{delegationRatio}} tool calls per Codex prompt."* |
| `scale` | Put output and cadence into human perspective: generated output (`{{outputTokensFormatted}}`), fresh tokens (`{{freshTokensFormatted}}`), active days, and sessions. Do NOT marvel at prompt caching skew. | *"Models wrote {{outputTokensFormatted}} new tokens across {{reportedSessions}} sessions."* |
| `growth` | Show the personal turning point: when pace jumped (`×{{intensityGrowthMultiplier}}`), or compare verified month volumes. Skip if unavailable. | *"{{peakMonthLabel}} alone beat the first five months combined."* (Verify exact months and totals.) |
| `models` | Capture their personal model style: loyalist vs. explorer (`{{distinctModelsCount}}` models), or how much of all tokens their #1 workhorse (`{{topModel}}`) carried across the period. Never marvel at upgrading to newer releases. | *"{{distinctModelsCount}} models showed up, and {{topModel}} carried {{topModelSharePct}}% of all tokens."* |
| `rhythm` | Capture their real cadence: marathon streak, steady daily habit, or a genuine start-hour peak (don't call a small slice an all-nighter). | *"Ten straight weeks on the board — {{longestStreakDays}} active days without a break."* |
| `arsenal` | Reveal *how* they work with the agent: average calls per prompt, subagent flows, compactions, favorite skill (`{{topSkill}}` mentions), or top MCP (`{{topMcpServer}}`). | *"You averaged {{delegationRatio}} tool calls per Codex prompt and mentioned {{topSkill}} {{topSkillMentions}} times."* |
| `spotlight` | Zoom into the biggest single day with what made it intense (time span from first to last event, session count, density — not just repeating date + event count). Skip if `peakDayLabel` is missing. | *"{{peakDaySessions}} active Codex sessions on {{peakDayLabel}}, spanning {{peakDaySpanFormatted}} from first event to last."* |
| `persona` | Reveal the 2–3 word earned title + 2 direct, verifiable facts in `persona.proofTemplate` that prove that exact title. In new drafts leave slide `headline`, `subline`, `callout`, and `persona.engineeringTheme` empty so Canvas renders `persona.title`, `persona.proofTemplate`, and the automatic top-3 session focus topics. Keep intentional author overrides. | Title: *"Subagent Architect"* · Proof: *"Architecture led 2,741 Codex sessions; agent tools appeared in 7,698 sessions in this sample."* |
| `summary` | Echo the title (in new drafts leave slide `headline` and `subline` empty) and land a crisp, verifiable `callback.closingLine` that completes the opening hook with human scale. | *"Ten weeks straight. Not a single empty square in your Codex streak."* |

## Workflow & commands

1. **Language:** explicit language request > language of user's prompt > machine locale > English (`en`). Ignore the language of pasted logs. Keep existing `meta.locale` when editing unless asked to translate. Use BCP-47.
2. **Stats:** read `./viberecap-output/stats.json` (or the requested `--output-dir`). If missing, outdated, or scope changed, run `npx @badmoonz/viberecap parse --source all --period auto` (same `--output-dir` on every command). If empty, report it and suggest `--period all`.
3. **Draft:** if `recap.json` does not exist, run `npx @badmoonz/viberecap init-recap --locale <tag>`. Keep authored edits on re-parse; use `--force` only to reset an untouched draft. Set `meta.generatedBy` to `codex` (for Codex) or `agent` (for other agents) and keep `meta.autoStory`.
4. **Reference & third languages:** check [references/REFERENCE.md](references/REFERENCE.md) for all `{{metricKey}}` placeholders, CLI flags, and `uiLabels` keys. `en` and `ru` have built-in UI labels; any other language requires translating the story plus all required `uiLabels` keys (preserving `{slot}` names).
5. **Writers Room pass (1 round):** first run `npx @badmoonz/viberecap validate` locally so Privacy Lint Guard clears your draft. Then run one quick audience pass using [references/writers-room.md](references/writers-room.md) (3 isolated, tool-free reviewers in parallel — Skeptic, Overthinker, Teammate — or one 3-lens self-pass if isolated subagents are unavailable). Apply 0–3 targeted edits from their feedback.
6. **Final validate & build:** match `hook.headline` with `callback.openingHook`. Verify resolved lengths (eyebrow ≤48, headline ≤84, subline/callout ≤140, title ≤48, proof ≤140, closingLine ≤110; slide 2–20s, total ≤90s). Run `npx @badmoonz/viberecap validate` then `npx @badmoonz/viberecap build`, and return the path to `recap.html`. Share only `recap.html` or exported media; keep `.lint-blocklist.json` local.

## Fact & privacy guardrails (keep honest, keep concise)

- **Scope once, then write naturally.** For partial Codex data, establish the scope once on the card ("in your Codex sample" is enough), then write naturally. Keep public aliases intact. Recheck literal numbers and comparisons after a new parse.
- **Keep denominators exact:**
  - `agents` tool calls include waits/messages — say "agent-tool calls" or "agent tools in N sessions", not "launched N agents".
  - `signaturePairLabel` is the top adjacent tool-class pair across `signatureSessions` sessions — check what classes it actually contains.
  - `peakDaySessions` counts distinct sessions active that day — not simultaneous tabs.
  - `cacheHitRatePct` is input cache hit; `totalCacheReadSharePct` is share of all tokens; `output` already includes `reasoning`; `null` means unmeasured.
  - If `breakdownInconsistent` is true, use absolute counts and note the mismatch instead of composition percentages.
  - For usage-only reports (no Codex behavior), build the story from generated output, total volume, calendar streaks/days, pace growth, and model stack breadth or flagship share.
- **Privacy:** never put project/repo/branch names, local paths, raw commands, or raw prompt quotes into text or `uiLabels`.
- **Self-check before `validate`:** read the **visible** text of all 9 slides aloud (including `persona.title`, `persona.proofTemplate`, and `callback.closingLine`). Does it sound like a sharp human engineer — clear, personal, factually exact, zero bureaucracy, zero forced puns, zero universal banalities (terminal, cache skew, model upgrades)? If any line fails that check, rewrite it.
