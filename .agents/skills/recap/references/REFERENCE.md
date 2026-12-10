# VibeRecap Skill Reference

> Auto-generated from `src/shared/stats-schema.ts` and `src/shared/i18n.ts` via `npm run generate:skill-ref`. Do not edit by hand.

## CLI commands

```bash
# One-command default (scans all detected sources, writes ./viberecap-output/recap.html)
npx @badmoonz/viberecap [--period auto|YYYY|last-365d|all] [--source all|codex|id1,id2] [--locale <bcp47>] [--output-dir <dir>] [--out <path>]

# Step-by-step workflow for AI personalization
npx @badmoonz/viberecap parse --source all --period auto [--output-dir <dir>]
npx @badmoonz/viberecap init-recap --locale <bcp47> [--force] [--output-dir <dir>]
npx @badmoonz/viberecap validate [--output-dir <dir>]
npx @badmoonz/viberecap build [--out <path>] [--locale <bcp47>] [--output-dir <dir>]

# Print the canonical skill or skill + this reference
npx @badmoonz/viberecap skill [--reference]
```

Default `--output-dir` is `./viberecap-output` relative to the current working directory.

## Supported log sources (20)

`codex`, `claude`, `opencode`, `amp`, `droid`, `codebuff`, `hermes`, `pi`, `goose`, `openclaw`, `kilo`, `copilot`, `gemini`, `antigravity`, `kimi`, `qwen`, `grok`, `zcode`, `cline`, `dsh`

Pass `--source all` to scan every installed source, or a comma-separated list (e.g. `--source codex,claude,opencode`). Note: Cursor does not have a dedicated log adapter; it can still author/personalize the recap using this skill.

## Template metrics (`{{metricKey}}`, 59 keys)

Values may be `null` when an observation is absent or excluded by coverage rules; drop or rewrite any claim whose metric is `null`.

- `{{activeDays}}`
- `{{behaviorLabel}}`
- `{{cacheCreationTokensFormatted}}`
- `{{cacheHitRatePct}}`
- `{{cacheReadTokensFormatted}}`
- `{{compactionsCount}}`
- `{{compactionsCountFormatted}}`
- `{{delegationRatio}}`
- `{{distinctModelsCount}}`
- `{{firstMoveClass}}`
- `{{firstMoveCount}}`
- `{{firstMoveSessionsTotal}}`
- `{{firstMoveSharePct}}`
- `{{freshTokensFormatted}}`
- `{{humanPromptsCount}}`
- `{{inputTokensFormatted}}`
- `{{intensityGrowthMultiplier}}`
- `{{intensityGrowthPct}}`
- `{{longestStreakDays}}`
- `{{outputTokensFormatted}}`
- `{{peakDayEvents}}`
- `{{peakDayLabel}}`
- `{{peakDaySessions}}`
- `{{peakDaySpanFormatted}}`
- `{{peakDayTopClass}}`
- `{{peakMonthLabel}}`
- `{{peakMonthTokensFormatted}}`
- `{{peakWindowLabel}}`
- `{{periodLabel}}`
- `{{politenessCount}}`
- `{{reasoningOutputTokensFormatted}}`
- `{{reasoningShareOfOutputPct}}`
- `{{reportedSessions}}`
- `{{reportedSessionsLabel}}`
- `{{secondHalfSharePct}}`
- `{{signaturePairLabel}}`
- `{{signatureSessions}}`
- `{{tokenMetaphor}}`
- `{{topEngineeringTopic}}`
- `{{topEngineeringTopicSessions}}`
- `{{topEngineeringTopicsSummary}}`
- `{{topMcpServer}}`
- `{{topMcpServerCalls}}`
- `{{topModel}}`
- `{{topModelSharePct}}`
- `{{topModelTokens}}`
- `{{topSkill}}`
- `{{topSkillMentions}}`
- `{{topToolClass}}`
- `{{topToolClassSharePct}}`
- `{{topToolClassesSummary}}`
- `{{totalCacheReadSharePct}}`
- `{{totalMcpCalls}}`
- `{{totalTokens}}`
- `{{totalTokensFormatted}}`
- `{{totalToolCalls}}`
- `{{totalToolCallsFormatted}}`
- `{{usageLabel}}`
- `{{yearLabel}}`

## `uiLabels` registry (234 total: 232 required for third languages, 2 optional)

English (`en`) and Russian (`ru`) are built in and allow partial `uiLabels` overrides. Any other BCP-47 language must supply every required key below (preserving exact `{slot}` names) before `validate` / `build`.

