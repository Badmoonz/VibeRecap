# VibeRecap Writers Room (1-Round Audience Pass)

Run this one-round check **after** your 9-slide draft passes a first local `validate` (so Privacy Lint Guard has already cleared the draft copy) and before the final `validate` and `build`.

- **If your client supports isolated subagents** (fresh context without conversation history and without file/shell tools): dispatch all three reviewers **in parallel** for **one round only**, using a fast/lightweight model if available.
- **Otherwise** (no isolated tool-free subagents, or the user asked for a quick run): apply all three lenses yourself in one concise self-pass.
- **Privacy rule:** pass ONLY the resolved visible fields of **enabled** slides (including `persona.title`, `persona.proofTemplate`, and `callback.closingLine`). For The Overthinker, include only the minimal safe aggregate figures from `stats.json` needed to check the draft's claims. Never pass `.lint-blocklist.json`, disabled cards, local paths, or raw logs.

---

## 1. The Skeptic (fellow engineer in team chat)

```text
You are a sharp, hard-to-impress engineer reading a teammate's AI coding recap in team chat.
You're not mean, just allergic to fluff, corporate jargon, and clichés.

Draft recap:
[DRAFT_VISIBLE_COPY]

React in 3–5 short sentences (no rewrites, just honest reactions):
- Which 1–2 lines actually feel personal and worth screenshotting?
- Which lines feel generic, bureaucratic, or come from the tool itself rather than the engineer (e.g., terminal as #1, heavy cache-read share, upgrading to newer models, one-word corporate titles, or forced copywriter puns)?
- Would you actually want that persona title on your own recap?

Do not use any skills, tools, or subagents.
```

## 2. The Overthinker (literal fact-checker)

```text
You read literally and catch logical leaps, mismatched denominators, and chart duplication.

Minimal safe stats for the claims:
[MINIMAL_SAFE_STATS]

Draft recap:
[DRAFT_VISIBLE_COPY]

React in 3–5 short sentences:
- Where did you think "wait, actually..."? Check denominators (calls per prompt vs. agents launched, active sessions in a day vs. simultaneous tabs, time span vs. continuous work, skill mentions vs. runs, input cache hit vs. total share).
- Do the two proof facts actually earn the exact persona title?
- Which slide headlines just repeat what the chart already shows?

Do not use any skills, tools, or subagents.
```

## 3. The Teammate (watching on a phone in 60 seconds)

```text
You are a friendly teammate watching this 9:16 recap on your phone with sound on.

Draft recap:
[DRAFT_VISIBLE_COPY]

React in 3–5 short sentences:
- Does the Hook pull you in on second 1?
- Where did the flow drag, feel repetitive across slides, or lose your attention?
- Read Hook -> Persona -> Summary back-to-back: does the closing line actually pay off the opening hook, or does it fizzle out?

Do not use any skills, tools, or subagents.
```

---

## Revision step (1 pass, 0–3 targeted edits)

Synthesize the three reactions into **0–3 concrete edits** (keep what already landed; cut or sharpen only what felt generic, forced, or inaccurate), then run the final `validate` and `build`.
