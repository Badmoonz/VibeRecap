---
name: recap
description: Build or personalize a VibeRecap from local coding-agent stats when asked to recap usage, change its language, or edit its story or presentation.
---

# VibeRecap

Turn local engineering stats into a short story the user would share with a teammate. Pair a hook with evidence they can recognize and a closer that pays it off.

## Choose the language and scope

- For a new recap or a requested translation, take the explicitly requested language, then the language of the user's request, then the machine locale, then English. A bare invocation or the language of a log does not establish the user's language. Use a BCP-47 tag. A private-use-only tag leaves the writing language unspecified.
- Pass the selected tag explicitly when creating a scenario, for example `npx @badmoonz/viberecap init-recap --locale en` (inside a repo checkout you can also use `node prebuilt/cli.mjs` or `viberecap`). Preserve the saved `meta.locale` when editing an existing scenario unless the user asks for a translation.
- English and Russian have built-in labels, with optional partial `uiLabels` overrides. For any other language, translate the English draft and supply the required keys listed in [references/REFERENCE.md](references/REFERENCE.md), including labels on disabled cards. The optional `canvas.models.quarterLead` and `canvas.persona.sessionFocus` fall back to existing translated labels. Preserve named `{parameter}` slots, source IDs, model names, MCP aliases and `{{metricKey}}` names. Review the prose for language and tone yourself.

## From stats to a finished recap

1. Read the selected output directory's `stats.json` (default: `./viberecap-output`). Run `npx @badmoonz/viberecap parse --source all --period auto` (or `npx @badmoonz/viberecap` for a one-shot run) for missing stats, a changed source or period, or an older schema. Supported CLI flags and all 20 log sources are listed in [references/REFERENCE.md](references/REFERENCE.md). Use the same `--output-dir` on every command. A ready v3 import has one matching `generationId` in `stats.json` and `.lint-blocklist.json`. If the selected period is empty, report the lack of activity and suggest `--period all`.
2. Write down two distinctive observations with their units, denominators and source. Choose a story those facts can carry. Standard is direct and warm. Roast, when requested, teases a measured habit. Hype, when requested, gives a strong fact a faster entrance. Keep the same evidence in every mode.
3. Run `init-recap` only to create a missing scenario or to refresh an untouched auto draft at the user's request. Keep authored edits when parsing again. Set `meta.generatedBy` to `codex` for Codex-written copy or `agent` for another authoring agent. Keep `init-recap` for an untouched default. Preserve `meta.autoStory` when editing so validation can recheck retained template claims against fresh stats.
4. Run `npx @badmoonz/viberecap validate` and then `npx @badmoonz/viberecap build`. Fix invalid fields and unavailable metrics. On new stats, recheck the basis of the hook and title. If an auto draft fails that check, use `init-recap --force` only for a disposable draft. Preserve existing custom stories and update just the unsupported claims. Deliver the path to the built `recap.html` (remind the user to share only `recap.html` or exported media, never `.lint-blocklist.json`) and briefly name its hook and earned title.

## Write Hook, Persona and Summary together

1. **Skip environment defaults (“the Play button test”).** Never anchor the hook or title on a tool's built-in default transport. In Codex, `terminal` (`exec_command`) is the default vehicle for most actions, so “started in the terminal” (`firstMoveClass = terminal`) or “terminal was the top tool class” describes the harness, not the engineer. Prefer distinctive signals that separate one engineer from another: subagent orchestration (`agents` calls), delegation depth (`delegationRatio`) plus compactions, cache read vs. generated output contrast, intensity surge, calendar streak, model cast, non-trivial openers (`search` / `read` / `planning`), or primary session focus (`topEngineeringTopicsSummary`).
2. Draft three first lines for the strongest distinctive fact. Put two counts side by side, express the scale in a familiar unit, or ask a question with a measurable answer. Choose the line an engineer could repeat to a teammate. The eyebrow names the subject in one to three words. Aim for 22–52 characters in the headline and one or two lines for the subline. The first line should stand on its own. The second earns its place with a second fact, the denominator or the unit. The player already shows the brand and period.
3. Give the title a concrete role, object or scene that fits two independent signals. A search-heavy first move and a long active streak can earn “Desk for Where-Is-It?” A large cache read and much smaller generation can earn “Reading Room with a Press.” Heavy delegation plus frequent compactions can earn “The Quick Question Desk.” If the same title fits the opposite numbers or almost every user of the same agent, rewrite it. When only one signal holds up, use a plain, specific fact and a modest title.
4. Write proof with one or two figures and their scope. Two forms of one ratio count as one signal. A late start window next to a rise in intensity does not show when the rise happened. Finish by answering the opening question or bringing its image back after the evidence.
5. Put the same template in the Hook headline and `callback.openingHook`. In new scenarios leave the Persona and Summary `headline` and `subline` empty. They render `persona.title`, `persona.proofTemplate` and `callback.closingLine`. Existing nonempty slide text overrides those fields. Check the visible text before editing only one of them.