### Required keys (232)

| Key | Required slots | English reference |
| --- | --- | --- |
| `tool.search` | — | search |
| `tool.read` | — | reading |
| `tool.edit` | — | editing |
| `tool.terminal` | — | terminal |
| `tool.planning` | — | planning |
| `tool.skills` | — | skills |
| `tool.mcp` | — | MCP |
| `tool.agents` | — | agents |
| `tool.other` | — | other |
| `topic.architecture` | — | architecture and contracts |
| `topic.debugging` | — | debugging and bugs |
| `topic.testing` | — | testing |
| `topic.refactoring` | — | refactoring and review |
| `topic.infrastructure` | — | infrastructure and deployment |
| `topic.planning` | — | planning and specs |
| `topic.interface` | — | interfaces and visuals |
| `topic.performance` | — | performance and load |
| `facts.period.rolling` | `{days}` | {days} days |
| `facts.period.range` | `{end}`, `{start}` | {start}–{end} |
| `facts.quarter.name` | `{quarter}` | Q{quarter} |
| `facts.quarter.withYear` | `{quarter}`, `{year}` | Q{quarter} {year} |
| `facts.behavior.codex` | — | from Codex activity |
| `facts.usage.multiple` | — | Usage across agents |
| `facts.usage.source` | `{source}` | Usage from {source} |
| `facts.usage.agents` | — | Agent usage |
| `facts.sessions.reported` | — | sessions reported by sources |
| `facts.peakWindow.noSchedule` | — | no fixed schedule |
| `facts.peakWindow.range` | `{end}`, `{start}` | {start}–{end} |
| `facts.signature.pair` | `{from}`, `{to}` | {from} → {to} |
| `facts.list.separator` | — |  ·  |
| `facts.duration.lessThanOneMinute` | `{value}` | < {value} min |
| `facts.duration.minutes` | `{value}` | {value} min |
| `facts.duration.hours` | `{value}` | {value} h |
| `facts.duration.hoursMinutes` | `{hours}`, `{minutes}` | {hours} h {minutes} min |
| `facts.metaphor.singleEpic` | — | about the length of War and Peace |
| `facts.metaphor.epics.zero` | `{count}` | about {count} copies of War and Peace |
| `facts.metaphor.epics.one` | `{count}` | about {count} copy of War and Peace |
| `facts.metaphor.epics.two` | `{count}` | about {count} copies of War and Peace |
| `facts.metaphor.epics.few` | `{count}` | about {count} copies of War and Peace |
| `facts.metaphor.epics.many` | `{count}` | about {count} copies of War and Peace |
| `facts.metaphor.epics.other` | `{count}` | about {count} copies of War and Peace |
| `facts.metaphor.books.zero` | `{count}` | about {count} hefty books of code and ideas |
| `facts.metaphor.books.one` | `{count}` | about {count} hefty book of code and ideas |
| `facts.metaphor.books.two` | `{count}` | about {count} hefty books of code and ideas |
| `facts.metaphor.books.few` | `{count}` | about {count} hefty books of code and ideas |
| `facts.metaphor.books.many` | `{count}` | about {count} hefty books of code and ideas |
| `facts.metaphor.books.other` | `{count}` | about {count} hefty books of code and ideas |
| `facts.metaphor.pages.zero` | `{count}` | about {count} pages of engineering notes |
| `facts.metaphor.pages.one` | `{count}` | about {count} page of engineering notes |
| `facts.metaphor.pages.two` | `{count}` | about {count} pages of engineering notes |
| `facts.metaphor.pages.few` | `{count}` | about {count} pages of engineering notes |
| `facts.metaphor.pages.many` | `{count}` | about {count} pages of engineering notes |
| `facts.metaphor.pages.other` | `{count}` | about {count} pages of engineering notes |
| `canvas.hook.prompt` | `{period}` | > VibeRecap · {period} |
| `canvas.scale.activeDays` | — | active days |
| `canvas.scale.inputShare` | `{share}` | {share} of input |
| `canvas.scale.totalShare` | `{share}` | {share} of total |
| `canvas.scale.reasoningConflict` | `{count}` | reasoning: {count} (inconsistent) |
| `canvas.scale.reasoningZero` | `{count}` | of which reasoning: {count} |
| `canvas.scale.reasoning` | `{count}`, `{share}` | of which reasoning: {count} ({share}) |
| `canvas.scale.anatomy` | — | TOKEN BREAKDOWN |
| `canvas.scale.total` | `{count}` | total {count} |
| `canvas.scale.cacheHit` | `{share}` | input cache hit {share} |
| `canvas.scale.input` | — | Fresh input |
| `canvas.scale.output` | — | Generation |
| `canvas.scale.cacheRead` | — | Cache reads |
| `canvas.scale.cacheWrite` | — | Cache writes |
| `canvas.scale.conflict` | — | Breakdown hidden: token counts disagree |
| `canvas.scale.unattributed` | `{count}` | Unattributed breakdown: {count} tokens |
| `canvas.scale.agents` | — | TOKENS BY AGENT |
| `canvas.scale.cacheAndRhythm` | — | CACHE AND RHYTHM |
| `canvas.scale.cacheReadOfInput` | — | of input from cache |
| `canvas.scale.tokensPerActiveDay` | — | tokens per active day |
| `canvas.scale.metaphor` | `{metaphor}` | Total volume — {metaphor} |
| `canvas.scale.otherAgents` | `{count}` | Other agents: {count} |
| `canvas.tokens.total` | `{count}` | {count} tokens |
| `canvas.tokens.short` | `{count}` | {count} tok. |
| `canvas.tokens.inputShort` | `{count}` | In {count} |
| `canvas.tokens.outputShort` | `{count}` | Out {count} |
| `canvas.tokens.cacheShort` | `{count}` | Cache {count} |
| `canvas.tokens.cacheReadShort` | `{count}` | Cache read {count} |
| `canvas.tokens.writeShort` | `{count}` | Write {count} |
| `canvas.growth.tokensPerMonth` | — | tokens / mo. |
| `canvas.growth.monthly` | — | MONTHLY ACTIVITY |
| `canvas.growth.startToFinish` | — | START → FINISH |
| `canvas.growth.change` | `{early}`, `{recent}` | {early} → {recent} tokens per active day |
| `canvas.growth.peak` | — | PEAK TOKEN VOLUME |
| `canvas.growth.recentShare` | `{share}` | {share} of tokens came in later active months |
| `canvas.models.count.zero` | `{count}` | {count} models in the period |
| `canvas.models.count.one` | `{count}` | {count} model in the period |
| `canvas.models.count.two` | `{count}` | {count} models in the period |
| `canvas.models.count.few` | `{count}` | {count} models in the period |
| `canvas.models.count.many` | `{count}` | {count} models in the period |
| `canvas.models.count.other` | `{count}` | {count} models in the period |
| `canvas.models.top` | — | MODEL WITH THE MOST TOKENS |
| `canvas.models.noData` | — | No model data |
| `canvas.models.noBreakdown` | — | No model-level token breakdown |
| `canvas.models.totalShare` | `{share}` | {share} of all tokens in the period |
| `canvas.models.latestQuarters` | `{shown}`, `{total}` | latest {shown} of {total} |
| `canvas.models.quarters` | `{count}` | quarters: {count} |
| `canvas.models.quarterly` | — | TOKENS BY QUARTER |
| `canvas.models.other` | — | Other |
| `canvas.models.conflict` | — | Shares hidden: token total disagrees with the model breakdown |
| `canvas.models.unattributed` | `{count}` | Unattributed to a model: {count} tokens |
| `canvas.models.quarterNoBreakdown` | `{quarter}` | {quarter} · no breakdown |
| `canvas.models.quarterZero` | — | quarter total is zero |
| `canvas.models.periodConflict` | — | period total disagrees with the breakdown |
| `canvas.models.quarterConflict` | — | breakdown exceeds the quarter total |
| `canvas.models.sharesHidden` | `{reason}` | Shares hidden: {reason} |
| `canvas.rhythm.dailyYear` | — | DAILY TOKENS · LAST 52 WEEKS |
| `canvas.rhythm.daily` | — | DAILY TOKENS |
| `canvas.rhythm.codexStarts` | — | CODEX SESSION STARTS |
| `canvas.rhythm.hourly` | — | Distribution by hour |
| `canvas.rhythm.streak` | — | LONGEST ACTIVE-DAY STREAK |
| `canvas.rhythm.daysShort` | `{count}` | {count} days |
| `canvas.rhythm.less` | — | Less |
| `canvas.rhythm.more` | — | More tokens |
| `canvas.arsenal.noData` | — | No Codex tool data |
| `canvas.arsenal.delegation` | — | DELEGATION DEPTH |
| `canvas.arsenal.partial` | — | partial observations |
| `canvas.arsenal.observed` | — | based on Codex activity |
| `canvas.arsenal.toolCalls` | — | tool calls |
| `canvas.arsenal.toolsPerPrompt` | — | tools / prompt |
| `canvas.arsenal.compactions` | — | compactions |
| `canvas.arsenal.topClasses` | `{classes}` | Top classes: {classes} |
| `canvas.arsenal.mcp` | — | POPULAR MCP SERVERS |
| `canvas.arsenal.totalMcp` | `{count}` | total calls: {count} |
| `canvas.arsenal.skills` | — | CODEX SKILLS |
| `canvas.arsenal.mentions` | — | by mentions |
| `canvas.arsenal.classes` | — | TOP TOOL CLASSES |
| `canvas.arsenal.calls` | — | by calls |
| `canvas.spotlight.noData` | — | No Codex peak-day data |
| `canvas.spotlight.sessions` | `{count}` | Sessions: {count} |
| `canvas.spotlight.timeline` | — | CODEX ACTION TIMELINE |
| `canvas.spotlight.results` | — | PEAK-DAY TOTALS |
| `canvas.spotlight.events` | — | events that day |
| `canvas.spotlight.topClass` | — | top tool class |
| `canvas.persona.proof` | — | WHY THIS TITLE |
| `canvas.persona.theme` | `{theme}` | Main engineering topic: {theme} |
| `canvas.summary.generation` | — | generated tokens |
| `canvas.summary.total` | — | total tokens |
| `canvas.summary.conflict` | — | Breakdown inconsistent |
| `canvas.summary.cacheHit` | `{share}` | Input cache hit: {share} |
| `player.title` | `{period}` | VibeRecap {period} |
| `player.subtitle` | — | Vertical recap 9:16 (1080×1920) · Space to pause, ←/→ to switch slides |
| `player.canvas` | — | Recap preview |
| `player.section.playback` | — | Player |
| `player.section.theme` | — | Theme |
| `player.section.audio` | — | Audio and soundtrack |
| `player.section.export` | — | Export for stories (no FFmpeg) |
| `player.controls.previous` | — | Previous slide |
| `player.controls.next` | — | Next slide |
| `player.controls.restart` | — | Restart |
| `player.controls.pause` | — | Pause |
| `player.controls.play` | — | Play |
| `player.controls.slideCounter` | `{current}`, `{duration}`, `{elapsed}`, `{total}` | Slide {current} / {total} · {elapsed} / {duration} |
| `player.theme.vibe-dark` | — | VibeRecap |
| `player.theme.cyber-violet` | — | Cyber Violet |
| `player.theme.minimal-mono` | — | Minimal |
| `player.theme.neon-wrapped` | — | Neon |
| `player.audio.trackPicker` | — | Choose soundtrack |
| `player.audio.muteOn` | — | Sound: On |
| `player.audio.muteOff` | — | Sound: Off |
| `player.audio.pickCustom` | — | Choose a track… |
| `player.audio.start` | — | Start: |
| `player.audio.startAt` | — | Track start time |
| `player.audio.seconds` | `{count}` | {count} s |
| `player.audio.loading` | — | Loading soundtrack… |
| `player.audio.loadingTrack` | `{name}` | Loading {name}… |
| `player.audio.vibe-beat-1` | — | VibeBeat 1 · Electro Breakbeat |
| `player.audio.vibe-beat-2` | — | VibeBeat 2 · Big Beat Drive |
| `player.audio.vibe-beat-3` | — | VibeBeat 3 · Acid Synth Drive |
| `player.audio.embedded` | — | Embedded track |
| `player.audio.uploaded` | `{name}` | Your track: {name} |
| `player.audio.procedural` | — | Procedural VibeRecap soundtrack |
| `player.audio.proceduralCodex` | — | Procedural VibeRecap soundtrack · accented by Codex actions |
| `player.audio.silent` | — | Muted |
| `player.audio.custom` | — | Custom track |
| `player.audio.embeddedDecodeFailed` | — | Could not decode the embedded track. Using procedural audio. |
| `player.audio.bundledDecodeFailed` | `{name}` | Could not decode {name}. Using procedural audio. |
| `player.audio.fileTooLarge` | `{limit}`, `{size}` | File is too large ({size} MB, limit {limit} MB). |
| `player.audio.durationUnknown` | — | Could not determine the audio duration before decoding. |
| `player.audio.durationLimit` | `{duration}`, `{limit}` | Track duration ({duration} min) exceeds the {limit}-minute limit. |
| `player.audio.decodeFailed` | — | The browser could not decode the audio file. |
| `player.audio.offsetReset` | `{duration}` | The start offset exceeded the track duration ({duration} s) and was reset to zero. |
| `player.audio.fadesOut` | `{duration}` | The remaining track ({duration} s) is shorter than the video. Audio fades out into silence. |
| `player.audio.status` | — | Audio: |
| `player.audio.connected` | — | Track ready: |
| `player.audio.connectedFile` | `{duration}`, `{name}` | {name} ({duration} s) |
| `player.audio.error` | — | Audio error: |
| `player.export.status` | — | Export: |
| `player.export.progress` | — | Export progress |
| `player.export.ready` | — | Ready to play and export. |
| `player.export.downloadMp4` | — | Download story video (MP4) |
| `player.export.downloadWebm` | — | Download story video (WebM) |
| `player.export.cancel` | — | Cancel export |
| `player.export.currentPng` | — | Current slide (PNG) |
| `player.export.allZip` | — | All slides (ZIP) |
| `player.export.done` | — | Done! |
| `player.export.doneFile` | `{file}` | Done: {file} |
| `player.export.downloaded` | — | Downloaded file |
| `player.export.cancelled` | — | Cancelled: |
| `player.export.videoCancelled` | — | Export stopped. You can try again. |
| `player.export.zipCancelled` | — | ZIP export stopped. |
| `player.export.fallback` | — | Switched to fallback: |
| `player.export.fallbackDetails` | `{button}`, `{detail}` | The encoder failed. Selected {detail}. Click “{button}” again. |
| `player.export.videoError` | — | Export error: |
| `player.export.pngSaved` | — | PNG saved: |
| `player.export.pngError` | — | PNG error: |
| `player.export.zipSaved` | — | ZIP saved: |
| `player.export.zipError` | — | ZIP error: |
| `player.export.zipProgress` | `{done}`, `{total}` | Packing cards: {done} / {total}… |
| `player.export.videoUnavailable` | — | Video export unavailable in this browser |
| `player.export.videoUnavailableDetails` | — | Open recap.html in Chrome or Edge to export video. PNG and ZIP are available. |
| `player.export.webcodecsMp4` | `{audio}`, `{video}` | WebCodecs MP4 ({video} + {audio}, 1080×1920 at 30 fps) |
| `player.export.webcodecsSoftwareMp4` | `{audio}`, `{video}` | WebCodecs MP4 ({video} + {audio}, software encoding, 1080×1920 at 30 fps) |
| `player.export.missingVideoEncoder` | — | WebCodecs video encoder unavailable (H.264/VP9) |
| `player.export.missingAudioEncoder` | — | WebCodecs audio encoder unavailable (AAC/Opus) |
| `player.export.webcodecsInsecure` | — | The browser disabled WebCodecs for file:// |
| `player.export.webcodecsUnsupported` | — | WebCodecs API unavailable |
| `player.export.mediaRecorderMp4` | `{mime}` | MediaRecorder MP4 ({mime}, real-time recording) |
| `player.export.mediaRecorderWebm` | `{mime}` | MediaRecorder WebM ({mime}, real-time recording) |
| `player.export.mediaRecorderFallback` | `{method}`, `{reason}` | {method} · Reason: {reason} |
| `player.export.mp4Unavailable` | — | The browser's MediaRecorder does not support MP4. |
| `player.export.mediaRecorderStartFailed` | `{mime}` | MediaRecorder could not start ({mime}). |
| `player.export.mediaRecorderFailed` | — | MediaRecorder could not finish recording. |
| `player.export.mediaRecorderProgress` | `{elapsed}`, `{format}`, `{total}` | Recording {format} ({elapsed} / {total} s). Keep this tab open… |
| `player.export.encodingFailed` | — | The browser encoder failed. |
| `player.export.renderProgress` | `{frame}`, `{percent}`, `{total}` | Rendering MP4: frame {frame} / {total} ({percent}) |
| `player.export.finalizingMp4` | — | Finalizing MP4… |
| `player.export.canvasUnavailable` | — | Canvas 2D is unavailable. |
| `player.export.pngEncodingFailed` | — | The browser could not encode the PNG. |

### Optional keys (2, fall back to existing translated labels)

| Key | Required slots | English reference |
| --- | --- | --- |
| `canvas.models.quarterLead` | `{model}`, `{quarter}`, `{share}` | {quarter} · {model} {share} |
| `canvas.persona.sessionFocus` | — | TOP CODEX SESSION FOCUS |