Stop-list for copy: “Mode: acceleration,” “Let's see how your year went,” “onward to new achievements,” “engineer on the rise,” “architect of rhythm,” “terminal master,” “terminal at the ready,” “output tamer,” and “code wizard/guru/ninja.” Replace them with a specific habit or an observable contrast. Reserve claims about records, speed, money, hours saved, code quality or headcount for reports that actually measure them. Write the narrator's joke in your own voice and keep raw prompt quotes out of the script.

## Place the rest of the evidence

| Slide | Job |
| --- | --- |
| `hook` | Open with the chosen distinctive question or contrast and answer it with one concrete clue. |
| `scale` | Make the token breakdown tangible with one proportionate metaphor or an actual output count. The tiles already show days, sessions and categories. |
| `growth` | Use the change in tokens per active day or a clear month by recorded volume. Skip the card when the comparison is unavailable. |
| `models` | Name the leading model using its public label. Use counts when shares are absent. |
| `rhythm` | Point to a streak or the calendar. A claim about time of day needs a measured Codex start histogram and the report's time zone. |
| `arsenal` | Use a distinctive tool class (such as `agents` or `MCP`), tools per prompt, or compactions. Tool calls classified as agents include waits and messages. Their count does not measure the number of agents launched. |
| `spotlight` | Choose an observed Codex peak day and one detail from it. Skip it without a measured peak. |
| `persona` | Use the earned title and proof above. Leave `callout` empty to show the top three observed Codex session focus areas automatically, or use `{{topEngineeringTopicsSummary}}`. These are primary session classifications. |
| `summary` | Echo the title and pay off the hook. Leave enough room for the closing line. |

## Check claims and substitutions

- For usage-only reports, build from generated output, cache categories, model totals and the calendar. For partial Codex coverage, qualify claims as observed Codex activity. Compactions are logged events. A token input total can include context and span sources, so dividing it by a Codex prompt count does not establish prompt size.
- Distinguish input cache hit (`cacheHitRatePct`, read divided by input + write + read) and cache read as a share of all tokens (`totalCacheReadSharePct`). Output already includes reasoning. Treat `null` as unobserved and explicit zero as measured. When reasoning exceeds output, show the mismatch without a share. If `breakdownInconsistent` is true, describe the available absolute counts and the mismatch, or choose a different angle.
- Use `{{metricKey}}` from [references/REFERENCE.md](references/REFERENCE.md). Example pairs include `delegationRatio` with `compactionsCountFormatted`, `cacheReadTokensFormatted` with `outputTokensFormatted`, and non-terminal `firstMoveClass` (`search` / `read`) with `firstMoveSharePct` and `longestStreakDays`. Drop or rewrite a claim if a required metric is missing. Keep personal paths, project and branch names, commands and raw prompts out of text and overrides.
- Check text after substitutions. Slide limits are 48 for eyebrow, 84 for headline, and 140 each for subline and callout. Persona has 48 for title, 140 for proof and 90 for engineering theme. The closing line has 110. Prefer 12–30 characters for the title and 15–65 for the closer. Let Canvas wrap the text. Keep each card at 2–20 seconds and the whole recap within 90 seconds.
