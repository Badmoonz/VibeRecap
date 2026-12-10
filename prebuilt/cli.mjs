#!/usr/bin/env node

// src/cli.ts
import fs3 from "node:fs";
import path3 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// src/shared/i18n-canvas.ts
var EN_CANVAS = {
  "canvas.hook.prompt": "> VibeRecap \xB7 {period}",
  "canvas.scale.activeDays": "active days",
  "canvas.scale.inputShare": "{share} of input",
  "canvas.scale.totalShare": "{share} of total",
  "canvas.scale.reasoningConflict": "reasoning: {count} (inconsistent)",
  "canvas.scale.reasoningZero": "of which reasoning: {count}",
  "canvas.scale.reasoning": "of which reasoning: {count} ({share})",
  "canvas.scale.anatomy": "TOKEN BREAKDOWN",
  "canvas.scale.total": "total {count}",
  "canvas.scale.cacheHit": "input cache hit {share}",
  "canvas.scale.input": "Fresh input",
  "canvas.scale.output": "Generation",
  "canvas.scale.cacheRead": "Cache reads",
  "canvas.scale.cacheWrite": "Cache writes",
  "canvas.scale.conflict": "Breakdown hidden: token counts disagree",
  "canvas.scale.unattributed": "Unattributed breakdown: {count} tokens",
  "canvas.scale.agents": "TOKENS BY AGENT",
  "canvas.scale.cacheAndRhythm": "CACHE AND RHYTHM",
  "canvas.scale.cacheReadOfInput": "of input from cache",
  "canvas.scale.tokensPerActiveDay": "tokens per active day",
  "canvas.scale.metaphor": "Total volume \u2014 {metaphor}",
  "canvas.scale.otherAgents": "Other agents: {count}",
  "canvas.tokens.total": "{count} tokens",
  "canvas.tokens.short": "{count} tok.",
  "canvas.tokens.inputShort": "In {count}",
  "canvas.tokens.outputShort": "Out {count}",
  "canvas.tokens.cacheShort": "Cache {count}",
  "canvas.tokens.cacheReadShort": "Cache read {count}",
  "canvas.tokens.writeShort": "Write {count}",
  "canvas.growth.tokensPerMonth": "tokens / mo.",
  "canvas.growth.monthly": "MONTHLY ACTIVITY",
  "canvas.growth.startToFinish": "START \u2192 FINISH",
  "canvas.growth.change": "{early} \u2192 {recent} tokens per active day",
  "canvas.growth.peak": "PEAK TOKEN VOLUME",
  "canvas.growth.recentShare": "{share} of tokens came in later active months",
  "canvas.models.count.zero": "{count} models in the period",
  "canvas.models.count.one": "{count} model in the period",
  "canvas.models.count.two": "{count} models in the period",
  "canvas.models.count.few": "{count} models in the period",
  "canvas.models.count.many": "{count} models in the period",
  "canvas.models.count.other": "{count} models in the period",
  "canvas.models.top": "MODEL WITH THE MOST TOKENS",
  "canvas.models.noData": "No model data",
  "canvas.models.noBreakdown": "No model-level token breakdown",
  "canvas.models.totalShare": "{share} of all tokens in the period",
  "canvas.models.latestQuarters": "latest {shown} of {total}",
  "canvas.models.quarters": "quarters: {count}",
  "canvas.models.quarterly": "TOKENS BY QUARTER",
  "canvas.models.other": "Other",
  "canvas.models.conflict": "Shares hidden: token total disagrees with the model breakdown",
  "canvas.models.unattributed": "Unattributed to a model: {count} tokens",
  "canvas.models.quarterLead": "{quarter} \xB7 {model} {share}",
  "canvas.models.quarterNoBreakdown": "{quarter} \xB7 no breakdown",
  "canvas.models.quarterZero": "quarter total is zero",
  "canvas.models.periodConflict": "period total disagrees with the breakdown",
  "canvas.models.quarterConflict": "breakdown exceeds the quarter total",
  "canvas.models.sharesHidden": "Shares hidden: {reason}",
  "canvas.rhythm.dailyYear": "DAILY TOKENS \xB7 LAST 52 WEEKS",
  "canvas.rhythm.daily": "DAILY TOKENS",
  "canvas.rhythm.codexStarts": "CODEX SESSION STARTS",
  "canvas.rhythm.hourly": "Distribution by hour",
  "canvas.rhythm.streak": "LONGEST ACTIVE-DAY STREAK",
  "canvas.rhythm.daysShort": "{count} days",
  "canvas.rhythm.less": "Less",
  "canvas.rhythm.more": "More tokens",
  "canvas.arsenal.noData": "No Codex tool data",
  "canvas.arsenal.delegation": "DELEGATION DEPTH",
  "canvas.arsenal.partial": "partial observations",
  "canvas.arsenal.observed": "based on Codex activity",
  "canvas.arsenal.toolCalls": "tool calls",
  "canvas.arsenal.toolsPerPrompt": "tools / prompt",
  "canvas.arsenal.compactions": "compactions",
  "canvas.arsenal.topClasses": "Top classes: {classes}",
  "canvas.arsenal.mcp": "POPULAR MCP SERVERS",
  "canvas.arsenal.totalMcp": "total calls: {count}",
  "canvas.arsenal.skills": "CODEX SKILLS",
  "canvas.arsenal.mentions": "by mentions",
  "canvas.arsenal.classes": "TOP TOOL CLASSES",
  "canvas.arsenal.calls": "by calls",
  "canvas.spotlight.noData": "No Codex peak-day data",
  "canvas.spotlight.sessions": "Sessions: {count}",
  "canvas.spotlight.timeline": "CODEX ACTION TIMELINE",
  "canvas.spotlight.results": "PEAK-DAY TOTALS",
  "canvas.spotlight.events": "events that day",
  "canvas.spotlight.topClass": "top tool class",
  "canvas.persona.proof": "WHY THIS TITLE",
  "canvas.persona.theme": "Main engineering topic: {theme}",
  "canvas.persona.sessionFocus": "TOP CODEX SESSION FOCUS",
  "canvas.summary.generation": "generated tokens",
  "canvas.summary.total": "total tokens",
  "canvas.summary.conflict": "Breakdown inconsistent",
  "canvas.summary.cacheHit": "Input cache hit: {share}"
};
var RU_CANVAS = {
  "canvas.hook.prompt": "> VibeRecap \xB7 {period}",
  "canvas.scale.activeDays": "\u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u043D\u0435\u0439",
  "canvas.scale.inputShare": "{share} \u043E\u0442 \u0432\u0445\u043E\u0434\u0430",
  "canvas.scale.totalShare": "{share} \u043E\u0442 \u0432\u0441\u0435\u0433\u043E",
  "canvas.scale.reasoningConflict": "reasoning: {count} (\u0440\u0430\u0441\u0445\u043E\u0436\u0434\u0435\u043D\u0438\u0435)",
  "canvas.scale.reasoningZero": "\u0438\u0437 \u043D\u0438\u0445 reasoning: {count}",
  "canvas.scale.reasoning": "\u0438\u0437 \u043D\u0438\u0445 reasoning: {count} ({share})",
  "canvas.scale.anatomy": "\u0410\u041D\u0410\u0422\u041E\u041C\u0418\u042F \u0422\u041E\u041A\u0415\u041D\u041E\u0412",
  "canvas.scale.total": "\u0432\u0441\u0435\u0433\u043E {count}",
  "canvas.scale.cacheHit": "\u043A\u044D\u0448-\u0445\u0438\u0442 \u043E\u0442 \u0432\u0445\u043E\u0434\u0430 {share}",
  "canvas.scale.input": "\u041D\u043E\u0432\u044B\u0439 \u0432\u0432\u043E\u0434",
  "canvas.scale.output": "\u0413\u0435\u043D\u0435\u0440\u0430\u0446\u0438\u044F",
  "canvas.scale.cacheRead": "\u0427\u0442\u0435\u043D\u0438\u0435 \u043A\u044D\u0448\u0430",
  "canvas.scale.cacheWrite": "\u0417\u0430\u043F\u0438\u0441\u044C \u043A\u044D\u0448\u0430",
  "canvas.scale.conflict": "\u0421\u043E\u0441\u0442\u0430\u0432 \u0441\u043A\u0440\u044B\u0442: \u0440\u0430\u0441\u0445\u043E\u0436\u0434\u0435\u043D\u0438\u0435 \u0441\u0447\u0451\u0442\u0447\u0438\u043A\u043E\u0432 \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "canvas.scale.unattributed": "\u0411\u0435\u0437 \u0440\u0430\u0437\u0431\u0438\u0432\u043A\u0438: {count} \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "canvas.scale.agents": "\u0422\u041E\u041A\u0415\u041D\u042B \u041F\u041E \u0410\u0413\u0415\u041D\u0422\u0410\u041C",
  "canvas.scale.cacheAndRhythm": "\u041A\u042D\u0428 \u0418 \u0420\u0418\u0422\u041C",
  "canvas.scale.cacheReadOfInput": "\u0447\u0442\u0435\u043D\u0438\u044F \u043A\u044D\u0448\u0430 \u043E\u0442 \u0432\u0445\u043E\u0434\u0430",
  "canvas.scale.tokensPerActiveDay": "\u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043D\u0430 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0439 \u0434\u0435\u043D\u044C",
  "canvas.scale.metaphor": "\u0421\u0443\u043C\u043C\u0430\u0440\u043D\u044B\u0439 \u043E\u0431\u044A\u0451\u043C \u2014 {metaphor}",
  "canvas.scale.otherAgents": "\u0414\u0440\u0443\u0433\u0438\u0445 \u0430\u0433\u0435\u043D\u0442\u043E\u0432: {count}",
  "canvas.tokens.total": "{count} \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "canvas.tokens.short": "{count} \u0442\u043E\u043A.",
  "canvas.tokens.inputShort": "\u0412\u0432\u043E\u0434 {count}",
  "canvas.tokens.outputShort": "\u0412\u044B\u0432\u043E\u0434 {count}",
  "canvas.tokens.cacheShort": "\u041A\u044D\u0448 {count}",
  "canvas.tokens.cacheReadShort": "\u0427\u0442\u0435\u043D\u0438\u0435 \u043A\u044D\u0448\u0430 {count}",
  "canvas.tokens.writeShort": "\u0417\u0430\u043F\u0438\u0441\u044C {count}",
  "canvas.growth.tokensPerMonth": "\u0442\u043E\u043A\u0435\u043D\u043E\u0432 / \u043C\u0435\u0441.",
  "canvas.growth.monthly": "\u0414\u0418\u041D\u0410\u041C\u0418\u041A\u0410 \u0410\u041A\u0422\u0418\u0412\u041D\u041E\u0421\u0422\u0418 \u041F\u041E \u041C\u0415\u0421\u042F\u0426\u0410\u041C",
  "canvas.growth.startToFinish": "\u0421\u0422\u0410\u0420\u0422 \u2192 \u0424\u0418\u041D\u0418\u0428",
  "canvas.growth.change": "{early} \u2192 {recent} \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043D\u0430 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0439 \u0434\u0435\u043D\u044C",
  "canvas.growth.peak": "\u041F\u0418\u041A \u041F\u041E \u041E\u0411\u042A\u0401\u041C\u0423 \u0422\u041E\u041A\u0415\u041D\u041E\u0412",
  "canvas.growth.recentShare": "{share} \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u0440\u0438\u0448\u043B\u0438\u0441\u044C \u043D\u0430 \u043F\u043E\u0437\u0434\u043D\u0438\u0435 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u043C\u0435\u0441\u044F\u0446\u044B",
  "canvas.models.count.zero": "{count} \u043C\u043E\u0434\u0435\u043B\u0435\u0439 \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434",
  "canvas.models.count.one": "{count} \u043C\u043E\u0434\u0435\u043B\u044C \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434",
  "canvas.models.count.two": "{count} \u043C\u043E\u0434\u0435\u043B\u0438 \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434",
  "canvas.models.count.few": "{count} \u043C\u043E\u0434\u0435\u043B\u0438 \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434",
  "canvas.models.count.many": "{count} \u043C\u043E\u0434\u0435\u043B\u0435\u0439 \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434",
  "canvas.models.count.other": "{count} \u043C\u043E\u0434\u0435\u043B\u0435\u0439 \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434",
  "canvas.models.top": "\u041C\u041E\u0414\u0415\u041B\u042C \u0421 \u041C\u0410\u041A\u0421\u0418\u041C\u0423\u041C\u041E\u041C \u0422\u041E\u041A\u0415\u041D\u041E\u0412",
  "canvas.models.noData": "\u041D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E \u043C\u043E\u0434\u0435\u043B\u044F\u0445",
  "canvas.models.noBreakdown": "\u0422\u043E\u043A\u0435\u043D\u044B \u0441 \u0440\u0430\u0437\u0431\u0438\u0432\u043A\u043E\u0439 \u043F\u043E \u043C\u043E\u0434\u0435\u043B\u044F\u043C \u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u044E\u0442",
  "canvas.models.totalShare": "{share} \u0432\u0441\u0435\u0445 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u0435\u0440\u0438\u043E\u0434\u0430",
  "canvas.models.latestQuarters": "\u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0435 {shown} \u0438\u0437 {total}",
  "canvas.models.quarters": "\u043A\u0432\u0430\u0440\u0442\u0430\u043B\u043E\u0432: {count}",
  "canvas.models.quarterly": "\u0422\u041E\u041A\u0415\u041D\u042B \u041F\u041E \u041A\u0412\u0410\u0420\u0422\u0410\u041B\u0410\u041C",
  "canvas.models.other": "\u0414\u0440\u0443\u0433\u0438\u0435",
  "canvas.models.conflict": "\u0414\u043E\u043B\u0438 \u0441\u043A\u0440\u044B\u0442\u044B: \u0438\u0442\u043E\u0433 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0440\u0430\u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F \u0441 \u0440\u0430\u0437\u0431\u0438\u0432\u043A\u043E\u0439 \u043F\u043E \u043C\u043E\u0434\u0435\u043B\u044F\u043C",
  "canvas.models.unattributed": "\u0411\u0435\u0437 \u043F\u0440\u0438\u0432\u044F\u0437\u043A\u0438 \u043A \u043C\u043E\u0434\u0435\u043B\u0438: {count} \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "canvas.models.quarterLead": "{quarter} \xB7 {model} {share}",
  "canvas.models.quarterNoBreakdown": "{quarter} \xB7 \u0431\u0435\u0437 \u0440\u0430\u0437\u0431\u0438\u0432\u043A\u0438",
  "canvas.models.quarterZero": "\u0438\u0442\u043E\u0433 \u043A\u0432\u0430\u0440\u0442\u0430\u043B\u0430 \u0440\u0430\u0432\u0435\u043D \u043D\u0443\u043B\u044E",
  "canvas.models.periodConflict": "\u0438\u0442\u043E\u0433 \u043F\u0435\u0440\u0438\u043E\u0434\u0430 \u0440\u0430\u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F \u0441 \u0440\u0430\u0437\u0431\u0438\u0432\u043A\u043E\u0439",
  "canvas.models.quarterConflict": "\u0440\u0430\u0437\u0431\u0438\u0432\u043A\u0430 \u043F\u0440\u0435\u0432\u044B\u0448\u0430\u0435\u0442 \u0438\u0442\u043E\u0433 \u043A\u0432\u0430\u0440\u0442\u0430\u043B\u0430",
  "canvas.models.sharesHidden": "\u0414\u043E\u043B\u0438 \u0441\u043A\u0440\u044B\u0442\u044B: {reason}",
  "canvas.rhythm.dailyYear": "\u0422\u041E\u041A\u0415\u041D\u042B \u041F\u041E \u0414\u041D\u042F\u041C \xB7 \u041F\u041E\u0421\u041B\u0415\u0414\u041D\u0418\u0415 52 \u041D\u0415\u0414\u0415\u041B\u0418",
  "canvas.rhythm.daily": "\u0422\u041E\u041A\u0415\u041D\u042B \u041F\u041E \u0414\u041D\u042F\u041C",
  "canvas.rhythm.codexStarts": "\u0421\u0422\u0410\u0420\u0422\u042B \u0421\u0415\u0421\u0421\u0418\u0419 CODEX",
  "canvas.rhythm.hourly": "\u0420\u0430\u0441\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u043F\u043E \u0447\u0430\u0441\u0430\u043C",
  "canvas.rhythm.streak": "\u0421\u0410\u041C\u0410\u042F \u0414\u041B\u0418\u041D\u041D\u0410\u042F \u0421\u0415\u0420\u0418\u042F \u0410\u041A\u0422\u0418\u0412\u041D\u042B\u0425 \u0414\u041D\u0415\u0419",
  "canvas.rhythm.daysShort": "{count} \u0434\u043D.",
  "canvas.rhythm.less": "\u041C\u0435\u043D\u044C\u0448\u0435",
  "canvas.rhythm.more": "\u0411\u043E\u043B\u044C\u0448\u0435 \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "canvas.arsenal.noData": "\u041D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u0431 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u0430\u0445 Codex",
  "canvas.arsenal.delegation": "\u0413\u041B\u0423\u0411\u0418\u041D\u0410 \u0414\u0415\u041B\u0415\u0413\u0418\u0420\u041E\u0412\u0410\u041D\u0418\u042F",
  "canvas.arsenal.partial": "\u043D\u0435\u043F\u043E\u043B\u043D\u044B\u0435 \u043D\u0430\u0431\u043B\u044E\u0434\u0435\u043D\u0438\u044F",
  "canvas.arsenal.observed": "\u043F\u043E \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438 Codex",
  "canvas.arsenal.toolCalls": "\u0432\u044B\u0437\u043E\u0432\u043E\u0432 \u0442\u0443\u043B\u043E\u0432",
  "canvas.arsenal.toolsPerPrompt": "\u0442\u0443\u043B\u043E\u0432 / \u043F\u0440\u043E\u043C\u043F\u0442",
  "canvas.arsenal.compactions": "\u043A\u043E\u043C\u043F\u0430\u043A\u0446\u0438\u0439",
  "canvas.arsenal.topClasses": "\u0413\u043B\u0430\u0432\u043D\u044B\u0435 \u043A\u043B\u0430\u0441\u0441\u044B: {classes}",
  "canvas.arsenal.mcp": "\u041F\u041E\u041F\u0423\u041B\u042F\u0420\u041D\u042B\u0415 MCP-\u0421\u0415\u0420\u0412\u0415\u0420\u042B",
  "canvas.arsenal.totalMcp": "\u0432\u0441\u0435\u0433\u043E {count} \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0439",
  "canvas.arsenal.skills": "\u0421\u041A\u0418\u041B\u041B\u042B CODEX",
  "canvas.arsenal.mentions": "\u043F\u043E \u0443\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u044F\u043C",
  "canvas.arsenal.classes": "\u0413\u041B\u0410\u0412\u041D\u042B\u0415 \u041A\u041B\u0410\u0421\u0421\u042B \u0414\u0415\u0419\u0421\u0422\u0412\u0418\u0419",
  "canvas.arsenal.calls": "\u043F\u043E \u0432\u044B\u0437\u043E\u0432\u0430\u043C",
  "canvas.spotlight.noData": "\u041D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E \u043F\u0438\u043A\u043E\u0432\u043E\u043C \u0434\u043D\u0435 Codex",
  "canvas.spotlight.sessions": "\u0421\u0435\u0441\u0441\u0438\u0439: {count}",
  "canvas.spotlight.timeline": "\u0425\u0420\u041E\u041D\u041E\u041B\u041E\u0413\u0418\u042F \u0414\u0415\u0419\u0421\u0422\u0412\u0418\u0419 CODEX",
  "canvas.spotlight.results": "\u0418\u0422\u041E\u0413 \u041F\u0418\u041A\u041E\u0412\u041E\u0413\u041E \u0414\u041D\u042F",
  "canvas.spotlight.events": "\u0441\u043E\u0431\u044B\u0442\u0438\u0439 \u0437\u0430 \u0434\u0435\u043D\u044C",
  "canvas.spotlight.topClass": "\u0433\u043B\u0430\u0432\u043D\u044B\u0439 \u043A\u043B\u0430\u0441\u0441 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0439",
  "canvas.persona.proof": "\u041F\u041E\u0427\u0415\u041C\u0423 \u042D\u0422\u041E\u0422 \u0422\u0418\u0422\u0423\u041B",
  "canvas.persona.theme": "\u0413\u043B\u0430\u0432\u043D\u0430\u044F \u0438\u043D\u0436\u0435\u043D\u0435\u0440\u043D\u0430\u044F \u0442\u0435\u043C\u0430: {theme}",
  "canvas.persona.sessionFocus": "\u0422\u041E\u041F \u041D\u0410\u041F\u0420\u0410\u0412\u041B\u0415\u041D\u0418\u0419 \u0412 \u0421\u0415\u0421\u0421\u0418\u042F\u0425 CODEX",
  "canvas.summary.generation": "\u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0433\u0435\u043D\u0435\u0440\u0430\u0446\u0438\u0438",
  "canvas.summary.total": "\u0432\u0441\u0435\u0433\u043E \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
  "canvas.summary.conflict": "\u0420\u0430\u0441\u0445\u043E\u0436\u0434\u0435\u043D\u0438\u0435 \u0441\u043E\u0441\u0442\u0430\u0432\u0430",
  "canvas.summary.cacheHit": "\u041A\u044D\u0448-\u0445\u0438\u0442 \u043E\u0442 \u0432\u0445\u043E\u0434\u0430: {share}"
};

// src/shared/i18n-facts.ts
var EN_FACTS = {
  "facts.period.rolling": "{days} days",
  "facts.period.range": "{start}\u2013{end}",
  "facts.quarter.name": "Q{quarter}",
  "facts.quarter.withYear": "Q{quarter} {year}",
  "facts.behavior.codex": "from Codex activity",
  "facts.usage.multiple": "Usage across agents",
  "facts.usage.source": "Usage from {source}",
  "facts.usage.agents": "Agent usage",
  "facts.sessions.reported": "sessions reported by sources",
  "facts.peakWindow.noSchedule": "no fixed schedule",
  "facts.peakWindow.range": "{start}\u2013{end}",
  "facts.signature.pair": "{from} \u2192 {to}",
  "facts.list.separator": " \xB7 ",
  "facts.duration.lessThanOneMinute": "< {value} min",
  "facts.duration.minutes": "{value} min",
  "facts.duration.hours": "{value} h",
  "facts.duration.hoursMinutes": "{hours} h {minutes} min",
  "facts.metaphor.singleEpic": "about the length of War and Peace",
  "facts.metaphor.epics.zero": "about {count} copies of War and Peace",
  "facts.metaphor.epics.one": "about {count} copy of War and Peace",
  "facts.metaphor.epics.two": "about {count} copies of War and Peace",
  "facts.metaphor.epics.few": "about {count} copies of War and Peace",
  "facts.metaphor.epics.many": "about {count} copies of War and Peace",
  "facts.metaphor.epics.other": "about {count} copies of War and Peace",
  "facts.metaphor.books.zero": "about {count} hefty books of code and ideas",
  "facts.metaphor.books.one": "about {count} hefty book of code and ideas",
  "facts.metaphor.books.two": "about {count} hefty books of code and ideas",
  "facts.metaphor.books.few": "about {count} hefty books of code and ideas",
  "facts.metaphor.books.many": "about {count} hefty books of code and ideas",
  "facts.metaphor.books.other": "about {count} hefty books of code and ideas",
  "facts.metaphor.pages.zero": "about {count} pages of engineering notes",
  "facts.metaphor.pages.one": "about {count} page of engineering notes",
  "facts.metaphor.pages.two": "about {count} pages of engineering notes",
  "facts.metaphor.pages.few": "about {count} pages of engineering notes",
  "facts.metaphor.pages.many": "about {count} pages of engineering notes",
  "facts.metaphor.pages.other": "about {count} pages of engineering notes"
};
var RU_FACTS = {
  "facts.period.rolling": "{days} \u0434\u043D\u0435\u0439",
  "facts.period.range": "{start}\u2013{end}",
  "facts.quarter.name": "{quarter}-\u0439 \u043A\u0432.",
  "facts.quarter.withYear": "{quarter}-\u0439 \u043A\u0432. {year}",
  "facts.behavior.codex": "\u043F\u043E \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438 Codex",
  "facts.usage.multiple": "\u0414\u0430\u043D\u043D\u044B\u0435 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u0438\u0445 \u0430\u0433\u0435\u043D\u0442\u043E\u0432",
  "facts.usage.source": "\u0414\u0430\u043D\u043D\u044B\u0435 {source}",
  "facts.usage.agents": "\u0414\u0430\u043D\u043D\u044B\u0435 \u0430\u0433\u0435\u043D\u0442\u043E\u0432",
  "facts.sessions.reported": "\u0441\u0435\u0441\u0441\u0438\u0438 \u043F\u043E \u043E\u0442\u0447\u0451\u0442\u0430\u043C \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u0432",
  "facts.peakWindow.noSchedule": "\u0431\u0435\u0437 \u0436\u0451\u0441\u0442\u043A\u043E\u0433\u043E \u0440\u0430\u0441\u043F\u0438\u0441\u0430\u043D\u0438\u044F",
  "facts.peakWindow.range": "{start}\u2013{end}",
  "facts.signature.pair": "{from} \u2192 {to}",
  "facts.list.separator": " \xB7 ",
  "facts.duration.lessThanOneMinute": "< {value} \u043C\u0438\u043D",
  "facts.duration.minutes": "{value} \u043C\u0438\u043D",
  "facts.duration.hours": "{value} \u0447",
  "facts.duration.hoursMinutes": "{hours} \u0447 {minutes} \u043C\u0438\u043D",
  "facts.metaphor.singleEpic": "\u043F\u0440\u0438\u043C\u0435\u0440\u043D\u043E \u043A\u0430\u043A \u0432\u0441\u044F \xAB\u0412\u043E\u0439\u043D\u0430 \u0438 \u043C\u0438\u0440\xBB \u0446\u0435\u043B\u0438\u043A\u043E\u043C",
  "facts.metaphor.epics.zero": "\u043A\u0430\u043A {count} \u043F\u043E\u043B\u043D\u044B\u0445 \u0441\u043E\u0431\u0440\u0430\u043D\u0438\u0439 \xAB\u0412\u043E\u0439\u043D\u044B \u0438 \u043C\u0438\u0440\u0430\xBB",
  "facts.metaphor.epics.one": "\u043A\u0430\u043A {count} \u043F\u043E\u043B\u043D\u043E\u0435 \u0441\u043E\u0431\u0440\u0430\u043D\u0438\u0435 \xAB\u0412\u043E\u0439\u043D\u044B \u0438 \u043C\u0438\u0440\u0430\xBB",
  "facts.metaphor.epics.two": "\u043A\u0430\u043A {count} \u043F\u043E\u043B\u043D\u044B\u0445 \u0441\u043E\u0431\u0440\u0430\u043D\u0438\u044F \xAB\u0412\u043E\u0439\u043D\u044B \u0438 \u043C\u0438\u0440\u0430\xBB",
  "facts.metaphor.epics.few": "\u043A\u0430\u043A {count} \u043F\u043E\u043B\u043D\u044B\u0445 \u0441\u043E\u0431\u0440\u0430\u043D\u0438\u044F \xAB\u0412\u043E\u0439\u043D\u044B \u0438 \u043C\u0438\u0440\u0430\xBB",
  "facts.metaphor.epics.many": "\u043A\u0430\u043A {count} \u043F\u043E\u043B\u043D\u044B\u0445 \u0441\u043E\u0431\u0440\u0430\u043D\u0438\u0439 \xAB\u0412\u043E\u0439\u043D\u044B \u0438 \u043C\u0438\u0440\u0430\xBB",
  "facts.metaphor.epics.other": "\u043A\u0430\u043A {count} \u043F\u043E\u043B\u043D\u044B\u0445 \u0441\u043E\u0431\u0440\u0430\u043D\u0438\u0439 \xAB\u0412\u043E\u0439\u043D\u044B \u0438 \u043C\u0438\u0440\u0430\xBB",
  "facts.metaphor.books.zero": "\u043A\u0430\u043A {count} \u0442\u043E\u043B\u0441\u0442\u044B\u0445 \u043A\u043D\u0438\u0433 \u043A\u043E\u0434\u0430 \u0438 \u0438\u0434\u0435\u0439",
  "facts.metaphor.books.one": "\u043A\u0430\u043A {count} \u0442\u043E\u043B\u0441\u0442\u0430\u044F \u043A\u043D\u0438\u0433\u0430 \u043A\u043E\u0434\u0430 \u0438 \u0438\u0434\u0435\u0439",
  "facts.metaphor.books.two": "\u043A\u0430\u043A {count} \u0442\u043E\u043B\u0441\u0442\u044B\u0435 \u043A\u043D\u0438\u0433\u0438 \u043A\u043E\u0434\u0430 \u0438 \u0438\u0434\u0435\u0439",
  "facts.metaphor.books.few": "\u043A\u0430\u043A {count} \u0442\u043E\u043B\u0441\u0442\u044B\u0435 \u043A\u043D\u0438\u0433\u0438 \u043A\u043E\u0434\u0430 \u0438 \u0438\u0434\u0435\u0439",
  "facts.metaphor.books.many": "\u043A\u0430\u043A {count} \u0442\u043E\u043B\u0441\u0442\u044B\u0445 \u043A\u043D\u0438\u0433 \u043A\u043E\u0434\u0430 \u0438 \u0438\u0434\u0435\u0439",
  "facts.metaphor.books.other": "\u043A\u0430\u043A {count} \u0442\u043E\u043B\u0441\u0442\u044B\u0445 \u043A\u043D\u0438\u0433 \u043A\u043E\u0434\u0430 \u0438 \u0438\u0434\u0435\u0439",
  "facts.metaphor.pages.zero": "\u043A\u0430\u043A {count} \u0441\u0442\u0440\u0430\u043D\u0438\u0446 \u0438\u043D\u0436\u0435\u043D\u0435\u0440\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A",
  "facts.metaphor.pages.one": "\u043A\u0430\u043A {count} \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u0438\u043D\u0436\u0435\u043D\u0435\u0440\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A",
  "facts.metaphor.pages.two": "\u043A\u0430\u043A {count} \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u0438\u043D\u0436\u0435\u043D\u0435\u0440\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A",
  "facts.metaphor.pages.few": "\u043A\u0430\u043A {count} \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u0438\u043D\u0436\u0435\u043D\u0435\u0440\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A",
  "facts.metaphor.pages.many": "\u043A\u0430\u043A {count} \u0441\u0442\u0440\u0430\u043D\u0438\u0446 \u0438\u043D\u0436\u0435\u043D\u0435\u0440\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A",
  "facts.metaphor.pages.other": "\u043A\u0430\u043A {count} \u0441\u0442\u0440\u0430\u043D\u0438\u0446 \u0438\u043D\u0436\u0435\u043D\u0435\u0440\u043D\u044B\u0445 \u0437\u0430\u043C\u0435\u0442\u043E\u043A"
};

// src/shared/i18n-player.ts
var EN_PLAYER = {
  "player.title": "VibeRecap {period}",
  "player.subtitle": "Vertical recap 9:16 (1080\xD71920) \xB7 Space to pause, \u2190/\u2192 to switch slides",
  "player.canvas": "Recap preview",
  "player.section.playback": "Player",
  "player.section.theme": "Theme",
  "player.section.audio": "Audio and soundtrack",
  "player.section.export": "Export for stories (no FFmpeg)",
  "player.controls.previous": "Previous slide",
  "player.controls.next": "Next slide",
  "player.controls.restart": "Restart",
  "player.controls.pause": "Pause",
  "player.controls.play": "Play",
  "player.controls.slideCounter": "Slide {current} / {total} \xB7 {elapsed} / {duration}",
  "player.theme.vibe-dark": "VibeRecap",
  "player.theme.cyber-violet": "Cyber Violet",
  "player.theme.minimal-mono": "Minimal",
  "player.theme.neon-wrapped": "Neon",
  "player.audio.trackPicker": "Choose soundtrack",
  "player.audio.muteOn": "Sound: On",
  "player.audio.muteOff": "Sound: Off",
  "player.audio.pickCustom": "Choose a track\u2026",
  "player.audio.start": "Start:",
  "player.audio.startAt": "Track start time",
  "player.audio.seconds": "{count} s",
  "player.audio.loading": "Loading soundtrack\u2026",
  "player.audio.loadingTrack": "Loading {name}\u2026",
  "player.audio.vibe-beat-1": "VibeBeat 1 \xB7 Electro Breakbeat",
  "player.audio.vibe-beat-2": "VibeBeat 2 \xB7 Big Beat Drive",
  "player.audio.vibe-beat-3": "VibeBeat 3 \xB7 Acid Synth Drive",
  "player.audio.embedded": "Embedded track",
  "player.audio.uploaded": "Your track: {name}",
  "player.audio.procedural": "Procedural VibeRecap soundtrack",
  "player.audio.proceduralCodex": "Procedural VibeRecap soundtrack \xB7 accented by Codex actions",
  "player.audio.silent": "Muted",
  "player.audio.custom": "Custom track",
  "player.audio.embeddedDecodeFailed": "Could not decode the embedded track. Using procedural audio.",
  "player.audio.bundledDecodeFailed": "Could not decode {name}. Using procedural audio.",
  "player.audio.fileTooLarge": "File is too large ({size} MB, limit {limit} MB).",
  "player.audio.durationUnknown": "Could not determine the audio duration before decoding.",
  "player.audio.durationLimit": "Track duration ({duration} min) exceeds the {limit}-minute limit.",
  "player.audio.decodeFailed": "The browser could not decode the audio file.",
  "player.audio.offsetReset": "The start offset exceeded the track duration ({duration} s) and was reset to zero.",
  "player.audio.fadesOut": "The remaining track ({duration} s) is shorter than the video. Audio fades out into silence.",
  "player.audio.status": "Audio:",
  "player.audio.connected": "Track ready:",
  "player.audio.connectedFile": "{name} ({duration} s)",
  "player.audio.error": "Audio error:",
  "player.export.status": "Export:",
  "player.export.progress": "Export progress",
  "player.export.ready": "Ready to play and export.",
  "player.export.downloadMp4": "Download story video (MP4)",
  "player.export.downloadWebm": "Download story video (WebM)",
  "player.export.cancel": "Cancel export",
  "player.export.currentPng": "Current slide (PNG)",
  "player.export.allZip": "All slides (ZIP)",
  "player.export.done": "Done!",
  "player.export.doneFile": "Done: {file}",
  "player.export.downloaded": "Downloaded file",
  "player.export.cancelled": "Cancelled:",
  "player.export.videoCancelled": "Export stopped. You can try again.",
  "player.export.zipCancelled": "ZIP export stopped.",
  "player.export.fallback": "Switched to fallback:",
  "player.export.fallbackDetails": "The encoder failed. Selected {detail}. Click \u201C{button}\u201D again.",
  "player.export.videoError": "Export error:",
  "player.export.pngSaved": "PNG saved:",
  "player.export.pngError": "PNG error:",
  "player.export.zipSaved": "ZIP saved:",
  "player.export.zipError": "ZIP error:",
  "player.export.zipProgress": "Packing cards: {done} / {total}\u2026",
  "player.export.videoUnavailable": "Video export unavailable in this browser",
  "player.export.videoUnavailableDetails": "Open recap.html in Chrome or Edge to export video. PNG and ZIP are available.",
  "player.export.webcodecsMp4": "WebCodecs MP4 ({video} + {audio}, 1080\xD71920 at 30 fps)",
  "player.export.webcodecsSoftwareMp4": "WebCodecs MP4 ({video} + {audio}, software encoding, 1080\xD71920 at 30 fps)",
  "player.export.missingVideoEncoder": "WebCodecs video encoder unavailable (H.264/VP9)",
  "player.export.missingAudioEncoder": "WebCodecs audio encoder unavailable (AAC/Opus)",
  "player.export.webcodecsInsecure": "The browser disabled WebCodecs for file://",
  "player.export.webcodecsUnsupported": "WebCodecs API unavailable",
  "player.export.mediaRecorderMp4": "MediaRecorder MP4 ({mime}, real-time recording)",
  "player.export.mediaRecorderWebm": "MediaRecorder WebM ({mime}, real-time recording)",
  "player.export.mediaRecorderFallback": "{method} \xB7 Reason: {reason}",
  "player.export.mp4Unavailable": "The browser's MediaRecorder does not support MP4.",
  "player.export.mediaRecorderStartFailed": "MediaRecorder could not start ({mime}).",
  "player.export.mediaRecorderFailed": "MediaRecorder could not finish recording.",
  "player.export.mediaRecorderProgress": "Recording {format} ({elapsed} / {total} s). Keep this tab open\u2026",
  "player.export.encodingFailed": "The browser encoder failed.",
  "player.export.renderProgress": "Rendering MP4: frame {frame} / {total} ({percent})",
  "player.export.finalizingMp4": "Finalizing MP4\u2026",
  "player.export.canvasUnavailable": "Canvas 2D is unavailable.",
  "player.export.pngEncodingFailed": "The browser could not encode the PNG."
};
var RU_PLAYER = {
  "player.title": "VibeRecap {period}",
  "player.subtitle": "\u0412\u0435\u0440\u0442\u0438\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u0440\u043E\u043B\u0438\u043A 9:16 (1080\xD71920) \xB7 \u041F\u0440\u043E\u0431\u0435\u043B \u2014 \u043F\u0430\u0443\u0437\u0430, \u2190/\u2192 \u2014 \u0441\u043B\u0430\u0439\u0434\u044B",
  "player.canvas": "\u041F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0440\u0435\u043A\u0430\u043F\u0430",
  "player.section.playback": "\u041F\u043B\u0435\u0435\u0440",
  "player.section.theme": "\u0422\u0435\u043C\u0430 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u044F",
  "player.section.audio": "\u0417\u0432\u0443\u043A \u0438 \u0442\u0440\u0435\u043A",
  "player.section.export": "\u042D\u043A\u0441\u043F\u043E\u0440\u0442 \u0434\u043B\u044F \u0441\u0442\u043E\u0440\u0438\u0441 (\u0431\u0435\u0437 ffmpeg)",
  "player.controls.previous": "\u041F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0439 \u0441\u043B\u0430\u0439\u0434",
  "player.controls.next": "\u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u0441\u043B\u0430\u0439\u0434",
  "player.controls.restart": "\u0421\u043D\u0430\u0447\u0430\u043B\u0430",
  "player.controls.pause": "\u041F\u0430\u0443\u0437\u0430",
  "player.controls.play": "\u0418\u0433\u0440\u0430\u0442\u044C",
  "player.controls.slideCounter": "\u0421\u043B\u0430\u0439\u0434 {current} / {total} \xB7 {elapsed} / {duration}",
  "player.theme.vibe-dark": "VibeRecap",
  "player.theme.cyber-violet": "\u041A\u0438\u0431\u0435\u0440\u0444\u0438\u043E\u043B\u0435\u0442",
  "player.theme.minimal-mono": "\u041C\u0438\u043D\u0438\u043C\u0430\u043B\u0438\u0437\u043C",
  "player.theme.neon-wrapped": "\u041D\u0435\u043E\u043D",
  "player.audio.trackPicker": "\u0412\u044B\u0431\u043E\u0440 \u0442\u0440\u0435\u043A\u0430",
  "player.audio.muteOn": "\u0417\u0432\u0443\u043A: \u0412\u043A\u043B",
  "player.audio.muteOff": "\u0417\u0432\u0443\u043A: \u0412\u044B\u043A\u043B",
  "player.audio.pickCustom": "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0441\u0432\u043E\u0439 \u0442\u0440\u0435\u043A\u2026",
  "player.audio.start": "\u0421\u0442\u0430\u0440\u0442:",
  "player.audio.startAt": "\u041F\u043E\u0437\u0438\u0446\u0438\u044F \u043D\u0430\u0447\u0430\u043B\u0430 \u0442\u0440\u0435\u043A\u0430",
  "player.audio.seconds": "{count} \u0441",
  "player.audio.loading": "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0442\u0440\u0435\u043A\u0430\u2026",
  "player.audio.loadingTrack": "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 {name}\u2026",
  "player.audio.vibe-beat-1": "VibeBeat 1 \xB7 Electro Breakbeat",
  "player.audio.vibe-beat-2": "VibeBeat 2 \xB7 Big Beat Drive",
  "player.audio.vibe-beat-3": "VibeBeat 3 \xB7 Acid Synth Drive",
  "player.audio.embedded": "\u0412\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0439 \u0442\u0440\u0435\u043A",
  "player.audio.uploaded": "\u0421\u0432\u043E\u0439 \u0442\u0440\u0435\u043A: {name}",
  "player.audio.procedural": "\u041F\u0440\u043E\u0446\u0435\u0434\u0443\u0440\u043D\u044B\u0439 \u0441\u0430\u0443\u043D\u0434\u0442\u0440\u0435\u043A VibeRecap",
  "player.audio.proceduralCodex": "\u041F\u0440\u043E\u0446\u0435\u0434\u0443\u0440\u043D\u044B\u0439 \u0441\u0430\u0443\u043D\u0434\u0442\u0440\u0435\u043A VibeRecap \xB7 \u0430\u043A\u0446\u0435\u043D\u0442\u044B \u043F\u043E \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044F\u043C Codex",
  "player.audio.silent": "\u0411\u0435\u0437 \u0437\u0432\u0443\u043A\u0430",
  "player.audio.custom": "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u0438\u0439 \u0442\u0440\u0435\u043A",
  "player.audio.embeddedDecodeFailed": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0434\u0435\u043A\u043E\u0434\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0439 \u0442\u0440\u0435\u043A. \u0412\u043A\u043B\u044E\u0447\u0451\u043D \u043F\u0440\u043E\u0446\u0435\u0434\u0443\u0440\u043D\u044B\u0439 \u0437\u0432\u0443\u043A.",
  "player.audio.bundledDecodeFailed": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0434\u0435\u043A\u043E\u0434\u0438\u0440\u043E\u0432\u0430\u0442\u044C {name}. \u0412\u043A\u043B\u044E\u0447\u0451\u043D \u043F\u0440\u043E\u0446\u0435\u0434\u0443\u0440\u043D\u044B\u0439 \u0437\u0432\u0443\u043A.",
  "player.audio.fileTooLarge": "\u0424\u0430\u0439\u043B \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439 ({size} \u041C\u0411, \u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C {limit} \u041C\u0411).",
  "player.audio.durationUnknown": "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0438\u0442\u044C \u0434\u043B\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0430\u0443\u0434\u0438\u043E\u0444\u0430\u0439\u043B\u0430 \u0434\u043E \u0434\u0435\u043A\u043E\u0434\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044F.",
  "player.audio.durationLimit": "\u0414\u043B\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0442\u0440\u0435\u043A\u0430 ({duration} \u043C\u0438\u043D) \u043F\u0440\u0435\u0432\u044B\u0448\u0430\u0435\u0442 \u043B\u0438\u043C\u0438\u0442 {limit} \u043C\u0438\u043D.",
  "player.audio.decodeFailed": "\u0411\u0440\u0430\u0443\u0437\u0435\u0440 \u043D\u0435 \u0441\u043C\u043E\u0433 \u0434\u0435\u043A\u043E\u0434\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0430\u0443\u0434\u0438\u043E\u0444\u0430\u0439\u043B.",
  "player.audio.offsetReset": "\u0421\u043C\u0435\u0449\u0435\u043D\u0438\u0435 \u0441\u0442\u0430\u0440\u0442\u0430 \u043F\u0440\u0435\u0432\u044B\u0448\u0430\u043B\u043E \u0434\u043B\u0438\u043D\u0443 \u0442\u0440\u0435\u043A\u0430 ({duration} \u0441), \u043F\u043E\u044D\u0442\u043E\u043C\u0443 \u0441\u0442\u0430\u0440\u0442 \u0441\u0431\u0440\u043E\u0448\u0435\u043D \u043D\u0430 \u043D\u043E\u043B\u044C.",
  "player.audio.fadesOut": "\u041E\u0441\u0442\u0430\u0442\u043E\u043A \u0442\u0440\u0435\u043A\u0430 ({duration} \u0441) \u043A\u043E\u0440\u043E\u0447\u0435 \u0440\u043E\u043B\u0438\u043A\u0430. \u0417\u0432\u0443\u043A \u043F\u043B\u0430\u0432\u043D\u043E \u0437\u0430\u0442\u0438\u0445\u043D\u0435\u0442.",
  "player.audio.status": "\u0410\u0443\u0434\u0438\u043E:",
  "player.audio.connected": "\u0422\u0440\u0435\u043A \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D:",
  "player.audio.connectedFile": "{name} ({duration} \u0441)",
  "player.audio.error": "\u041E\u0448\u0438\u0431\u043A\u0430 \u0430\u0443\u0434\u0438\u043E:",
  "player.export.status": "\u042D\u043A\u0441\u043F\u043E\u0440\u0442:",
  "player.export.progress": "\u041F\u0440\u043E\u0433\u0440\u0435\u0441\u0441 \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0430",
  "player.export.ready": "\u0413\u043E\u0442\u043E\u0432\u043E \u043A \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0443 \u0438 \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0443.",
  "player.export.downloadMp4": "\u0421\u043A\u0430\u0447\u0430\u0442\u044C \u0440\u043E\u043B\u0438\u043A \u0434\u043B\u044F \u0441\u0442\u043E\u0440\u0438\u0441 (MP4)",
  "player.export.downloadWebm": "\u0421\u043A\u0430\u0447\u0430\u0442\u044C \u0440\u043E\u043B\u0438\u043A \u0434\u043B\u044F \u0441\u0442\u043E\u0440\u0438\u0441 (WebM)",
  "player.export.cancel": "\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u044D\u043A\u0441\u043F\u043E\u0440\u0442",
  "player.export.currentPng": "\u0422\u0435\u043A\u0443\u0449\u0430\u044F \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 (PNG)",
  "player.export.allZip": "\u0412\u0441\u0435 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 (ZIP)",
  "player.export.done": "\u0413\u043E\u0442\u043E\u0432\u043E!",
  "player.export.doneFile": "\u0413\u043E\u0442\u043E\u0432\u043E: {file}",
  "player.export.downloaded": "\u0421\u043A\u0430\u0447\u0430\u043D \u0444\u0430\u0439\u043B",
  "player.export.cancelled": "\u041E\u0442\u043C\u0435\u043D\u0435\u043D\u043E:",
  "player.export.videoCancelled": "\u042D\u043A\u0441\u043F\u043E\u0440\u0442 \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D. \u041C\u043E\u0436\u043D\u043E \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u044C \u0441\u043D\u043E\u0432\u0430.",
  "player.export.zipCancelled": "\u0423\u043F\u0430\u043A\u043E\u0432\u043A\u0430 ZIP \u043E\u0442\u043C\u0435\u043D\u0435\u043D\u0430.",
  "player.export.fallback": "\u041F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0435\u043D\u043E \u043D\u0430 \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u044B\u0439 \u0440\u0435\u0436\u0438\u043C:",
  "player.export.fallbackDetails": "\u042D\u043D\u043A\u043E\u0434\u0435\u0440 \u043D\u0435 \u0441\u0440\u0430\u0431\u043E\u0442\u0430\u043B. \u0412\u044B\u0431\u0440\u0430\u043D {detail}. \u041D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB{button}\xBB \u0435\u0449\u0451 \u0440\u0430\u0437.",
  "player.export.videoError": "\u041E\u0448\u0438\u0431\u043A\u0430 \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0430:",
  "player.export.pngSaved": "PNG \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D:",
  "player.export.pngError": "\u041E\u0448\u0438\u0431\u043A\u0430 PNG:",
  "player.export.zipSaved": "ZIP \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D:",
  "player.export.zipError": "\u041E\u0448\u0438\u0431\u043A\u0430 ZIP:",
  "player.export.zipProgress": "\u0423\u043F\u0430\u043A\u043E\u0432\u043A\u0430 \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A \u0432 ZIP: {done} / {total}\u2026",
  "player.export.videoUnavailable": "\u042D\u043A\u0441\u043F\u043E\u0440\u0442 \u0432\u0438\u0434\u0435\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0432 \u044D\u0442\u043E\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435",
  "player.export.videoUnavailableDetails": "\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 recap.html \u0432 Chrome \u0438\u043B\u0438 Edge \u0434\u043B\u044F \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0430 \u0432\u0438\u0434\u0435\u043E. PNG \u0438 ZIP \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B.",
  "player.export.webcodecsMp4": "WebCodecs MP4 ({video} + {audio}, 1080\xD71920 \u043F\u0440\u0438 30 \u043A\u0430\u0434\u0440/\u0441)",
  "player.export.webcodecsSoftwareMp4": "WebCodecs MP4 ({video} + {audio}, \u043F\u0440\u043E\u0433\u0440\u0430\u043C\u043C\u043D\u043E\u0435 \u043A\u043E\u0434\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435, 1080\xD71920 \u043F\u0440\u0438 30 \u043A\u0430\u0434\u0440/\u0441)",
  "player.export.missingVideoEncoder": "\u041D\u0435\u0442 \u0432\u0438\u0434\u0435\u043E\u044D\u043D\u043A\u043E\u0434\u0435\u0440\u0430 WebCodecs (H.264/VP9)",
  "player.export.missingAudioEncoder": "\u041D\u0435\u0442 \u0430\u0443\u0434\u0438\u043E\u044D\u043D\u043A\u043E\u0434\u0435\u0440\u0430 WebCodecs (AAC/Opus)",
  "player.export.webcodecsInsecure": "\u0411\u0440\u0430\u0443\u0437\u0435\u0440 \u043E\u0442\u043A\u043B\u044E\u0447\u0438\u043B WebCodecs \u0434\u043B\u044F file://",
  "player.export.webcodecsUnsupported": "WebCodecs API \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442\u0441\u044F",
  "player.export.mediaRecorderMp4": "MediaRecorder MP4 ({mime}, \u0437\u0430\u043F\u0438\u0441\u044C \u0432 \u0440\u0435\u0430\u043B\u044C\u043D\u043E\u043C \u0432\u0440\u0435\u043C\u0435\u043D\u0438)",
  "player.export.mediaRecorderWebm": "MediaRecorder WebM ({mime}, \u0437\u0430\u043F\u0438\u0441\u044C \u0432 \u0440\u0435\u0430\u043B\u044C\u043D\u043E\u043C \u0432\u0440\u0435\u043C\u0435\u043D\u0438)",
  "player.export.mediaRecorderFallback": "{method} \xB7 \u041F\u0440\u0438\u0447\u0438\u043D\u0430: {reason}",
  "player.export.mp4Unavailable": "MediaRecorder \u0432 \u044D\u0442\u043E\u043C \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435 \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 MP4.",
  "player.export.mediaRecorderStartFailed": "MediaRecorder \u043D\u0435 \u0441\u043C\u043E\u0433 \u0441\u0442\u0430\u0440\u0442\u043E\u0432\u0430\u0442\u044C ({mime}).",
  "player.export.mediaRecorderFailed": "MediaRecorder \u043D\u0435 \u0441\u043C\u043E\u0433 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C \u0437\u0430\u043F\u0438\u0441\u044C.",
  "player.export.mediaRecorderProgress": "\u0417\u0430\u043F\u0438\u0441\u044C {format} ({elapsed} / {total} \u0441). \u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0432\u043A\u043B\u0430\u0434\u043A\u0443 \u043E\u0442\u043A\u0440\u044B\u0442\u043E\u0439\u2026",
  "player.export.encodingFailed": "\u042D\u043D\u043A\u043E\u0434\u0435\u0440 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430 \u043D\u0435 \u0441\u0440\u0430\u0431\u043E\u0442\u0430\u043B.",
  "player.export.renderProgress": "\u0420\u0435\u043D\u0434\u0435\u0440 MP4: \u043A\u0430\u0434\u0440 {frame} / {total} ({percent})",
  "player.export.finalizingMp4": "\u0424\u0438\u043D\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044F MP4\u2026",
  "player.export.canvasUnavailable": "Canvas 2D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D.",
  "player.export.pngEncodingFailed": "\u0411\u0440\u0430\u0443\u0437\u0435\u0440 \u043D\u0435 \u0441\u043C\u043E\u0433 \u0441\u0444\u043E\u0440\u043C\u0438\u0440\u043E\u0432\u0430\u0442\u044C PNG."
};
function formatPlayerClock(seconds, i18n) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = i18n.number(Math.floor(total / 60), { useGrouping: false });
  const remainder = i18n.number(total % 60, { minimumIntegerDigits: 2, useGrouping: false });
  const clock = `${minutes}:${remainder}`;
  return i18n.direction === "rtl" ? `\u2066${clock}\u2069` : clock;
}

// src/shared/locale.ts
var LANGTAG = /^([a-z]{2,3}(?:-[a-z]{3}){0,3}|[a-z]{4}|[a-z]{5,8})(?:-([a-z]{4}))?(?:-([a-z]{2}|[0-9]{3}))?((?:-(?:[a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*)((?:-[0-9a-wy-z](?:-[a-z0-9]{2,8})+)*)((?:-x(?:-[a-z0-9]{1,8})+)?)$/i;
var PRIVATE_USE = /^x(?:-[a-z0-9]{1,8})+$/i;
var GRANDFATHERED = /* @__PURE__ */ new Map([
  ["en-gb-oed", ["en-GB-oed", "en-GB-oxendict"]],
  ["i-ami", ["i-ami", "ami"]],
  ["i-bnn", ["i-bnn", "bnn"]],
  ["i-default", ["i-default"]],
  ["i-enochian", ["i-enochian"]],
  ["i-hak", ["i-hak", "hak"]],
  ["i-klingon", ["i-klingon", "tlh"]],
  ["i-lux", ["i-lux", "lb"]],
  ["i-mingo", ["i-mingo"]],
  ["i-navajo", ["i-navajo", "nv"]],
  ["i-pwn", ["i-pwn", "pwn"]],
  ["i-tao", ["i-tao", "tao"]],
  ["i-tay", ["i-tay", "tay"]],
  ["i-tsu", ["i-tsu", "tsu"]],
  ["sgn-be-fr", ["sgn-BE-FR", "sfb"]],
  ["sgn-be-nl", ["sgn-BE-NL", "vgt"]],
  ["sgn-ch-de", ["sgn-CH-DE", "sgg"]],
  ["art-lojban", ["art-lojban", "jbo"]],
  ["cel-gaulish", ["cel-gaulish"]],
  ["no-bok", ["no-bok", "nb"]],
  ["no-nyn", ["no-nyn", "nn"]],
  ["zh-guoyu", ["zh-guoyu", "cmn"]],
  ["zh-hakka", ["zh-hakka", "hak"]],
  ["zh-min", ["zh-min"]],
  ["zh-min-nan", ["zh-min-nan", "nan"]],
  ["zh-xiang", ["zh-xiang", "hsn"]]
]);
function normalizeLocale(value) {
  if (value !== value.trim()) return;
  const lower = value.toLowerCase();
  const grandfathered = GRANDFATHERED.get(lower);
  if (grandfathered) return grandfathered[0];
  if (PRIVATE_USE.test(lower)) return lower;
  const match = LANGTAG.exec(lower);
  if (!match) return;
  const [, language = "", script = "", region = "", variants = "", extensions = "", privateUse = ""] = match;
  const variantTags = variants.slice(1).split("-").filter(Boolean);
  const singletons = extensions.split("-").filter((subtag) => subtag.length === 1);
  if (new Set(variantTags).size !== variantTags.length || new Set(singletons).size !== singletons.length) return;
  return [
    language,
    script && `-${script[0].toUpperCase()}${script.slice(1)}`,
    region && `-${region.toUpperCase()}`,
    variants,
    extensions,
    privateUse
  ].join("");
}
var localeDisplayNames = {
  language: new Intl.DisplayNames("en", { type: "language", fallback: "none" }),
  script: new Intl.DisplayNames("en", { type: "script", fallback: "none" }),
  region: new Intl.DisplayNames("en", { type: "region", fallback: "none" })
};
function standardLocaleCore(parts) {
  const [, language = "", script = "", region = ""] = LANGTAG.exec(parts.join("-")) ?? [];
  const languages = language ? language.split("-") : [];
  const trusted = languages.map((part, index) => index === 0 && part.length !== 4 && !/^q[a-t][a-z]$/i.test(part) && (part === "und" || !!localeDisplayNames.language.of(part)));
  if (script) {
    const titleCase = script[0].toUpperCase() + script.slice(1);
    trusted.push(!/^qa(?:a[a-z]|b[a-x])$/i.test(script) && !!localeDisplayNames.script.of(titleCase));
  }
  if (region) {
    trusted.push(!/^(?:aa|q[m-z]|x[a-z]|zz)$/i.test(region) && !!localeDisplayNames.region.of(region.toUpperCase()));
  }
  return trusted;
}
var unicodeOptions = /* @__PURE__ */ new Map([
  ["ca", new Set(Intl.supportedValuesOf("calendar"))],
  ["co", new Set(Intl.supportedValuesOf("collation"))],
  ["cu", new Set(Intl.supportedValuesOf("currency").map((value) => value.toLowerCase()))],
  ["nu", new Set(Intl.supportedValuesOf("numberingSystem"))],
  ["hc", /* @__PURE__ */ new Set(["h11", "h12", "h23", "h24"])],
  ["kf", /* @__PURE__ */ new Set(["upper", "lower", "false"])],
  ["kn", /* @__PURE__ */ new Set(["", "true", "false"])]
]);
function standardLocaleRanges(value) {
  const normalized = normalizeLocale(value);
  if (!normalized || normalized.startsWith("x-")) return [];
  const lower = normalized.toLowerCase();
  if (GRANDFATHERED.has(lower)) return [{ start: 0, end: value.length }];
  const parts = lower.split("-");
  const trusted = standardLocaleCore(parts);
  for (let start = parts.findIndex((part) => part.length === 1); start >= 0; ) {
    const singleton = parts[start];
    if (singleton === "x") break;
    let end = start + 1;
    while (end < parts.length && parts[end].length > 1) end++;
    if (singleton === "u") {
      for (let key = start + 1; key < end; ) {
        if (parts[key].length !== 2) {
          key++;
          continue;
        }
        let next = key + 1;
        while (next < end && parts[next].length !== 2) next++;
        if (unicodeOptions.get(parts[key])?.has(parts.slice(key + 1, next).join("-"))) {
          for (let i = key; i < next; i++) trusted[i] = true;
        }
        key = next;
      }
      trusted[start] = true;
    } else if (singleton === "t") {
      const source2 = parts.slice(start + 1, end);
      const field = source2.findIndex((part) => /^[a-z]\d$/.test(part));
      const core = standardLocaleCore(field < 0 ? source2 : source2.slice(0, field));
      core.forEach((isStandard, index) => {
        trusted[start + 1 + index] = isStandard;
      });
      trusted[start] = true;
    }
    start = end < parts.length ? end : -1;
  }
  const ranges = [];
  let offset = 0;
  for (const [index, part] of parts.entries()) {
    const end = offset + part.length;
    if (trusted[index]) {
      const previous = ranges.at(-1);
      if (previous?.end === offset - 1) previous.end = end;
      else ranges.push({ start: offset, end });
    }
    offset = end + 1;
  }
  return ranges;
}
function normalizeEnvironmentLocale(value) {
  const base = value.trim().split(/[.@]/, 1)[0];
  if (/^(?:C|POSIX)$/i.test(base)) return "en";
  return normalizeLocale(base.replaceAll("_", "-"));
}
function selectLocale(environment, systemLocale = Intl.DateTimeFormat().resolvedOptions().locale) {
  for (const key of ["LC_ALL", "LC_MESSAGES", "LANG"]) {
    const value = environment[key];
    const locale = value && normalizeEnvironmentLocale(value);
    if (locale) return locale;
  }
  return normalizeLocale(systemLocale) ?? "en";
}
function languageOf(locale) {
  const normalized = normalizeLocale(locale);
  if (!normalized || normalized.startsWith("x-")) return "und";
  const [language] = (GRANDFATHERED.get(normalized.toLowerCase())?.[1] ?? normalized).split("-");
  return language === "i" ? "und" : language;
}
function isBuiltinLocale(locale) {
  const language = languageOf(locale);
  return language === "en" || language === "ru";
}
function resolveIntlLocale(locale) {
  const normalized = normalizeLocale(locale);
  if (!normalized || normalized.startsWith("x-")) return "en";
  const preferred = GRANDFATHERED.get(normalized.toLowerCase())?.[1] ?? normalized;
  const [, language = "", extended = "", , tail = ""] = /^(?:([a-z]{2,3})-([a-z]{3})(-[a-z]{3}){0,2})(.*)$/i.exec(preferred) ?? [];
  const candidates = [preferred, ...extended ? [extended + tail, language + tail] : [], languageOf(locale)];
  for (const candidate of candidates) {
    try {
      const [supported] = Intl.DateTimeFormat.supportedLocalesOf(candidate);
      if (supported && Intl.NumberFormat.supportedLocalesOf(supported).length > 0) return supported;
    } catch {
    }
  }
  return "en";
}
var RTL_SCRIPTS = /* @__PURE__ */ new Set(["Adlm", "Arab", "Hebr", "Mand", "Nkoo", "Rohg", "Samr", "Syrc", "Thaa"]);
var RTL_LANGUAGES = /* @__PURE__ */ new Set(["ar", "ckb", "dv", "fa", "he", "ks", "ps", "sd", "ug", "ur", "yi"]);
function localeDirection(locale) {
  const normalized = normalizeLocale(locale);
  const explicitScript = normalized && LANGTAG.exec(normalized)?.[2];
  if (explicitScript) return RTL_SCRIPTS.has(explicitScript) ? "rtl" : "ltr";
  const supported = resolveIntlLocale(locale);
  const script = new Intl.Locale(supported).maximize().script;
  return script && RTL_SCRIPTS.has(script) || RTL_LANGUAGES.has(languageOf(locale)) ? "rtl" : "ltr";
}

// src/shared/i18n.ts
var TOOL_CLASS_KEYS = {
  \u043F\u043E\u0438\u0441\u043A: "tool.search",
  \u0447\u0442\u0435\u043D\u0438\u0435: "tool.read",
  \u043F\u0440\u0430\u0432\u043A\u0430: "tool.edit",
  \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B: "tool.terminal",
  \u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435: "tool.planning",
  \u0441\u043A\u0438\u043B\u043B\u044B: "tool.skills",
  MCP: "tool.mcp",
  \u0430\u0433\u0435\u043D\u0442\u044B: "tool.agents",
  \u043F\u0440\u043E\u0447\u0435\u0435: "tool.other"
};
var ENGINEERING_TOPIC_KEYS = {
  "\u0430\u0440\u0445\u0438\u0442\u0435\u043A\u0442\u0443\u0440\u0430 \u0438 \u043A\u043E\u043D\u0442\u0440\u0430\u043A\u0442\u044B": "topic.architecture",
  "\u043E\u0442\u043B\u0430\u0434\u043A\u0430 \u0438 \u0431\u0430\u0433\u0438": "topic.debugging",
  \u0442\u0435\u0441\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435: "topic.testing",
  "\u0440\u0435\u0444\u0430\u043A\u0442\u043E\u0440\u0438\u043D\u0433 \u0438 \u0440\u0435\u0432\u044C\u044E": "topic.refactoring",
  "\u0438\u043D\u0444\u0440\u0430\u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0430 \u0438 \u0434\u0435\u043F\u043B\u043E\u0439": "topic.infrastructure",
  "\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0438 \u0441\u043F\u0435\u043A\u0438": "topic.planning",
  "\u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441 \u0438 \u0432\u0438\u0437\u0443\u0430\u043B": "topic.interface",
  "\u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0438 \u043D\u0430\u0433\u0440\u0443\u0437\u043A\u0430": "topic.performance"
};
var EN_ENUMS = {
  "tool.search": "search",
  "tool.read": "reading",
  "tool.edit": "editing",
  "tool.terminal": "terminal",
  "tool.planning": "planning",
  "tool.skills": "skills",
  "tool.mcp": "MCP",
  "tool.agents": "agents",
  "tool.other": "other",
  "topic.architecture": "architecture and contracts",
  "topic.debugging": "debugging and bugs",
  "topic.testing": "testing",
  "topic.refactoring": "refactoring and review",
  "topic.infrastructure": "infrastructure and deployment",
  "topic.planning": "planning and specs",
  "topic.interface": "interfaces and visuals",
  "topic.performance": "performance and load"
};
var RU_ENUMS = {
  "tool.search": "\u043F\u043E\u0438\u0441\u043A",
  "tool.read": "\u0447\u0442\u0435\u043D\u0438\u0435",
  "tool.edit": "\u043F\u0440\u0430\u0432\u043A\u0430",
  "tool.terminal": "\u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B",
  "tool.planning": "\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435",
  "tool.skills": "\u0441\u043A\u0438\u043B\u043B\u044B",
  "tool.mcp": "MCP",
  "tool.agents": "\u0430\u0433\u0435\u043D\u0442\u044B",
  "tool.other": "\u043F\u0440\u043E\u0447\u0435\u0435",
  "topic.architecture": "\u0430\u0440\u0445\u0438\u0442\u0435\u043A\u0442\u0443\u0440\u0430 \u0438 \u043A\u043E\u043D\u0442\u0440\u0430\u043A\u0442\u044B",
  "topic.debugging": "\u043E\u0442\u043B\u0430\u0434\u043A\u0430 \u0438 \u0431\u0430\u0433\u0438",
  "topic.testing": "\u0442\u0435\u0441\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435",
  "topic.refactoring": "\u0440\u0435\u0444\u0430\u043A\u0442\u043E\u0440\u0438\u043D\u0433 \u0438 \u0440\u0435\u0432\u044C\u044E",
  "topic.infrastructure": "\u0438\u043D\u0444\u0440\u0430\u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0430 \u0438 \u0434\u0435\u043F\u043B\u043E\u0439",
  "topic.planning": "\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0438 \u0441\u043F\u0435\u043A\u0438",
  "topic.interface": "\u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441 \u0438 \u0432\u0438\u0437\u0443\u0430\u043B",
  "topic.performance": "\u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0438 \u043D\u0430\u0433\u0440\u0443\u0437\u043A\u0430"
};
var EN_LABELS = { ...EN_ENUMS, ...EN_FACTS, ...EN_CANVAS, ...EN_PLAYER };
var RU_LABELS = { ...RU_ENUMS, ...RU_FACTS, ...RU_CANVAS, ...RU_PLAYER };
var UI_LABEL_KEYS = Object.keys(EN_LABELS);
var OPTIONAL_UI_LABELS = /* @__PURE__ */ new Set(["canvas.models.quarterLead", "canvas.persona.sessionFocus"]);
var slotPattern = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g;
function slots(value) {
  return [...new Set(Array.from(value.matchAll(slotPattern), (match) => match[1]))].sort();
}
function uiLabelError(key, value) {
  if (typeof value !== "string" || value.trim().length === 0) return "Expected a non-empty string.";
  const template = EN_LABELS[key];
  const limit = Math.min(280, Math.max(48, Array.from(template).length * 3));
  if (Array.from(value).length > limit) return `Label exceeds ${limit} characters.`;
  const required = slots(template);
  if (/[{}]/.test(value.replace(slotPattern, "")) || slots(value).join(",") !== required.join(",")) {
    const expected = required.length ? required.map((name) => `{${name}}`).join(", ") : "none";
    return `Expected named placeholders: ${expected}.`;
  }
}
function validatedUiLabelSlotRanges(key, value) {
  if (!Object.hasOwn(EN_LABELS, key) || uiLabelError(key, value)) return [];
  return Array.from(value.matchAll(slotPattern), ({ index, 0: slot }) => ({ start: index, end: index + slot.length }));
}
function validateUiLabels(locale, labels, requireComplete = true) {
  const issues = [];
  if (labels !== void 0 && (!labels || typeof labels !== "object" || Array.isArray(labels))) {
    return [{ field: "uiLabels", message: "Expected an object of translated labels." }];
  }
  const values = labels ?? {};
  for (const [key, value] of Object.entries(values)) {
    if (!Object.hasOwn(EN_LABELS, key)) {
      issues.push({ field: "uiLabels", message: "Unknown label key. See the EN_LABELS registry." });
      continue;
    }
    const message = uiLabelError(key, value);
    if (message) issues.push({ field: `uiLabels.${key}`, message });
  }
  if (requireComplete && !isBuiltinLocale(locale)) {
    const missing = UI_LABEL_KEYS.filter((key) => !OPTIONAL_UI_LABELS.has(key) && !Object.hasOwn(values, key));
    if (missing.length > 0) {
      issues.push({
        field: `uiLabels.${missing[0]}`,
        message: `Translate the full uiLabels dictionary for this locale. Missing labels: ${missing.length}.`
      });
    }
  }
  return issues;
}
function createI18n(locale = "en", overrides = {}) {
  const intlLocale = resolveIntlLocale(locale);
  const language = languageOf(locale);
  const labels = language === "ru" ? RU_LABELS : EN_LABELS;
  const direction = localeDirection(locale);
  const numbers = /* @__PURE__ */ new Map();
  const dates = /* @__PURE__ */ new Map();
  function number(value, options = {}) {
    const key = JSON.stringify(options);
    let format = numbers.get(key);
    if (!format) {
      format = new Intl.NumberFormat(intlLocale, options);
      numbers.set(key, format);
    }
    return format.format(value);
  }
  function date2(value, options = {}) {
    const key = JSON.stringify(options);
    let format = dates.get(key);
    if (!format) {
      format = new Intl.DateTimeFormat(intlLocale, { ...options, timeZone: "UTC", calendar: "gregory" });
      dates.set(key, format);
    }
    return format.format(value);
  }
  const isBuiltin = (key) => !Object.hasOwn(overrides, key);
  function t(key, params = {}, onSlot) {
    const label = Object.hasOwn(overrides, key) ? overrides[key] : labels[key];
    let offsetDelta = 0;
    return label.replace(slotPattern, (slot, name, offset) => {
      if (!Object.hasOwn(params, name)) return slot;
      const value = params[name];
      const rendered = typeof value === "number" ? number(value) : value;
      const start = offset + offsetDelta;
      offsetDelta += rendered.length - slot.length;
      onSlot?.({ start, end: start + rendered.length }, name);
      return rendered;
    });
  }
  function generated(key, params, untrustedSlots = []) {
    const ranges = [];
    const builtinTemplate = isBuiltin(key);
    const builtin = builtinTemplate && untrustedSlots.length === 0;
    let start = 0;
    const text = t(key, params, builtin ? void 0 : (range, name) => {
      if (untrustedSlots.includes(name)) {
        if (builtinTemplate && start < range.start) ranges.push({ start, end: range.start });
        start = range.end;
      } else if (!builtinTemplate) {
        ranges.push(range);
      }
    });
    if (builtinTemplate && start < text.length) ranges.push({ start, end: text.length });
    return { text, builtin, ranges };
  }
  const compact = (value) => number(value, { notation: "compact", maximumFractionDigits: 1 }).replace(/\u00a0/g, " ");
  const percent = (value) => {
    const tiny = value > 0 && value < 0.1;
    return (tiny ? "<" : "") + number((tiny ? 0.1 : value) / 100, { style: "percent", maximumFractionDigits: 1 });
  };
  return {
    locale,
    intlLocale,
    direction,
    language,
    t,
    generated,
    number,
    date: date2,
    compact,
    percent,
    isBuiltin,
    hasTranslation: (key) => language === "en" || language === "ru" || !isBuiltin(key),
    toolClass: (value) => t(TOOL_CLASS_KEYS[value]),
    engineeringTopic: (value) => t(ENGINEERING_TOPIC_KEYS[value])
  };
}
var payloadI18n = /* @__PURE__ */ new WeakMap();
function getPayloadI18n(payload) {
  const cached = payloadI18n.get(payload);
  if (cached) return cached;
  const locale = createI18n(payload.meta?.locale ?? "ru", payload.uiLabels);
  payloadI18n.set(payload, locale);
  return locale;
}

// src/builder/build-html.ts
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// src/shared/source-labels.ts
var SOURCE_LABELS = {
  codex: "Codex",
  claude: "Claude Code",
  opencode: "OpenCode",
  amp: "Amp",
  droid: "Droid",
  codebuff: "Codebuff",
  hermes: "Hermes",
  pi: "pi-agent",
  goose: "Goose",
  openclaw: "OpenClaw",
  kilo: "Kilo",
  copilot: "GitHub Copilot CLI",
  gemini: "Gemini CLI",
  antigravity: "Antigravity",
  kimi: "Kimi",
  qwen: "Qwen",
  grok: "Grok",
  zcode: "ZCode",
  cline: "Cline",
  dsh: "DeepSeek Harness"
};
function isRegisteredSourceLabel(id, label) {
  return typeof label === "string" && SOURCE_LABELS[id] === label;
}

// src/shared/template-resolve.ts
var PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
function resolveTemplateString(template, metrics, fieldPath, issues, onMetric, i18n) {
  let offsetDelta = 0;
  return template.replace(PLACEHOLDER_RE, (full, key, offset) => {
    if (!Object.prototype.hasOwnProperty.call(metrics, key)) {
      issues.push({
        field: fieldPath,
        message: "\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0448\u0430\u0431\u043B\u043E\u043D \u043C\u0435\u0442\u0440\u0438\u043A\u0438."
      });
      return full;
    }
    const val = metrics[key];
    if (val === void 0 || val === null) {
      issues.push({
        field: fieldPath,
        message: "\u0414\u043B\u044F \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u043E\u0439 \u043C\u0435\u0442\u0440\u0438\u043A\u0438 \u043D\u0435\u0442 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F."
      });
      offsetDelta -= full.length;
      return "";
    }
    const rendered = typeof val === "number" && i18n ? i18n.number(val, { maximumFractionDigits: 3 }) : String(val);
    const start = offset + offsetDelta;
    onMetric?.(key, start, start + rendered.length);
    offsetDelta += rendered.length - full.length;
    return rendered;
  });
}
var compactNumber = new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 });
var percentage = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
function formatCompactNumber(n, i18n) {
  return (i18n ? i18n.compact(n) : compactNumber.format(n)).replace(/\u00a0/g, " ");
}
function formatCompactionsCount(count2, i18n) {
  if (count2 >= 1e5) return formatCompactNumber(count2, i18n);
  return i18n ? i18n.number(count2) : count2.toLocaleString("ru-RU");
}
function formatPercentage(value, i18n) {
  const format = (n) => i18n ? i18n.number(n, { maximumFractionDigits: 1 }) : percentage.format(n);
  return value > 0 && value < 0.1 ? `<${format(0.1)}` : format(value);
}
function tokenVolumeDescription(totalTokens, i18n) {
  if (!Number.isFinite(totalTokens) || totalTokens <= 0) {
    return { text: "", builtin: true, ranges: [] };
  }
  const warAndPeace = totalTokens / 7e5;
  if (warAndPeace >= 0.8 && warAndPeace < 2) return i18n.generated("facts.metaphor.singleEpic");
  const kind = warAndPeace >= 2 ? "epics" : totalTokens >= 12e4 ? "books" : "pages";
  const divisor = kind === "epics" ? 7e5 : kind === "books" ? 12e4 : 500;
  const count2 = Math.max(1, Math.round(totalTokens / divisor));
  const plural = new Intl.PluralRules(i18n.intlLocale).select(count2);
  return i18n.generated(`facts.metaphor.${kind}.${plural}`, { count: count2 });
}
function localizedDurationMinutes(minutes, i18n) {
  if (minutes < 1) return i18n.generated("facts.duration.lessThanOneMinute", { value: 1 });
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return i18n.generated("facts.duration.minutes", { value: mins });
  if (mins === 0) return i18n.generated("facts.duration.hours", { value: hours });
  return i18n.generated("facts.duration.hoursMinutes", { hours, minutes: mins });
}

// src/shared/stats-schema.ts
var InvalidField = class extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
  field;
};
function requireField(condition, field, message) {
  if (!condition) throw new InvalidField(field, message);
}
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function object(shape) {
  return (value, field) => {
    requireField(isObject(value), field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043E\u0431\u044A\u0435\u043A\u0442");
    requireField(
      Object.keys(value).every((key) => Object.hasOwn(shape, key)),
      field,
      "\u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0435 \u043F\u043E\u043B\u044F"
    );
    for (const [key, rule] of Object.entries(shape)) {
      rule(Object.hasOwn(value, key) ? value[key] : void 0, `${field}.${key}`);
    }
    return value;
  };
}
function array(rule) {
  return (value, field) => {
    requireField(Array.isArray(value), field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043C\u0430\u0441\u0441\u0438\u0432");
    for (let i = 0; i < value.length; i++) rule(value[i], `${field}[${i}]`);
    return value;
  };
}
function nullable(rule) {
  return (value, field) => value === null ? null : rule(value, field);
}
function literal(...options) {
  return (value, field) => {
    requireField(options.some((option) => value === option), field, "\u043D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435");
    return value;
  };
}
function string(value, field) {
  requireField(typeof value === "string", field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u0441\u0442\u0440\u043E\u043A\u0430");
  return value;
}
function nonEmptyString(value, field) {
  const parsed = string(value, field);
  requireField(parsed.trim() !== "", field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043D\u0435\u043F\u0443\u0441\u0442\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430");
  return parsed;
}
function boolean(value, field) {
  requireField(typeof value === "boolean", field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043B\u043E\u0433\u0438\u0447\u0435\u0441\u043A\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435");
  return value;
}
function count(value, field) {
  requireField(
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0,
    field,
    "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043D\u0435\u043E\u0442\u0440\u0438\u0446\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u0446\u0435\u043B\u043E\u0435 \u0447\u0438\u0441\u043B\u043E \u043D\u0435 \u0431\u043E\u043B\u044C\u0448\u0435 Number.MAX_SAFE_INTEGER"
  );
  return value;
}
function percentage2(value, field) {
  const parsed = count(value, field);
  requireField(parsed <= 100, field, "\u0434\u043E\u043B\u044F \u0432\u043D\u0435 \u0434\u0438\u0430\u043F\u0430\u0437\u043E\u043D\u0430 0\u2013100");
  return parsed;
}
function matching(pattern, message) {
  return (value, field) => {
    const parsed = string(value, field);
    requireField(pattern.test(parsed), field, message);
    return parsed;
  };
}
var generation = matching(/^[0-9a-f]{24}$/, "\u043D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 generationId");
var seedHash = matching(/^[0-9a-f]{16}$/, "\u043D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 seedHash");
var month = matching(/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043C\u0435\u0441\u044F\u0446 YYYY-MM");
var quarter = matching(/^(?!0000)\d{4}-Q[1-4]$/, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043A\u0432\u0430\u0440\u0442\u0430\u043B YYYY-Q1\u2026Q4");
var dayPattern = /^(?!0000)\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
var timestampPattern = /^\d{4}-\d{2}-\d{2}[Tt]([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
function isDate(value) {
  if (!dayPattern.test(value)) return false;
  const instant = Date.parse(value);
  return Number.isFinite(instant) && new Date(instant).toISOString().slice(0, 10) === value;
}
function date(value, field) {
  const parsed = string(value, field);
  requireField(isDate(parsed), field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0430\u044F \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u043D\u0430\u044F \u0434\u0430\u0442\u0430 YYYY-MM-DD");
  return parsed;
}
function isRfc3339(value) {
  return timestampPattern.test(value) && isDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}
function timestamp(value, field) {
  const parsed = string(value, field);
  requireField(isRfc3339(parsed), field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F RFC3339");
  return parsed;
}
function isIanaTimezone(value) {
  if (!value || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("ru", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
function timezone(value, field) {
  const parsed = string(value, field);
  requireField(isIanaTimezone(parsed), field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u0447\u0430\u0441\u043E\u0432\u043E\u0439 \u043F\u043E\u044F\u0441 IANA");
  return parsed;
}
var SOURCE_IDS = [
  "codex",
  "claude",
  "opencode",
  "amp",
  "droid",
  "codebuff",
  "hermes",
  "pi",
  "goose",
  "openclaw",
  "kilo",
  "copilot",
  "gemini",
  "antigravity",
  "kimi",
  "qwen",
  "grok",
  "zcode",
  "cline",
  "dsh"
];
var sourceId = literal(...SOURCE_IDS);
var source = object({
  id: sourceId,
  label: nonEmptyString,
  status: literal("ok", "empty", "absent", "partial", "failed"),
  skippedItems: count
});
var VALID_TOOL_CLASSES = [
  "\u043F\u043E\u0438\u0441\u043A",
  "\u0447\u0442\u0435\u043D\u0438\u0435",
  "\u043F\u0440\u0430\u0432\u043A\u0430",
  "\u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B",
  "\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435",
  "\u0441\u043A\u0438\u043B\u043B\u044B",
  "MCP",
  "\u0430\u0433\u0435\u043D\u0442\u044B",
  "\u043F\u0440\u043E\u0447\u0435\u0435"
];
var toolClass = literal(...VALID_TOOL_CLASSES);
var engineeringTopic = literal(
  "\u0430\u0440\u0445\u0438\u0442\u0435\u043A\u0442\u0443\u0440\u0430 \u0438 \u043A\u043E\u043D\u0442\u0440\u0430\u043A\u0442\u044B",
  "\u043E\u0442\u043B\u0430\u0434\u043A\u0430 \u0438 \u0431\u0430\u0433\u0438",
  "\u0442\u0435\u0441\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435",
  "\u0440\u0435\u0444\u0430\u043A\u0442\u043E\u0440\u0438\u043D\u0433 \u0438 \u0440\u0435\u0432\u044C\u044E",
  "\u0438\u043D\u0444\u0440\u0430\u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0430 \u0438 \u0434\u0435\u043F\u043B\u043E\u0439",
  "\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0438 \u0441\u043F\u0435\u043A\u0438",
  "\u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441 \u0438 \u0432\u0438\u0437\u0443\u0430\u043B",
  "\u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0438 \u043D\u0430\u0433\u0440\u0443\u0437\u043A\u0430"
);
var period = object({
  mode: literal("auto", "year", "last-365d", "all"),
  year: nullable(count),
  startDate: date,
  endDate: date,
  spanDays: count,
  shortHistory: boolean,
  empty: boolean
});
var tokenBreakdown = {
  inputTokens: count,
  outputTokens: count,
  cacheCreationTokens: count,
  cacheReadTokens: count,
  breakdownInconsistent: boolean
};
var tokenCategories = ["inputTokens", "outputTokens", "cacheCreationTokens", "cacheReadTokens"];
var dailyActivity = object({ date, tokens: count, ...tokenBreakdown });
var monthlyActivity = object({ month, activeDays: count, tokens: count, ...tokenBreakdown });
var compactModel = { model: nonEmptyString, tokens: count };
var model = object({ ...compactModel, ...tokenBreakdown });
var quarterlyModel = object(compactModel);
var quarterlyModels = object({
  quarter,
  totalTokens: count,
  topModel: nullable(string),
  models: array(quarterlyModel)
});
var agent = object({
  id: sourceId,
  label: nonEmptyString,
  tokens: count,
  reportedSessions: count,
  ...tokenBreakdown
});
var usage = object({
  totalTokens: count,
  ...tokenBreakdown,
  cacheHitRatePct: nullable(percentage2),
  reasoningOutputTokens: nullable(count),
  reportedSessions: count,
  activeDays: count,
  longestStreakDays: count,
  longestStreakStart: nullable(date),
  longestStreakEnd: nullable(date),
  modelAttributionStatus: literal("complete", "partial", "inconsistent"),
  unattributedModelTokens: count,
  days: array(dailyActivity),
  months: array(monthlyActivity),
  models: array(model),
  quarterlyModels: array(quarterlyModels),
  agents: array(agent)
});
var namedCount = object({ name: nonEmptyString, calls: count, sessions: count });
var skillCount = object({ name: nonEmptyString, mentions: count, sessions: count });
var toolClassCount = object({ toolClass, calls: count, sessions: count });
var peakDay = object({
  date,
  sessions: count,
  events: count,
  spanMinutes: count,
  timelineClasses: array(toolClass),
  topClass: toolClass
});
var countsArray = array(count);
function hourHistogram(value, field) {
  const parsed = countsArray(value, field);
  requireField(parsed.length === 24, field, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F 24 \u0441\u0447\u0451\u0442\u0447\u0438\u043A\u0430 \u0441\u0442\u0430\u0440\u0442\u043E\u0432");
  return parsed;
}
var codexBehavior = object({
  source: literal("codex"),
  status: literal("complete", "partial", "disabled", "unavailable"),
  observedFiles: count,
  observedSessions: count,
  totalToolCalls: nullable(count),
  toolCallsWithoutCallId: nullable(count),
  humanPromptsCount: nullable(count),
  compactionsCount: nullable(count),
  politenessCount: nullable(count),
  hourlyStarts24: nullable(hourHistogram),
  toolClassCounts: array(toolClassCount),
  firstMoveClass: nullable(toolClass),
  firstMoveCount: nullable(count),
  firstMoveSessionsTotal: nullable(count),
  signaturePairFrom: nullable(toolClass),
  signaturePairTo: nullable(toolClass),
  signatureSessions: nullable(count),
  topMcpServers: array(namedCount),
  topSkills: array(skillCount),
  engineeringTopics: array(object({ topic: engineeringTopic, sessions: count })),
  peakDay: nullable(peakDay)
});
var statsReport = object({
  schemaVersion: literal(3),
  generationId: generation,
  generatedAt: timestamp,
  timezone,
  period,
  sources: array(source),
  usage,
  codexBehavior: nullable(codexBehavior),
  diagnostics: object({
    readErrorsCount: count,
    malformedLinesCount: count,
    skippedFilesCount: count
  }),
  seedHash
});
var lintBlocklist = object({
  schemaVersion: literal(1),
  generationId: generation,
  projectTokens: array(nonEmptyString),
  allowedMcpNames: array(nonEmptyString),
  allowedSkillNames: array(nonEmptyString),
  allowedModelNames: array(nonEmptyString)
});
var scannerEnvelope = object({
  protocolVersion: literal(1),
  stats: parseStats,
  blocklist: lintBlocklist
});
function inclusiveDays(start, end) {
  return (Date.parse(end) - Date.parse(start)) / 864e5 + 1;
}
function roundedPercentage(numerator, denominator) {
  return denominator > 0n ? Number((200n * numerator + denominator) / (2n * denominator)) : null;
}
function percentOf(numerator, denominator) {
  return roundedPercentage(BigInt(numerator), BigInt(denominator));
}
function tokenSum(rows) {
  return rows.reduce((sum, row) => sum + BigInt(row.tokens), 0n);
}
function validatePeriod(stats, field) {
  const { period: p, usage: u } = stats;
  requireField(p.startDate <= p.endDate, field, "\u0434\u0430\u0442\u044B \u043F\u0435\u0440\u0438\u043E\u0434\u0430 \u0443\u043A\u0430\u0437\u0430\u043D\u044B \u0432 \u043E\u0431\u0440\u0430\u0442\u043D\u043E\u043C \u043F\u043E\u0440\u044F\u0434\u043A\u0435");
  if (p.mode === "year" || p.mode === "auto") {
    const year = String(p.year).padStart(4, "0");
    requireField(
      p.year !== null && p.year >= 1 && p.year <= 9999 && p.startDate === `${year}-01-01` && p.endDate === `${year}-12-31`,
      field,
      "\u0433\u0440\u0430\u043D\u0438\u0446\u044B \u0433\u043E\u0434\u043E\u0432\u043E\u0433\u043E \u043F\u0435\u0440\u0438\u043E\u0434\u0430 \u0434\u043E\u043B\u0436\u043D\u044B \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0442\u044C \u0441 \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u044B\u043C \u0433\u043E\u0434\u043E\u043C"
    );
  } else {
    requireField(p.year === null, `${field}.year`, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F null \u0432\u043D\u0435 \u0433\u043E\u0434\u043E\u0432\u044B\u0445 \u043F\u0435\u0440\u0438\u043E\u0434\u043E\u0432");
    if (p.mode === "last-365d") {
      requireField(inclusiveDays(p.startDate, p.endDate) === 365, field, "\u043F\u0435\u0440\u0438\u043E\u0434 \u0434\u043E\u043B\u0436\u0435\u043D \u0432\u043A\u043B\u044E\u0447\u0430\u0442\u044C 365 \u0434\u043D\u0435\u0439");
    }
  }
  const activeDays = u.days.filter(({ tokens }) => tokens > 0);
  const firstDate = activeDays[0]?.date;
  const lastDate = activeDays.at(-1)?.date;
  const spanDays = firstDate && lastDate ? inclusiveDays(firstDate, lastDate) : 0;
  const empty = u.totalTokens === 0 && u.activeDays === 0;
  const shortHistory = !empty && (u.activeDays < 5 || u.reportedSessions < 5 && spanDays < 30);
  requireField(empty === p.empty, `${field}.empty`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438 \u043F\u043E \u0442\u043E\u043A\u0435\u043D\u0430\u043C");
  requireField(
    p.mode !== "all" || !empty || u.days.length > 0 || p.startDate === p.endDate,
    field,
    "\u043F\u0443\u0441\u0442\u043E\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u043F\u043E\u043B\u043D\u043E\u0439 \u0438\u0441\u0442\u043E\u0440\u0438\u0438 \u0434\u043E\u043B\u0436\u0435\u043D \u043E\u0445\u0432\u0430\u0442\u044B\u0432\u0430\u0442\u044C \u043E\u0434\u0438\u043D \u0434\u0435\u043D\u044C"
  );
  requireField(spanDays === p.spanDays, `${field}.spanDays`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0445\u0432\u0430\u0442\u0443 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u043D\u0435\u0439");
  requireField(shortHistory === p.shortHistory, `${field}.shortHistory`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0445\u0432\u0430\u0442\u0443 \u0438\u0441\u0442\u043E\u0440\u0438\u0438");
}
function quarterOfDate(date2) {
  return `${date2.slice(0, 4)}-Q${Math.ceil(Number(date2.slice(5, 7)) / 3)}`;
}
function emptyBreakdownTotals() {
  return { inputTokens: 0n, outputTokens: 0n, cacheCreationTokens: 0n, cacheReadTokens: 0n, breakdownInconsistent: false };
}
function addBreakdown(totals, row) {
  for (const key of tokenCategories) totals[key] += BigInt(row[key]);
  totals.breakdownInconsistent ||= row.breakdownInconsistent;
  return totals;
}
function validateBreakdown(row, total, field) {
  const sum = tokenCategories.reduce((value, key) => value + BigInt(row[key]), 0n);
  requireField(
    sum <= BigInt(total) || row.breakdownInconsistent,
    `${field}.breakdownInconsistent`,
    "\u043F\u0440\u0438 \u043F\u0440\u0435\u0432\u044B\u0448\u0435\u043D\u0438\u0438 \u0438\u0442\u043E\u0433\u043E\u0432\u043E\u0433\u043E \u043E\u0431\u044A\u0451\u043C\u0430 \u0441\u0443\u043C\u043C\u043E\u0439 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u0439 \u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043F\u0440\u0438\u0437\u043D\u0430\u043A \u0440\u0430\u0441\u0445\u043E\u0436\u0434\u0435\u043D\u0438\u044F"
  );
}
function validateBreakdownAggregate(row, expected, childLabel, field) {
  for (const key of tokenCategories) {
    requireField(
      BigInt(row[key]) === expected[key],
      `${field}.${key}`,
      `\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0441\u0443\u043C\u043C\u0435 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u0438 \u043F\u043E ${childLabel}`
    );
  }
  requireField(
    !expected.breakdownInconsistent || row.breakdownInconsistent,
    `${field}.breakdownInconsistent`,
    `\u043F\u0440\u0438\u0437\u043D\u0430\u043A \u0440\u0430\u0441\u0445\u043E\u0436\u0434\u0435\u043D\u0438\u044F \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0442\u044C\u0441\u044F \u043F\u0440\u0438 \u0441\u0443\u043C\u043C\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0438 \u043F\u043E ${childLabel}`
  );
}
function validateCalendarAggregates(stats, field) {
  const { usage: usage2, period: period2 } = stats;
  const months = /* @__PURE__ */ new Map();
  const quarterTotals = /* @__PURE__ */ new Map();
  for (const day of usage2.days) {
    const { date: date2, tokens } = day;
    const month2 = date2.slice(0, 7);
    const monthTotal = months.get(month2) ?? { tokens: 0n, activeDays: 0, breakdown: emptyBreakdownTotals() };
    monthTotal.tokens += BigInt(tokens);
    if (tokens > 0) monthTotal.activeDays++;
    addBreakdown(monthTotal.breakdown, day);
    months.set(month2, monthTotal);
    const quarter2 = quarterOfDate(date2);
    quarterTotals.set(quarter2, (quarterTotals.get(quarter2) ?? 0n) + BigInt(tokens));
  }
  const periodBreakdown = emptyBreakdownTotals();
  for (const [index, entry] of usage2.months.entries()) {
    const prefix = `${field}.months[${index}]`;
    const expected = months.get(entry.month);
    requireField(expected !== void 0, `${prefix}.month`, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u0443\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u043C\u0435\u0441\u044F\u0446 \u0438\u0437 \u0434\u043D\u0435\u0432\u043D\u043E\u0439 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0438");
    requireField(BigInt(entry.tokens) === expected.tokens, `${prefix}.tokens`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0441\u0443\u043C\u043C\u0435 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u043E \u0434\u0430\u0442\u0430\u043C \u043C\u0435\u0441\u044F\u0446\u0430");
    requireField(entry.activeDays === expected.activeDays, `${prefix}.activeDays`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0447\u0438\u0441\u043B\u0443 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u0430\u0442 \u043C\u0435\u0441\u044F\u0446\u0430");
    validateBreakdownAggregate(entry, expected.breakdown, "\u0434\u043D\u044F\u043C \u043C\u0435\u0441\u044F\u0446\u0430", prefix);
    validateBreakdown(entry, entry.tokens, prefix);
    addBreakdown(periodBreakdown, entry);
    months.delete(entry.month);
  }
  requireField(months.size === 0, `${field}.months`, "\u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u044E\u0442 \u043C\u0435\u0441\u044F\u0446\u044B \u0438\u0437 \u0434\u043D\u0435\u0432\u043D\u043E\u0439 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0438");
  validateBreakdownAggregate(usage2, periodBreakdown, "\u043C\u0435\u0441\u044F\u0446\u0430\u043C", field);
  const quarters = /* @__PURE__ */ new Set();
  const firstQuarter = quarterOfDate(period2.startDate);
  const lastQuarter = quarterOfDate(period2.endDate);
  for (const [index, entry] of usage2.quarterlyModels.entries()) {
    const prefix = `${field}.quarterlyModels[${index}]`;
    requireField(!quarters.has(entry.quarter), `${prefix}.quarter`, "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u0443\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u044B\u0439 \u043A\u0432\u0430\u0440\u0442\u0430\u043B");
    quarters.add(entry.quarter);
    const expected = quarterTotals.get(entry.quarter);
    requireField(
      expected !== void 0 || entry.models.length > 0 && entry.quarter >= firstQuarter && entry.quarter <= lastQuarter,
      `${prefix}.quarter`,
      "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u043A\u0432\u0430\u0440\u0442\u0430\u043B \u0441 \u0434\u043D\u0435\u0432\u043D\u043E\u0439 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u043E\u0439 \u0438\u043B\u0438 \u0430\u0442\u0440\u0438\u0431\u0443\u0446\u0438\u0435\u0439 \u043C\u043E\u0434\u0435\u043B\u0435\u0439 \u0432\u043D\u0443\u0442\u0440\u0438 \u043F\u0435\u0440\u0438\u043E\u0434\u0430"
    );
    requireField(BigInt(entry.totalTokens) === (expected ?? 0n), `${prefix}.totalTokens`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0441\u0443\u043C\u043C\u0435 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u043E \u0434\u0430\u0442\u0430\u043C \u043A\u0432\u0430\u0440\u0442\u0430\u043B\u0430");
    quarterTotals.delete(entry.quarter);
  }
  requireField(
    [...quarterTotals.values()].every((tokens) => tokens === 0n),
    `${field}.quarterlyModels`,
    "\u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u044E\u0442 \u043A\u0432\u0430\u0440\u0442\u0430\u043B\u044B \u0438\u0437 \u0434\u043D\u0435\u0432\u043D\u043E\u0439 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0438"
  );
}
function validateUsage(stats, field) {
  const { usage: u, period: p } = stats;
  let previousDate;
  let activeDays = 0;
  for (const [index, day] of u.days.entries()) {
    if (day.tokens > 0) activeDays++;
    requireField(
      day.date >= p.startDate && day.date <= p.endDate && (previousDate === void 0 || previousDate < day.date),
      `${field}.days[${index}].date`,
      "\u0434\u0430\u0442\u0430 \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C \u0443\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u043E\u0439, \u0443\u043F\u043E\u0440\u044F\u0434\u043E\u0447\u0435\u043D\u043D\u043E\u0439 \u0438 \u043B\u0435\u0436\u0430\u0442\u044C \u0432 \u043F\u0435\u0440\u0438\u043E\u0434\u0435"
    );
    validateBreakdown(day, day.tokens, `${field}.days[${index}]`);
    previousDate = day.date;
  }
  requireField(u.activeDays === activeDays, `${field}.activeDays`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0447\u0438\u0441\u043B\u0443 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u0430\u0442");
  requireField(tokenSum(u.days) === BigInt(u.totalTokens), `${field}.totalTokens`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0441\u0443\u043C\u043C\u0435 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u043E \u0434\u0430\u0442\u0430\u043C");
  validateCalendarAggregates(stats, field);
  validateBreakdown(u, u.totalTokens, field);
  requireField(new Set(u.agents.map(({ id }) => id)).size === u.agents.length, `${field}.agents`, "\u043E\u0436\u0438\u0434\u0430\u044E\u0442\u0441\u044F \u0443\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u044B\u0435 \u0438\u0434\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0440\u044B \u0430\u0433\u0435\u043D\u0442\u043E\u0432");
  requireField(tokenSum(u.agents) === BigInt(u.totalTokens), `${field}.agents`, "\u0441\u0443\u043C\u043C\u0430 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u043E \u0430\u0433\u0435\u043D\u0442\u0430\u043C \u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u0449\u0435\u043C\u0443 \u043E\u0431\u044A\u0451\u043C\u0443");
  const agentSessions = u.agents.reduce((total, agent2) => total + BigInt(agent2.reportedSessions), 0n);
  requireField(agentSessions === BigInt(u.reportedSessions), `${field}.agents`, "\u0441\u0443\u043C\u043C\u0430 \u0441\u0435\u0441\u0441\u0438\u0439 \u043F\u043E \u0430\u0433\u0435\u043D\u0442\u0430\u043C \u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u0449\u0435\u043C\u0443 \u0447\u0438\u0441\u043B\u0443 \u0441\u0435\u0441\u0441\u0438\u0439");
  for (const [index, agent2] of u.agents.entries()) {
    validateBreakdown(agent2, agent2.tokens, `${field}.agents[${index}]`);
  }
  validateBreakdownAggregate(u, u.agents.reduce(addBreakdown, emptyBreakdownTotals()), "\u0430\u0433\u0435\u043D\u0442\u0430\u043C", field);
  const start = u.longestStreakStart;
  const end = u.longestStreakEnd;
  requireField(
    u.longestStreakDays === 0 ? start === null && end === null : start !== null && end !== null && start >= p.startDate && end <= p.endDate && inclusiveDays(start, end) === u.longestStreakDays && u.longestStreakDays <= u.activeDays,
    `${field}.longestStreakDays`,
    "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0433\u0440\u0430\u043D\u0438\u0446\u0430\u043C \u0441\u0435\u0440\u0438\u0438 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u043D\u0435\u0439"
  );
  const read = BigInt(u.cacheReadTokens);
  const cacheDenominator = BigInt(u.inputTokens) + BigInt(u.cacheCreationTokens) + read;
  const cacheHitRate = roundedPercentage(read, cacheDenominator);
  requireField(cacheHitRate === u.cacheHitRatePct, `${field}.cacheHitRatePct`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0432\u0445\u043E\u0434\u043D\u044B\u043C \u0442\u043E\u043A\u0435\u043D\u0430\u043C");
  for (const [index, model2] of u.models.entries()) {
    validateBreakdown(model2, model2.tokens, `${field}.models[${index}]`);
  }
  requireField(
    u.breakdownInconsistent || !u.models.some(({ breakdownInconsistent }) => breakdownInconsistent),
    `${field}.breakdownInconsistent`,
    "\u043F\u0440\u0438\u0437\u043D\u0430\u043A \u0440\u0430\u0441\u0445\u043E\u0436\u0434\u0435\u043D\u0438\u044F \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0442\u044C\u0441\u044F \u043F\u0440\u0438 \u043D\u0430\u043B\u0438\u0447\u0438\u0438 \u0440\u0430\u0441\u0445\u043E\u0436\u0434\u0435\u043D\u0438\u0439 \u043F\u043E \u043C\u043E\u0434\u0435\u043B\u044F\u043C"
  );
  const missingModelTokens = BigInt(u.totalTokens) - tokenSum(u.models);
  const modelStatus = missingModelTokens > 0n ? "partial" : missingModelTokens < 0n ? "inconsistent" : "complete";
  requireField(modelStatus === u.modelAttributionStatus, `${field}.modelAttributionStatus`, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0441\u0443\u043C\u043C\u0435 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u043E \u043C\u043E\u0434\u0435\u043B\u044F\u043C");
  requireField(
    BigInt(u.unattributedModelTokens) === (missingModelTokens > 0n ? missingModelTokens : 0n),
    `${field}.unattributedModelTokens`,
    "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0431\u044A\u0451\u043C\u0443 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0431\u0435\u0437 \u043C\u043E\u0434\u0435\u043B\u0438"
  );
}
function validateBehavior(stats, field) {
  const behavior = stats.codexBehavior;
  const codexRequested = stats.sources.some(({ id }) => id === "codex");
  requireField(codexRequested === (behavior !== null), field, "\u043D\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u0432\u044B\u0431\u043E\u0440\u0443 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u0430 Codex");
  if (behavior === null) return;
  const counts = [
    "totalToolCalls",
    "toolCallsWithoutCallId",
    "humanPromptsCount",
    "compactionsCount",
    "politenessCount",
    "firstMoveCount",
    "firstMoveSessionsTotal",
    "signatureSessions"
  ];
  const measured = behavior.status === "complete" || behavior.status === "partial";
  for (const key of counts) {
    requireField(
      measured === (behavior[key] !== null),
      `${field}.${key}`,
      measured ? "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u0438\u0437\u043C\u0435\u0440\u0435\u043D\u043D\u044B\u0439 \u0441\u0447\u0451\u0442\u0447\u0438\u043A" : "\u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F null \u043F\u0440\u0438 \u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0438 \u0438\u0437\u043C\u0435\u0440\u0435\u043D\u0438\u044F"
    );
  }
  requireField(
    behavior.signaturePairFrom === null === (behavior.signaturePairTo === null),
    field,
    "\u043E\u0431\u0435 \u0447\u0430\u0441\u0442\u0438 \u043F\u0430\u0440\u044B \u0434\u043E\u043B\u0436\u043D\u044B \u043F\u0440\u0438\u0441\u0443\u0442\u0441\u0442\u0432\u043E\u0432\u0430\u0442\u044C \u0432\u043C\u0435\u0441\u0442\u0435"
  );
  if (measured) {
    requireField(
      behavior.observedSessions === 0 || behavior.hourlyStarts24 !== null,
      `${field}.hourlyStarts24`,
      "\u0434\u043B\u044F \u043D\u0430\u0431\u043B\u044E\u0434\u0430\u0432\u0448\u0438\u0445\u0441\u044F \u0441\u0435\u0441\u0441\u0438\u0439 \u043E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F \u0433\u0438\u0441\u0442\u043E\u0433\u0440\u0430\u043C\u043C\u0430 \u0441\u0442\u0430\u0440\u0442\u043E\u0432"
    );
    if (behavior.peakDay) {
      requireField(
        behavior.peakDay.date >= stats.period.startDate && behavior.peakDay.date <= stats.period.endDate,
        `${field}.peakDay.date`,
        "\u0434\u0430\u0442\u0430 \u043F\u0438\u043A\u0430 \u0434\u043E\u043B\u0436\u043D\u0430 \u043B\u0435\u0436\u0430\u0442\u044C \u0432 \u043F\u0435\u0440\u0438\u043E\u0434\u0435"
      );
    }
    return;
  }
  requireField(
    behavior.observedFiles === 0 && behavior.observedSessions === 0 && behavior.hourlyStarts24 === null && behavior.toolClassCounts.length === 0 && behavior.firstMoveClass === null && behavior.signaturePairFrom === null && behavior.topMcpServers.length === 0 && behavior.topSkills.length === 0 && behavior.engineeringTopics.length === 0 && behavior.peakDay === null,
    field,
    "\u043F\u0440\u0438 \u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0438 \u0438\u0437\u043C\u0435\u0440\u0435\u043D\u0438\u044F \u043F\u043E\u0432\u0435\u0434\u0435\u043D\u0447\u0435\u0441\u043A\u0438\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C\u0438"
  );
}
function legacyV2ParseHint(stats, outputDir) {
  const args = ["node", "prebuilt/cli.mjs", "parse"];
  const missing = [];
  const sources = Array.isArray(stats.sources) ? stats.sources : [];
  const sourceIds = sources.flatMap((entry) => {
    const id = SOURCE_IDS.find((known) => isObject(entry) && entry.id === known);
    return id === void 0 ? [] : [id];
  });
  if (sourceIds.length > 0) args.push("--source", [...new Set(sourceIds)].join(","));
  if (sourceIds.length === 0 || sourceIds.length !== sources.length) missing.push("--source");
  const period2 = isObject(stats.period) ? stats.period : {};
  if (period2.mode === "all" || period2.mode === "auto" || period2.mode === "last-365d") {
    args.push("--period", period2.mode);
  } else if (period2.mode === "year" && typeof period2.year === "number" && Number.isInteger(period2.year) && period2.year >= 1 && period2.year <= 9999) {
    args.push("--period", String(period2.year).padStart(4, "0"));
  } else {
    missing.push("--period");
  }
  if (typeof stats.timezone === "string" && /^[A-Za-z0-9_+/-]+$/.test(stats.timezone) && isIanaTimezone(stats.timezone)) {
    args.push("--timezone", stats.timezone);
  } else {
    missing.push("--timezone");
  }
  const quotedOutputDir = process.platform === "win32" ? `'${outputDir.replace(/['‘’]/g, "$&$&")}'` : `'${outputDir.replace(/'/g, "'\\''")}'`;
  args.push("--output-dir", quotedOutputDir);
  const missingHint = missing.length ? `\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B ${missing.join(", ")}, \u043A\u043E\u0442\u043E\u0440\u044B\u0435 \u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C. ` : "";
  return `\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u0438\u043C\u043F\u043E\u0440\u0442 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439
${args.join(" ")}
${missingHint}v2 \u043D\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u043B \u0444\u043B\u0430\u0433\u0438 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u043E\u0432 Codex. \u041F\u0440\u0438 \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u0438 \u0434\u043E\u0431\u0430\u0432\u044C\u0442\u0435 \u043F\u0440\u0435\u0436\u043D\u0438\u0435 --sessions-dir \u0438\u043B\u0438 --codex-home \u0438 --extra-sessions-dir. \u0410\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0439 recap.json \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442\u0441\u044F.`;
}
function parseStats(value, field, outputDir) {
  if (isObject(value) && (value.schemaVersion === 1 || value.schemaVersion === 2)) {
    const hint = value.schemaVersion === 2 && outputDir !== void 0 ? legacyV2ParseHint(value, outputDir) : "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 node prebuilt/cli.mjs parse \u0441 \u043D\u0443\u0436\u043D\u044B\u043C\u0438 --source, --period \u0438 --output-dir, \u043F\u0440\u0438 \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u0438 \u0443\u043A\u0430\u0436\u0438\u0442\u0435 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0438 Codex. \u0410\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0439 recap.json \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442\u0441\u044F.";
    throw new InvalidField(
      field,
      `\u041E\u0431\u043D\u0430\u0440\u0443\u0436\u0435\u043D \u0443\u0441\u0442\u0430\u0440\u0435\u0432\u0448\u0438\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 stats.json (schemaVersion ${value.schemaVersion}). ${hint}`
    );
  }
  const stats = statsReport(value, field);
  const sourceIds = new Set(stats.sources.map(({ id }) => id));
  requireField(
    sourceIds.size > 0 && sourceIds.size === stats.sources.length,
    `${field}.sources`,
    "\u043E\u0436\u0438\u0434\u0430\u044E\u0442\u0441\u044F \u0443\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u044B\u0435 \u0438\u0434\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0440\u044B \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u0432"
  );
  requireField(
    stats.usage.agents.every(({ id }) => sourceIds.has(id)),
    `${field}.usage.agents`,
    "\u0430\u0433\u0435\u043D\u0442 \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u043E\u0432\u0430\u0442\u044C \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u043C\u0443 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u0443"
  );
  validateUsage(stats, `${field}.usage`);
  validatePeriod(stats, `${field}.period`);
  validateBehavior(stats, `${field}.codexBehavior`);
  return stats;
}
function validateGeneration(stats, blocklist, field) {
  requireField(
    stats.generationId === blocklist.generationId,
    field,
    "generationId \u0432 stats.json \u0438 .lint-blocklist.json \u0440\u0430\u0437\u043B\u0438\u0447\u0430\u044E\u0442\u0441\u044F. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 parse."
  );
}
function validate(check) {
  try {
    check();
    return [];
  } catch (error) {
    if (!(error instanceof InvalidField)) throw error;
    return [{ field: error.field, message: error.message }];
  }
}
function validateStatsReport(value, outputDir) {
  return validate(() => parseStats(value, "stats", outputDir));
}
function validateStatsAndBlocklist(stats, blocklist) {
  return validate(() => {
    const parsedStats = parseStats(stats, "stats");
    const parsedBlocklist = lintBlocklist(blocklist, "blocklist");
    validateGeneration(parsedStats, parsedBlocklist, "blocklist.generationId");
  });
}
function validateScannerEnvelope(value) {
  return validate(() => {
    const envelope = scannerEnvelope(value, "envelope");
    validateGeneration(envelope.stats, envelope.blocklist, "envelope.blocklist.generationId");
  });
}
function displayMonth(key, includeYear, month2, i18n) {
  const label = i18n.date(/* @__PURE__ */ new Date(`${key}-01T00:00:00Z`), {
    month: month2,
    year: includeYear ? "numeric" : void 0,
    timeZone: "UTC",
    calendar: "gregory"
  });
  return i18n.language === "ru" ? label.replace(/\s+г\.$/u, "") : label;
}
function displayPeriodDetails(p, i18n = createI18n("ru")) {
  const yearLabel = (year) => i18n.number(year, { useGrouping: false });
  if (p.mode === "last-365d" && p.year === null) return i18n.generated("facts.period.rolling", { days: 365 });
  const startYear = p.startDate.slice(0, 4);
  const endYear = p.endDate.slice(0, 4);
  const start = yearLabel(p.year ?? Number(startYear));
  if (p.year === null && startYear !== endYear) {
    return i18n.generated("facts.period.range", { start, end: yearLabel(Number(endYear)) });
  }
  return { text: start, builtin: true, ranges: [{ start: 0, end: start.length }] };
}
function windowTotals(months) {
  return months.reduce(
    (total, month2) => ({ days: total.days + month2.activeDays, tokens: total.tokens + month2.tokens }),
    { days: 0, tokens: 0 }
  );
}
function monthRange(months) {
  const first = months[0].label;
  return months.length === 1 ? first : `${first}\u2013${months.at(-1).label}`;
}
function deriveIntensity(months, multiYear, showPeriodShares, i18n) {
  const activeMonths = months.filter(({ activeDays, tokens }) => activeDays > 0 && tokens > 0);
  if (activeMonths.length < 2) return null;
  const middle = Math.floor(activeMonths.length / 2);
  const earlyMonths = activeMonths.slice(0, middle);
  const recentMonths = activeMonths.slice(middle);
  const early = windowTotals(earlyMonths);
  const recent = windowTotals(recentMonths);
  const earlyAverage = early.tokens / early.days;
  const recentAverage = recent.tokens / recent.days;
  const multiplier = recentAverage / earlyAverage;
  const peak = activeMonths.reduce((best, month2) => month2.tokens >= best.tokens ? month2 : best);
  return {
    earlyPeriodLabel: monthRange(earlyMonths),
    recentPeriodLabel: monthRange(recentMonths),
    earlyAvgTokensPerActiveDay: Math.round(earlyAverage),
    recentAvgTokensPerActiveDay: Math.round(recentAverage),
    growthMultiplier: Math.round(multiplier * 10) / 10,
    growthPct: Math.round((multiplier - 1) * 100),
    secondHalfSharePct: showPeriodShares ? percentOf(recent.tokens, early.tokens + recent.tokens) : null,
    peakMonth: peak.month,
    peakMonthLabel: displayMonth(peak.month, multiYear, "long", i18n),
    peakMonthTokens: peak.tokens
  };
}
function derivePeakWindow(histogram, i18n) {
  if (!histogram) return null;
  const total = histogram.reduce((sum, count2) => sum + count2, 0);
  if (total === 0) return null;
  let bestHour = 0;
  let bestSum = -1;
  for (let hour = 0; hour < histogram.length; hour++) {
    const sum = histogram[hour] + histogram[(hour + 1) % 24];
    if (sum > bestSum) {
      bestHour = hour;
      bestSum = sum;
    }
  }
  if (bestSum / total < 0.15 && total >= 8) {
    return i18n.generated("facts.peakWindow.noSchedule");
  }
  const hourLabel = (hour) => i18n.date(new Date(hour % 24 * 36e5), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC"
  });
  return i18n.generated("facts.peakWindow.range", { start: hourLabel(bestHour), end: hourLabel(bestHour + 2) });
}
function localizedList(i18n, keys) {
  if (keys.length === 0) return null;
  const label = i18n.generated("facts.list.separator");
  const ranges = [];
  let text = "";
  for (const [index, key] of keys.entries()) {
    const item = i18n.generated(key);
    if (index > 0) {
      for (const range of label.ranges) ranges.push({ start: text.length + range.start, end: text.length + range.end });
      text += label.text;
    }
    for (const range of item.ranges) ranges.push({ start: text.length + range.start, end: text.length + range.end });
    text += item.text;
  }
  return { text, ranges, builtin: label.builtin && keys.every((key) => i18n.isBuiltin(key)) };
}
function deriveMetrics(stats, i18n = createI18n("ru")) {
  const { usage: usage2, period: period2, codexBehavior: codexBehavior2 } = stats;
  const { totalTokens, models, modelAttributionStatus } = usage2;
  const multiYear = period2.startDate.slice(0, 4) !== period2.endDate.slice(0, 4);
  const showPeriodShares = !usage2.breakdownInconsistent;
  const eligibleModelShares = modelAttributionStatus !== "inconsistent";
  const modelsBreakdown = models.map((entry) => ({
    ...entry,
    sharePct: showPeriodShares && eligibleModelShares ? percentOf(entry.tokens, totalTokens) : null
  }));
  const agentsBreakdown = usage2.agents.map((entry) => ({
    ...entry,
    sharePct: showPeriodShares && eligibleModelShares ? percentOf(entry.tokens, totalTokens) : null
  }));
  const quarterlyEntries = [...usage2.quarterlyModels].sort((a, b) => a.quarter.localeCompare(b.quarter));
  const quarterLabels = quarterlyEntries.map((entry) => {
    const quarter2 = i18n.number(Number(entry.quarter.at(-1)), { useGrouping: false });
    const year = i18n.number(Number(entry.quarter.slice(0, 4)), { useGrouping: false });
    return multiYear ? i18n.generated("facts.quarter.withYear", { quarter: quarter2, year }) : i18n.generated("facts.quarter.name", { quarter: quarter2 });
  });
  const quarterlyModels2 = quarterlyEntries.map((entry, index) => {
    const topModel2 = entry.topModel || null;
    const quarterShares = eligibleModelShares && tokenSum(entry.models) <= BigInt(entry.totalTokens);
    const models2 = entry.models.map((model2) => ({
      ...model2,
      sharePct: quarterShares ? percentOf(model2.tokens, entry.totalTokens) : null
    }));
    return {
      ...entry,
      label: quarterLabels[index].text,
      topModel: topModel2,
      topModelSharePct: models2.find(({ model: model2 }) => model2 === topModel2)?.sharePct ?? null,
      models: models2
    };
  });
  const monthlyActivity2 = [...usage2.months].sort((a, b) => a.month.localeCompare(b.month)).map((m) => ({ ...m, label: displayMonth(m.month, multiYear, "short", i18n) }));
  const intensityProgress = deriveIntensity(monthlyActivity2, multiYear, showPeriodShares, i18n);
  const behaviorMeasured = codexBehavior2?.status === "complete" || codexBehavior2?.status === "partial";
  const behaviorLabel = behaviorMeasured ? i18n.t("facts.behavior.codex") : null;
  const totalToolCalls = behaviorMeasured ? codexBehavior2.totalToolCalls : null;
  const humanPromptsCount = behaviorMeasured ? codexBehavior2.humanPromptsCount : null;
  const compactionsCount = behaviorMeasured ? codexBehavior2.compactionsCount : null;
  const toolClasses = behaviorMeasured ? codexBehavior2.toolClassCounts : [];
  const topToolClass = toolClasses[0];
  const leadingClasses = toolClasses.slice(0, 3).map(({ toolClass: toolClass2 }) => toolClass2);
  const peakWindow = derivePeakWindow(codexBehavior2?.hourlyStarts24 ?? null, i18n);
  const delegationRatio = totalToolCalls !== null && humanPromptsCount !== null && humanPromptsCount > 0 ? Math.round(totalToolCalls / humanPromptsCount * 10) / 10 : null;
  const periodProjection = displayPeriodDetails(period2, i18n);
  const periodLabel = periodProjection.text;
  const reportedSessionsLabel = i18n.t("facts.sessions.reported");
  const contributor = usage2.agents[0];
  const soleContributor = usage2.agents.length === 1 ? contributor : void 0;
  const usageKey = soleContributor ? "facts.usage.source" : contributor ? "facts.usage.multiple" : "facts.usage.agents";
  const usageProjection = i18n.generated(
    usageKey,
    soleContributor ? { source: soleContributor.label } : void 0,
    soleContributor && !isRegisteredSourceLabel(soleContributor.id, soleContributor.label) ? ["source"] : []
  );
  const usageLabel = usageProjection.text;
  const rawPeak = codexBehavior2?.peakDay;
  const peakSpan = rawPeak ? localizedDurationMinutes(rawPeak.spanMinutes, i18n) : null;
  const peakDay2 = rawPeak && peakSpan ? {
    ...rawPeak,
    label: i18n.date(new Date(rawPeak.date), {
      day: "numeric",
      month: "long",
      year: multiYear ? "numeric" : void 0,
      timeZone: "UTC",
      calendar: "gregory"
    }),
    spanFormatted: peakSpan.text
  } : null;
  const firstMoveCount = codexBehavior2?.firstMoveCount ?? null;
  const firstMoveSessionsTotal = codexBehavior2?.firstMoveSessionsTotal ?? null;
  const signatureFrom = codexBehavior2?.signaturePairFrom;
  const signatureTo = codexBehavior2?.signaturePairTo;
  const signatureKeys = signatureFrom && signatureTo ? { from: TOOL_CLASS_KEYS[signatureFrom], to: TOOL_CLASS_KEYS[signatureTo] } : null;
  const signature = signatureKeys && i18n.generated(
    "facts.signature.pair",
    { from: i18n.t(signatureKeys.from), to: i18n.t(signatureKeys.to) },
    Object.entries(signatureKeys).filter(([, key]) => !i18n.isBuiltin(key)).map(([slot]) => slot)
  );
  const topMcp = codexBehavior2?.topMcpServers[0];
  const topSkill = codexBehavior2?.topSkills[0];
  const topModel = modelsBreakdown[0];
  const topTopic = codexBehavior2?.engineeringTopics[0];
  const topTopics = (codexBehavior2?.engineeringTopics ?? []).filter(({ sessions }) => sessions >= 2).sort((a, b) => b.sessions - a.sessions).slice(0, 3).map(({ topic }) => ENGINEERING_TOPIC_KEYS[topic]);
  const primaryTopics = localizedList(i18n, topTopics);
  const primaryClasses = localizedList(i18n, leadingClasses.map((key) => TOOL_CLASS_KEYS[key]));
  const firstMoveClass = codexBehavior2?.firstMoveClass;
  const metaphor = tokenVolumeDescription(totalTokens, i18n);
  const compact = (n) => formatCompactNumber(n, i18n);
  const metrics = {
    periodLabel,
    yearLabel: periodLabel,
    usageLabel,
    behaviorLabel,
    reportedSessionsLabel,
    activeDays: usage2.activeDays,
    reportedSessions: usage2.reportedSessions,
    totalTokens,
    totalTokensFormatted: compact(totalTokens),
    inputTokensFormatted: compact(usage2.inputTokens),
    outputTokensFormatted: compact(usage2.outputTokens),
    cacheCreationTokensFormatted: compact(usage2.cacheCreationTokens),
    cacheReadTokensFormatted: compact(usage2.cacheReadTokens),
    reasoningOutputTokensFormatted: usage2.reasoningOutputTokens === null ? null : compact(usage2.reasoningOutputTokens),
    reasoningShareOfOutputPct: usage2.reasoningOutputTokens !== null && usage2.outputTokens > 0 && usage2.reasoningOutputTokens <= usage2.outputTokens ? usage2.reasoningOutputTokens / usage2.outputTokens * 100 : null,
    totalCacheReadSharePct: showPeriodShares && totalTokens > 0 ? usage2.cacheReadTokens / totalTokens * 100 : null,
    freshTokensFormatted: compact(usage2.inputTokens + usage2.outputTokens),
    tokenMetaphor: metaphor.text,
    cacheHitRatePct: usage2.cacheHitRatePct,
    longestStreakDays: usage2.longestStreakDays,
    totalToolCalls,
    totalToolCallsFormatted: totalToolCalls === null ? null : compact(totalToolCalls),
    humanPromptsCount,
    delegationRatio,
    politenessCount: codexBehavior2?.politenessCount ?? null,
    compactionsCount,
    compactionsCountFormatted: compactionsCount === null ? null : formatCompactionsCount(compactionsCount, i18n),
    topToolClass: topToolClass ? i18n.toolClass(topToolClass.toolClass) : null,
    topToolClassSharePct: topToolClass && totalToolCalls ? percentOf(topToolClass.calls, totalToolCalls) : null,
    topToolClassesSummary: primaryClasses?.text ?? null,
    peakWindowLabel: peakWindow?.text ?? null,
    firstMoveClass: firstMoveClass ? i18n.toolClass(firstMoveClass) : null,
    firstMoveCount,
    firstMoveSessionsTotal,
    firstMoveSharePct: firstMoveCount !== null && firstMoveSessionsTotal !== null ? percentOf(firstMoveCount, firstMoveSessionsTotal) : null,
    signaturePairLabel: signature?.text ?? null,
    signatureSessions: codexBehavior2?.signatureSessions ?? null,
    totalMcpCalls: behaviorMeasured ? toolClasses.find(({ toolClass: toolClass2 }) => toolClass2 === "MCP")?.calls ?? 0 : null,
    topMcpServer: topMcp?.name ?? null,
    topMcpServerCalls: topMcp?.calls ?? null,
    topSkill: topSkill?.name ?? null,
    topSkillMentions: topSkill?.mentions ?? null,
    topModel: topModel?.model ?? null,
    topModelTokens: topModel?.tokens ?? null,
    topModelSharePct: topModel?.sharePct ?? null,
    distinctModelsCount: models.length,
    intensityGrowthMultiplier: intensityProgress?.growthMultiplier ?? null,
    intensityGrowthPct: intensityProgress?.growthPct ?? null,
    secondHalfSharePct: intensityProgress?.secondHalfSharePct ?? null,
    peakMonthLabel: intensityProgress?.peakMonthLabel ?? null,
    peakMonthTokensFormatted: intensityProgress ? compact(intensityProgress.peakMonthTokens) : null,
    peakDayLabel: peakDay2?.label ?? null,
    peakDaySessions: peakDay2?.sessions ?? null,
    peakDayEvents: peakDay2?.events ?? null,
    peakDaySpanFormatted: peakDay2?.spanFormatted ?? null,
    peakDayTopClass: peakDay2 ? i18n.toolClass(peakDay2.topClass) : null,
    topEngineeringTopic: topTopic ? i18n.engineeringTopic(topTopic.topic) : null,
    topEngineeringTopicSessions: topTopic?.sessions ?? null,
    topEngineeringTopicsSummary: primaryTopics?.text ?? null
  };
  const trustedMetricKeys = new Set(
    Object.entries(metrics).filter(([, value]) => typeof value === "number").map(([key]) => key)
  );
  const trust = (metricKey, ...labels) => {
    if (labels.every((label) => i18n.isBuiltin(label))) trustedMetricKeys.add(metricKey);
  };
  for (const key of [
    "totalTokensFormatted",
    "inputTokensFormatted",
    "outputTokensFormatted",
    "cacheCreationTokensFormatted",
    "cacheReadTokensFormatted",
    "reasoningOutputTokensFormatted",
    "freshTokensFormatted",
    "totalToolCallsFormatted",
    "compactionsCountFormatted",
    "peakMonthLabel",
    "peakMonthTokensFormatted",
    "peakDayLabel"
  ]) trust(key);
  trust("behaviorLabel", "facts.behavior.codex");
  trust("reportedSessionsLabel", "facts.sessions.reported");
  if (topToolClass) trust("topToolClass", TOOL_CLASS_KEYS[topToolClass.toolClass]);
  if (firstMoveClass) trust("firstMoveClass", TOOL_CLASS_KEYS[firstMoveClass]);
  if (peakDay2) trust("peakDayTopClass", TOOL_CLASS_KEYS[peakDay2.topClass]);
  if (topTopic) trust("topEngineeringTopic", ENGINEERING_TOPIC_KEYS[topTopic.topic]);
  const metricRanges = {};
  for (const [key, localized] of [
    ["periodLabel", periodProjection],
    ["yearLabel", periodProjection],
    ["tokenMetaphor", metaphor],
    ["peakDaySpanFormatted", peakSpan],
    ["peakWindowLabel", peakWindow],
    ["topToolClassesSummary", primaryClasses],
    ["topEngineeringTopicsSummary", primaryTopics],
    ["usageLabel", usageProjection],
    ["signaturePairLabel", signature]
  ]) {
    if (localized?.builtin) trust(key);
    else if (localized) metricRanges[key] = localized.ranges;
  }
  return {
    periodLabel,
    usageLabel,
    behaviorLabel,
    reportedSessionsLabel,
    metrics,
    trustedMetricKeys,
    metricRanges,
    monthlyActivity: monthlyActivity2,
    modelsBreakdown,
    agentsBreakdown,
    quarterlyModels: quarterlyModels2,
    quarterLabels,
    intensityProgress,
    peakDay: peakDay2
  };
}

// src/shared/recap-schema.ts
var VALID_THEME_PRESETS = [
  "vibe-dark",
  "cyber-violet",
  "minimal-mono",
  "neon-wrapped"
];
var VALID_BACKGROUND_STYLES = [
  "grid",
  "particles",
  "waves",
  "image"
];
var VALID_AUDIO_MODES = [
  "procedural",
  "custom",
  "mute"
];
var VALID_SLIDE_TYPES = [
  "hook",
  "scale",
  "growth",
  "models",
  "rhythm",
  "arsenal",
  "spotlight",
  "persona",
  "summary"
];
var MAX_TOTAL_DURATION_SEC = 90;
var MAX_TEXT_LENGTH = {
  eyebrow: 48,
  headline: 84,
  subline: 140,
  callout: 140,
  title: 48,
  proof: 140,
  engineeringTheme: 90,
  closingLine: 110
};
var HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
function checkAllowedKeys(obj, allowed, prefix, issues) {
  const set = new Set(allowed);
  for (const k of Object.keys(obj)) {
    if (!set.has(k)) {
      issues.push({ field: prefix || "$", message: "\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E\u0435 \u043F\u043E\u043B\u0435" });
    }
  }
}
function validateRecapConfig(config, requireCompleteUiLabels = true) {
  const issues = [];
  if (!config || typeof config !== "object") {
    return [{ field: "$", message: "recap.json must be a JSON object" }];
  }
  const c = config;
  checkAllowedKeys(
    c,
    ["schemaVersion", "meta", "uiLabels", "theme", "audio", "slides", "callback", "persona"],
    "",
    issues
  );
  if (c.schemaVersion !== 1) {
    issues.push({ field: "schemaVersion", message: "must be 1" });
  }
  const meta = c.meta;
  if (!meta || typeof meta !== "object") {
    issues.push({ field: "meta", message: "must be an object" });
  } else {
    checkAllowedKeys(meta, ["yearLabel", "locale", "generatedBy", "autoStory"], "meta", issues);
    if (typeof meta.yearLabel !== "string" || !meta.yearLabel.trim()) {
      issues.push({ field: "meta.yearLabel", message: "must be a non-empty string" });
    }
    if (typeof meta.locale !== "string" || !normalizeLocale(meta.locale)) {
      issues.push({ field: "meta.locale", message: "must be a valid BCP 47 language tag" });
    } else {
      issues.push(...validateUiLabels(meta.locale, c.uiLabels, requireCompleteUiLabels));
    }
    if (meta.generatedBy !== "codex" && meta.generatedBy !== "agent" && meta.generatedBy !== "init-recap") {
      issues.push({
        field: "meta.generatedBy",
        message: 'must be "codex", "agent", or "init-recap"'
      });
    }
    if (meta.autoStory !== void 0) {
      if (!meta.autoStory || typeof meta.autoStory !== "object" || Array.isArray(meta.autoStory)) {
        issues.push({ field: "meta.autoStory", message: "must be an object" });
      } else {
        const story = meta.autoStory;
        checkAllowedKeys(story, ["id", "version", "locale"], "meta.autoStory", issues);
        if (typeof story.id !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(story.id)) {
          issues.push({ field: "meta.autoStory.id", message: "must be a rule ID" });
        }
        if (typeof story.version !== "number" || !Number.isSafeInteger(story.version) || story.version < 1) {
          issues.push({ field: "meta.autoStory.version", message: "must be a positive integer" });
        }
        if (typeof story.locale !== "string" || !normalizeLocale(story.locale)) {
          issues.push({ field: "meta.autoStory.locale", message: "must be a valid BCP 47 language tag" });
        }
      }
    }
  }
  const theme = c.theme;
  if (!theme || typeof theme !== "object") {
    issues.push({ field: "theme", message: "must be an object" });
  } else {
    checkAllowedKeys(
      theme,
      ["preset", "accent", "bgStart", "bgEnd", "backgroundStyle", "backgroundImagePath"],
      "theme",
      issues
    );
    if (!VALID_THEME_PRESETS.includes(theme.preset)) {
      issues.push({
        field: "theme.preset",
        message: `must be one of: ${VALID_THEME_PRESETS.join(", ")}`
      });
    }
    if (!VALID_BACKGROUND_STYLES.includes(theme.backgroundStyle)) {
      issues.push({
        field: "theme.backgroundStyle",
        message: `must be one of: ${VALID_BACKGROUND_STYLES.join(", ")}`
      });
    }
    for (const colorKey of ["accent", "bgStart", "bgEnd"]) {
      const val = theme[colorKey];
      if (val !== void 0 && (typeof val !== "string" || !HEX_COLOR_RE.test(val))) {
        issues.push({
          field: `theme.${colorKey}`,
          message: "must be a 6-digit hex color like #00E676"
        });
      }
    }
    if (theme.backgroundImagePath !== void 0 && (typeof theme.backgroundImagePath !== "string" || !theme.backgroundImagePath.trim())) {
      issues.push({
        field: "theme.backgroundImagePath",
        message: "must be a non-empty string when provided"
      });
    }
    if (theme.backgroundStyle === "image" && (typeof theme.backgroundImagePath !== "string" || !theme.backgroundImagePath.trim())) {
      issues.push({
        field: "theme.backgroundImagePath",
        message: 'required when theme.backgroundStyle is "image"'
      });
    }
  }
  const audio = c.audio;
  if (!audio || typeof audio !== "object") {
    issues.push({ field: "audio", message: "must be an object" });
  } else {
    checkAllowedKeys(
      audio,
      ["mode", "customAudioPath", "audioStartSec", "fadeInSec", "fadeOutSec", "beatSync"],
      "audio",
      issues
    );
    if (!VALID_AUDIO_MODES.includes(audio.mode)) {
      issues.push({
        field: "audio.mode",
        message: `must be one of: ${VALID_AUDIO_MODES.join(", ")}`
      });
    }
    if (audio.customAudioPath !== void 0 && (typeof audio.customAudioPath !== "string" || !audio.customAudioPath.trim())) {
      issues.push({
        field: "audio.customAudioPath",
        message: "must be a non-empty string when provided"
      });
    }
    if (audio.mode === "custom" && (typeof audio.customAudioPath !== "string" || !audio.customAudioPath.trim())) {
      issues.push({
        field: "audio.customAudioPath",
        message: 'required when audio.mode is "custom"'
      });
    }
    for (const numKey of ["audioStartSec", "fadeInSec", "fadeOutSec"]) {
      const val = audio[numKey];
      if (typeof val !== "number" || !Number.isFinite(val) || val < 0) {
        issues.push({
          field: `audio.${numKey}`,
          message: "must be a non-negative finite number"
        });
      }
    }
    if (typeof audio.beatSync !== "boolean") {
      issues.push({ field: "audio.beatSync", message: "must be a boolean" });
    }
  }
  const slides = c.slides;
  if (!Array.isArray(slides) || slides.length === 0) {
    issues.push({ field: "slides", message: "must be a non-empty array" });
  } else {
    let totalEnabledDuration = 0;
    let enabledCount = 0;
    const seenIds = /* @__PURE__ */ new Set();
    slides.forEach((rawSlide, idx) => {
      const prefix = `slides[${idx}]`;
      if (!rawSlide || typeof rawSlide !== "object") {
        issues.push({ field: prefix, message: "must be an object" });
        return;
      }
      const s = rawSlide;
      checkAllowedKeys(
        s,
        ["id", "type", "enabled", "durationSec", "posterTimeRatio", "eyebrow", "headline", "subline", "callout"],
        prefix,
        issues
      );
      if (typeof s.id !== "string" || !s.id.trim()) {
        issues.push({ field: `${prefix}.id`, message: "must be a non-empty string" });
      } else if (seenIds.has(s.id)) {
        issues.push({ field: `${prefix}.id`, message: "\u0418\u0434\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0440 \u0441\u043B\u0430\u0439\u0434\u0430 \u043F\u043E\u0432\u0442\u043E\u0440\u044F\u0435\u0442\u0441\u044F" });
      } else {
        seenIds.add(s.id);
      }
      if (!VALID_SLIDE_TYPES.includes(s.type)) {
        issues.push({
          field: `${prefix}.type`,
          message: `\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0442\u0438\u043F \u0441\u043B\u0430\u0439\u0434\u0430. \u0414\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B ${VALID_SLIDE_TYPES.join(", ")}.`
        });
      }
      if (typeof s.enabled !== "boolean") {
        issues.push({ field: `${prefix}.enabled`, message: "must be a boolean" });
      }
      if (typeof s.durationSec !== "number" || !Number.isFinite(s.durationSec) || s.durationSec < 2 || s.durationSec > 20) {
        issues.push({
          field: `${prefix}.durationSec`,
          message: "must be a number between 2 and 20"
        });
      } else if (s.enabled === true) {
        totalEnabledDuration += s.durationSec;
        enabledCount += 1;
      }
      if (typeof s.posterTimeRatio !== "number" || !Number.isFinite(s.posterTimeRatio) || s.posterTimeRatio < 0.45 || s.posterTimeRatio > 0.92) {
        issues.push({
          field: `${prefix}.posterTimeRatio`,
          message: "must be a number between 0.45 and 0.92 (fully revealed card)"
        });
      }
      for (const tk of ["eyebrow", "headline", "subline"]) {
        if (typeof s[tk] !== "string") {
          issues.push({ field: `${prefix}.${tk}`, message: "must be a string" });
        }
      }
      if (s.callout !== void 0 && typeof s.callout !== "string") {
        issues.push({ field: `${prefix}.callout`, message: "must be a string when present" });
      }
    });
    if (enabledCount === 0) {
      issues.push({ field: "slides", message: "at least one slide must be enabled" });
    }
    if (totalEnabledDuration > MAX_TOTAL_DURATION_SEC) {
      issues.push({
        field: "slides",
        message: `total enabled duration ${totalEnabledDuration.toFixed(1)}s exceeds ${MAX_TOTAL_DURATION_SEC}s Stories limit`
      });
    }
  }
  const callback = c.callback;
  if (!callback || typeof callback !== "object") {
    issues.push({ field: "callback", message: "must be an object" });
  } else {
    checkAllowedKeys(callback, ["openingHook", "closingLine"], "callback", issues);
    if (typeof callback.openingHook !== "string" || !callback.openingHook.trim()) {
      issues.push({ field: "callback.openingHook", message: "must be a non-empty string" });
    }
    if (typeof callback.closingLine !== "string" || !callback.closingLine.trim()) {
      issues.push({ field: "callback.closingLine", message: "must be a non-empty string" });
    }
  }
  const persona = c.persona;
  if (!persona || typeof persona !== "object") {
    issues.push({ field: "persona", message: "must be an object" });
  } else {
    checkAllowedKeys(persona, ["title", "proofTemplate", "engineeringTheme"], "persona", issues);
    if (typeof persona.title !== "string" || !persona.title.trim()) {
      issues.push({ field: "persona.title", message: "must be a non-empty string" });
    }
    if (typeof persona.proofTemplate !== "string" || !persona.proofTemplate.trim()) {
      issues.push({ field: "persona.proofTemplate", message: "must be a non-empty string" });
    }
    if (persona.engineeringTheme !== void 0 && typeof persona.engineeringTheme !== "string") {
      issues.push({
        field: "persona.engineeringTheme",
        message: "must be a string when provided"
      });
    }
  }
  return issues;
}

// src/shared/privacy-lint.ts
var PATH_PATTERNS = [
  {
    reason: "local POSIX filesystem path",
    regex: /(?:^|[^A-Za-z0-9_])\/(?:Users|home|Volumes|private|var|opt|etc|tmp)\/[^\s"'`)]+/i
  },
  {
    reason: "local Windows filesystem path",
    regex: /(?:^|[^A-Za-z0-9_])[A-Za-z]:\\[^\s"'`)]+/
  },
  { reason: "tilde home path", regex: /(?:^|[^A-Za-z0-9_])~\/[^\s"'`)]+/ },
  { reason: "raw MCP tool slug", regex: /\bmcp__[a-zA-Z0-9_-]+__[a-zA-Z0-9_-]+\b/ }
];
var SECRET_PATTERNS = [
  { reason: "URL with credentials", regex: /\bhttps?:\/\/[^/\s:@]+:[^/\s@]+@[^\s]+/i },
  { reason: "Bearer/Auth token", regex: /\bBearer\s+[A-Za-z0-9._-]{16,}\b/i },
  {
    reason: "API key prefix",
    regex: /\b(?:sk-|ghp_|gho_|glpat-|xox[baprs]-|AKIA)[A-Za-z0-9_-]{8,}\b/
  },
  { reason: "PEM private key", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  {
    reason: "secret assignment",
    regex: /\b(?:password|passwd|secret|api_key|apikey|access_token|private_key)\s*[:=]\s*["']?[^\s"']{6,}/i
  }
];
function detectSensitivePattern(value) {
  for (const rule of PATH_PATTERNS) {
    if (rule.regex.test(value)) return rule.reason;
  }
  for (const rule of SECRET_PATTERNS) {
    if (rule.regex.test(value)) return rule.reason;
  }
  return null;
}
var PRODUCT_BRAND_TOKENS = /* @__PURE__ */ new Set(["viberecap", "vibe-recap", "codex", "recap"]);
function isClosedSchemaField(fieldPath) {
  return fieldPath === "theme.preset" || fieldPath === "theme.backgroundStyle" || fieldPath === "audio.mode" || fieldPath === "meta.generatedBy" || fieldPath === "period.mode" || fieldPath === "stats.timezone" || /^slides\[\d+\]\.type$/.test(fieldPath);
}
function isStructuredCalendarValue(field, value) {
  if (/^(?:period\.(?:startDate|endDate)|stats\.(?:dailyActivity\[\d+\]\.date|(?:codexBehavior\.)?peakDay\.date))$/.test(field)) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value);
  }
  if (/^stats\.(?:monthlyActivity\[\d+\]\.month|intensityProgress\.peakMonth)$/.test(field)) {
    return /^\d{4}-\d{2}$/.test(value);
  }
  return /^stats\.quarterlyModels\[\d+\]\.quarter$/.test(field) && /^\d{4}-Q[1-4]$/.test(value);
}
function isGeneratedAlias(field, value, blocklist) {
  if (/^custom-model-[1-9]\d*$/.test(value) && blocklist.allowedModelNames.includes(value)) {
    return field === "stats.topModel" || /^scanner\.allowedModelNames\[\d+\]$/.test(field) || /^(?:scanner\.usage\.models|stats\.modelsBreakdown)\[\d+\]\.model$/.test(field) || /^(?:scanner\.usage|stats)\.quarterlyModels\[\d+\]\.(?:topModel|models\[\d+\]\.model)$/.test(field);
  }
  if (/^private-mcp-[1-9]\d*$/.test(value) && blocklist.allowedMcpNames.includes(value)) {
    return /^(?:(?:scanner|stats)\.codexBehavior\.topMcpServers\[\d+\]\.name|scanner\.allowedMcpNames\[\d+\])$/.test(field);
  }
  return /^private-skill-[1-9]\d*$/.test(value) && blocklist.allowedSkillNames.includes(value) && /^(?:(?:scanner|stats)\.codexBehavior\.topSkills\[\d+\]\.name|scanner\.allowedSkillNames\[\d+\])$/.test(field);
}
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function buildProjectTokenMatcher(token) {
  const cleaned = token.trim();
  if (cleaned.length < 3) return null;
  if (PRODUCT_BRAND_TOKENS.has(cleaned.toLowerCase())) return null;
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(cleaned)}(?![A-Za-z0-9])`, "gi");
}
function inspectString(fieldPath, value, projectMatchers, violations, closedValue, generatedAlias, generatedText) {
  if ((fieldPath === "theme.backgroundImageDataUrl" || fieldPath === "audio.customAudioDataUrl" || /^audio\.bundledTracks\[\d+\]\.dataUrl$/.test(fieldPath)) && value.startsWith("data:")) {
    return;
  }
  const reason = detectSensitivePattern(value);
  if (reason) violations.push({ field: fieldPath, reason });
  if (closedValue || isClosedSchemaField(fieldPath)) return;
  for (const { token, regex } of projectMatchers) {
    if (generatedAlias && !/\d/.test(token)) continue;
    const matchesAuthorText = Array.from(value.matchAll(regex)).some(
      ({ index, 0: match }) => !generatedText.some(({ start, end }) => index >= start && index + match.length <= end)
    );
    if (matchesAuthorText) {
      violations.push({
        field: fieldPath,
        reason: `blocked project/branch token (len=${token.length})`
      });
    }
  }
}
function walkStrings(node, pathPrefix, visit) {
  if (typeof node === "string") {
    visit(pathPrefix, node);
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item, idx) => walkStrings(item, `${pathPrefix}[${idx}]`, visit));
    return;
  }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      const nextPath = pathPrefix ? `${pathPrefix}.${k}` : k;
      walkStrings(v, nextPath, visit);
    }
  }
}
function inspectStrings(value, blocklist, root, closedValue, generatedText = /* @__PURE__ */ new Map()) {
  const violations = [];
  const projectMatchers = [];
  for (const token of blocklist.projectTokens) {
    const regex = buildProjectTokenMatcher(token);
    if (regex) projectMatchers.push({ token, regex });
  }
  walkStrings(value, root, (fieldPath, value2) => {
    const ranges = fieldPath === "meta.locale" ? standardLocaleRanges(value2) : fieldPath.startsWith("uiLabels.") ? validatedUiLabelSlotRanges(fieldPath.slice("uiLabels.".length), value2) : generatedText.get(fieldPath) ?? [];
    inspectString(
      fieldPath,
      value2,
      projectMatchers,
      violations,
      closedValue(fieldPath, value2),
      isGeneratedAlias(fieldPath, value2, blocklist),
      ranges
    );
  });
  return violations;
}
function runRecapInputPrivacyLintGuard(recap, blocklist) {
  const rawLocale = recap?.meta?.locale;
  const rawLabels = recap?.uiLabels;
  const uiLabels = rawLabels && typeof rawLabels === "object" && !Array.isArray(rawLabels) ? Object.fromEntries(Object.entries(rawLabels).filter(([key, value]) => Object.hasOwn(EN_LABELS, key) && typeof value === "string")) : void 0;
  const locale = typeof rawLocale === "string" ? rawLocale : void 0;
  return inspectStrings({ meta: { locale }, uiLabels }, blocklist, "", () => false);
}
function runPrivacyLintGuard(payload, blocklist, generatedText) {
  const i18n = getPayloadI18n(payload);
  const period2 = displayPeriodDetails(payload.period, i18n);
  const textRanges = new Map(generatedText);
  if (payload.period.label === period2.text) textRanges.set("period.label", period2.ranges);
  return inspectStrings(payload, blocklist, "", (field, value) => {
    if (isStructuredCalendarValue(field, value)) return true;
    if (/^stats\.codexBehavior\.(?:firstMoveClass|signaturePair\[\d+\]|toolClassCounts\[\d+\]\.toolClass|peakDay\.(?:topClass|timelineClasses\[\d+\]))$/.test(field)) {
      return Object.hasOwn(TOOL_CLASS_KEYS, value);
    }
    if (/^stats\.agentsBreakdown\[\d+\]\.id$/.test(field)) return SOURCE_IDS.some((id) => id === value);
    const index = /^stats\.agentsBreakdown\[(\d+)\]\.label$/.exec(field)?.[1];
    const agent2 = index === void 0 ? void 0 : payload.stats.agentsBreakdown[Number(index)];
    return agent2 !== void 0 && isRegisteredSourceLabel(agent2.id, value);
  }, textRanges);
}
function runStatsPrivacyLintGuard(stats, blocklist) {
  const { sources, usage: { agents } } = stats;
  return inspectStrings({
    sources: sources.map(({ label }) => ({ label })),
    usage: {
      agents: agents.map(({ label }) => ({ label })),
      models: stats.usage.models.map(({ model: model2 }) => ({ model: model2 })),
      quarterlyModels: stats.usage.quarterlyModels.map(({ topModel, models }) => ({
        topModel,
        models: models.map(({ model: model2 }) => ({ model: model2 }))
      }))
    },
    codexBehavior: {
      topMcpServers: stats.codexBehavior?.topMcpServers.map(({ name }) => ({ name })),
      topSkills: stats.codexBehavior?.topSkills.map(({ name }) => ({ name }))
    },
    allowedModelNames: blocklist.allowedModelNames,
    allowedMcpNames: blocklist.allowedMcpNames,
    allowedSkillNames: blocklist.allowedSkillNames
  }, blocklist, "scanner", (field, value) => {
    const match = /^scanner\.(sources|usage\.agents)\[(\d+)\]\.label$/.exec(field);
    if (!match) return false;
    const source2 = (match[1] === "sources" ? sources : agents)[Number(match[2])];
    return source2 !== void 0 && isRegisteredSourceLabel(source2.id, value);
  });
}

// src/builder/default-recap.ts
function codexEvidence(m) {
  return [
    { count: m.totalToolCalls, text: "{{totalToolCallsFormatted}} \u0432\u044B\u0437\u043E\u0432\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432 Codex" },
    { count: m.humanPromptsCount, text: "{{humanPromptsCount}} \u043F\u0440\u043E\u043C\u043F\u0442\u043E\u0432 \u0432 \u043D\u0430\u0431\u043B\u044E\u0434\u0435\u043D\u0438\u044F\u0445 Codex" },
    { count: m.compactionsCount, text: "{{compactionsCountFormatted}} \u043A\u043E\u043C\u043F\u0430\u043A\u0446\u0438\u0439 \u0432 \u043D\u0430\u0431\u043B\u044E\u0434\u0435\u043D\u0438\u044F\u0445 Codex" },
    { count: m.topSkillMentions, text: "{{topSkillMentions}} \u0443\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0439 \u0432\u0435\u0434\u0443\u0449\u0435\u0433\u043E \u0441\u043A\u0438\u043B\u043B\u0430 Codex" },
    { count: m.peakDayEvents, text: "{{peakDayEvents}} \u0441\u043E\u0431\u044B\u0442\u0438\u0439 Codex \u0432 \u043F\u0438\u043A\u043E\u0432\u044B\u0439 \u0434\u0435\u043D\u044C" },
    { count: m.topEngineeringTopicSessions, text: "{{topEngineeringTopicSessions}} \u0441\u0435\u0441\u0441\u0438\u0439 Codex \u043F\u043E \u0432\u0435\u0434\u0443\u0449\u0435\u0439 \u0442\u0435\u043C\u0435" }
  ];
}
function codexProof(m) {
  return codexEvidence(m).find(({ count: count2 }) => (count2 ?? 0) > 0)?.text;
}
function legacyStoryOptions(m, outputTokens) {
  const hasToolEvidence2 = (m.totalToolCalls ?? 0) >= 5;
  return [
    {
      supported: hasToolEvidence2 && m.topToolClass === "\u0430\u0433\u0435\u043D\u0442\u044B" && (m.topToolClassSharePct ?? 0) >= 40,
      openingHook: "\u0418\u0418-\u0444\u043B\u043E\u0442 \u0432 \u0434\u0435\u043B\u0435: {{topToolClassSharePct}}% \u0432\u044B\u0437\u043E\u0432\u043E\u0432 Codex \u2014 \u043A\u043B\u0430\u0441\u0441 \xAB\u0430\u0433\u0435\u043D\u0442\u044B\xBB",
      closingLine: "\u0418\u0418-\u0444\u043B\u043E\u0442 \u043E\u0442\u0440\u0430\u0431\u043E\u0442\u0430\u043B \u044D\u0442\u043E\u0442 \u0437\u0430\u0445\u043E\u0434. \u0414\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0433\u043E \u0432\u044B\u043B\u0435\u0442\u0430!",
      personaTitle: "\u0414\u0438\u0440\u0438\u0436\u0451\u0440 \u0418\u0418-\u0444\u043B\u043E\u0442\u0430",
      proofTemplate: "{{topToolClassSharePct}}% \u0438\u0437 {{totalToolCallsFormatted}} \u0432\u044B\u0437\u043E\u0432\u043E\u0432 Codex \u043F\u0440\u0438\u0448\u043B\u0438\u0441\u044C \u043D\u0430 \u043A\u043B\u0430\u0441\u0441 \xAB\u0430\u0433\u0435\u043D\u0442\u044B\xBB"
    },
    {
      supported: (m.intensityGrowthPct ?? 0) >= 30,
      openingHook: "\u0420\u0435\u0436\u0438\u043C \u0440\u0430\u0437\u0433\u043E\u043D\u0430: +{{intensityGrowthPct}}% \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043D\u0430 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0439 \u0434\u0435\u043D\u044C",
      closingLine: "\u0420\u0430\u0437\u0433\u043E\u043D \u0437\u0430\u0441\u0447\u0438\u0442\u0430\u043D. \u041F\u043E\u0441\u043C\u043E\u0442\u0440\u0438\u043C, \u043A\u0430\u043A\u043E\u0439 \u0431\u0443\u0434\u0435\u0442 \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0430\u044F \u043F\u0435\u0440\u0435\u0434\u0430\u0447\u0430.",
      personaTitle: "\u0418\u043D\u0436\u0435\u043D\u0435\u0440 \u043D\u0430 \u0440\u0430\u0437\u0433\u043E\u043D\u0435",
      proofTemplate: "\u0412 \u043F\u043E\u0437\u0434\u043D\u0438\u0435 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u043C\u0435\u0441\u044F\u0446\u044B \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043D\u0430 \u0434\u0435\u043D\u044C \u0431\u044B\u043B\u043E \u043D\u0430 {{intensityGrowthPct}}% \u0431\u043E\u043B\u044C\u0448\u0435"
    },
    {
      supported: m.longestStreakDays >= 5,
      openingHook: "\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0432 \u0440\u0438\u0442\u043C\u0435: {{longestStreakDays}} \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u043D\u0435\u0439 \u043F\u043E\u0434\u0440\u044F\u0434",
      closingLine: "\u0421\u0435\u0440\u0438\u044F \u043E\u0441\u0442\u0430\u043B\u0430\u0441\u044C \u043D\u0430 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u0435. \u0414\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0433\u043E \u0440\u0438\u0442\u043C\u0430!",
      personaTitle: "\u0410\u0440\u0445\u0438\u0442\u0435\u043A\u0442\u043E\u0440 \u0440\u0438\u0442\u043C\u0430",
      proofTemplate: "{{longestStreakDays}} \u0434\u043D\u0435\u0439 \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \u0431\u0435\u0437 \u0440\u0430\u0437\u0440\u044B\u0432\u0430 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044F"
    },
    {
      supported: outputTokens >= 1e6,
      openingHook: "\u0413\u0435\u043D\u0435\u0440\u0430\u0442\u043E\u0440 \u0432 \u0443\u0434\u0430\u0440\u0435: {{outputTokensFormatted}} \u0432\u044B\u0445\u043E\u0434\u043D\u044B\u0445 \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
      closingLine: "\u0413\u0435\u043D\u0435\u0440\u0430\u0442\u043E\u0440 \u0437\u0430\u043A\u043E\u043D\u0447\u0438\u043B \u044D\u0442\u043E\u0442 \u044D\u043F\u0438\u0437\u043E\u0434. \u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0435\u043D\u0438\u0435 \u0441\u043B\u0435\u0434\u0443\u0435\u0442.",
      personaTitle: "\u0423\u043A\u0440\u043E\u0442\u0438\u0442\u0435\u043B\u044C \u0433\u0435\u043D\u0435\u0440\u0430\u0446\u0438\u0438",
      proofTemplate: "\u041C\u043E\u0434\u0435\u043B\u0438 \u0441\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u043E\u0432\u0430\u043B\u0438 {{outputTokensFormatted}} \u0432\u044B\u0445\u043E\u0434\u043D\u044B\u0445 \u0442\u043E\u043A\u0435\u043D\u043E\u0432"
    },
    {
      supported: (m.firstMoveSessionsTotal ?? 0) >= 3 && (m.firstMoveSharePct ?? 0) >= 35 && (m.firstMoveClass === "\u043F\u043E\u0438\u0441\u043A" || m.firstMoveClass === "\u0447\u0442\u0435\u043D\u0438\u0435"),
      openingHook: "\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0440\u0430\u0437\u0432\u0435\u0434\u043A\u0430: {{firstMoveSharePct}}% \u043F\u0435\u0440\u0432\u044B\u0445 \u0445\u043E\u0434\u043E\u0432 \u2014 {{firstMoveClass}}",
      closingLine: "\u0420\u0430\u0437\u0432\u0435\u0434\u043A\u0430 \u0437\u0430\u043A\u043E\u043D\u0447\u0435\u043D\u0430. \u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0430\u044F \u0438\u0441\u0442\u043E\u0440\u0438\u044F \u043D\u0430\u0447\u0438\u043D\u0430\u0435\u0442\u0441\u044F \u0441 \u043A\u043E\u043D\u0442\u0435\u043A\u0441\u0442\u0430.",
      personaTitle: "\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u043A\u043E\u043D\u0442\u0435\u043A\u0441\u0442",
      proofTemplate: "\u041F\u0435\u0440\u0432\u044B\u0439 \u0445\u043E\u0434 \xAB{{firstMoveClass}}\xBB \u0432 {{firstMoveCount}} \u0438\u0437 {{firstMoveSessionsTotal}} \u0441\u0435\u0441\u0441\u0438\u0439 Codex \u0441 \u043F\u0435\u0440\u0432\u044B\u043C \u0445\u043E\u0434\u043E\u043C"
    },
    {
      supported: hasToolEvidence2 && m.topToolClass === "\u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B" && (m.topToolClassSharePct ?? 0) >= 50,
      openingHook: "\u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u0432 \u0433\u043B\u0430\u0432\u043D\u043E\u0439 \u0440\u043E\u043B\u0438: {{topToolClassSharePct}}% \u0432\u044B\u0437\u043E\u0432\u043E\u0432 Codex",
      closingLine: "\u0417\u0430\u043D\u0430\u0432\u0435\u0441 \u0432 \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B\u0435. \u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u044D\u043F\u0438\u0437\u043E\u0434 \u2014 \u043D\u0430 \u043D\u043E\u0432\u043E\u0439 \u0441\u0442\u0440\u043E\u043A\u0435.",
      personaTitle: "\u041C\u0430\u0441\u0442\u0435\u0440 \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B\u0430",
      proofTemplate: "\u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u0437\u0430\u043D\u044F\u043B {{topToolClassSharePct}}% \u0438\u0437 {{totalToolCallsFormatted}} \u0432\u044B\u0437\u043E\u0432\u043E\u0432 Codex"
    },
    {
      supported: m.activeDays === 1,
      openingHook: "\u041E\u0434\u0438\u043D \u0434\u0435\u043D\u044C \u0432 \u043A\u0430\u0434\u0440\u0435: {{totalTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432",
      closingLine: "\u041D\u0430 \u044D\u0442\u043E\u043C \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u0435\u0442 \u043A\u0430\u0434\u0440. \u0414\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0433\u043E \u044D\u043F\u0438\u0437\u043E\u0434\u0430!",
      personaTitle: "\u0413\u0435\u0440\u043E\u0439 \u043E\u0434\u043D\u043E\u0433\u043E \u044D\u043F\u0438\u0437\u043E\u0434\u0430",
      proofTemplate: "{{activeDays}} \u0434\u043D. \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \xB7 {{totalTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0432\u0441\u0435\u0433\u043E"
    },
    {
      supported: m.activeDays > 1,
      openingHook: "\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0432\u0441\u043F\u044B\u0445\u043D\u0443\u043B: {{activeDays}} \u0434\u043D. \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438",
      closingLine: "\u041D\u0430 \u044D\u0442\u043E\u043C \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u0435\u0442 \u043A\u0430\u0434\u0440. \u0414\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0433\u043E \u044D\u043F\u0438\u0437\u043E\u0434\u0430!",
      personaTitle: "\u0420\u0435\u0436\u0438\u0441\u0441\u0451\u0440 \u0438\u0442\u0435\u0440\u0430\u0446\u0438\u0439",
      proofTemplate: "{{activeDays}} \u0434\u043D. \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \xB7 {{totalTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0432\u0441\u0435\u0433\u043E"
    },
    {
      supported: m.reportedSessions > 0,
      openingHook: "\u041C\u043E\u043D\u0442\u0430\u0436 \u0438\u0437 {{reportedSessions}} \u043E\u0442\u0447\u0451\u0442\u043D\u044B\u0445 \u0441\u0435\u0441\u0441\u0438\u0439",
      closingLine: "\u041C\u043E\u043D\u0442\u0430\u0436 \u0437\u0430\u043A\u043E\u043D\u0447\u0435\u043D. \u0412\u0441\u0442\u0440\u0435\u0442\u0438\u043C\u0441\u044F \u0432 \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u043C \u044D\u043F\u0438\u0437\u043E\u0434\u0435.",
      personaTitle: "\u041C\u043E\u043D\u0442\u0430\u0436\u0451\u0440 \u0441\u0435\u0441\u0441\u0438\u0439",
      proofTemplate: "{{reportedSessions}} \u0441\u0435\u0441\u0441\u0438\u0439 \u043F\u043E \u043E\u0442\u0447\u0451\u0442\u0430\u043C \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u0432"
    },
    ...codexEvidence(m).map(({ count: count2, text }) => ({
      supported: (count2 ?? 0) > 0,
      openingHook: `\u041A\u0430\u0434\u0440 Codex \xB7 ${text}`,
      closingLine: "\u041A\u0430\u0434\u0440 \u0437\u0430\u043A\u0440\u044B\u0442. \u0414\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0439 \u0441\u0435\u0441\u0441\u0438\u0438!",
      personaTitle: "\u0425\u0440\u0430\u043D\u0438\u0442\u0435\u043B\u044C \u0440\u0430\u0431\u043E\u0447\u0435\u0433\u043E \u0441\u043B\u0435\u0434\u0430",
      proofTemplate: text
    })),
    {
      supported: m.activeDays === 0,
      openingHook: "\u042D\u0442\u043E\u0442 \u043A\u0430\u0434\u0440 \u043F\u043E\u043A\u0430 \u0436\u0434\u0451\u0442 \u0442\u0432\u043E\u0435\u0433\u043E \u043A\u043E\u0434\u0430",
      closingLine: "\u041A\u0430\u0434\u0440 \u0437\u0430\u043A\u0440\u044B\u0442. \u0414\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0439 \u0441\u0435\u0441\u0441\u0438\u0438!",
      personaTitle: "\u041D\u043E\u0432\u044B\u0439 \u044D\u043F\u0438\u0437\u043E\u0434",
      proofTemplate: "\u0410\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u043D\u0435\u0439 \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434: 0"
    }
  ];
}
var STORY_LANGUAGES = ["en", "ru"];
var STORY_VERSION = 1;
var storyLanguage = (locale) => languageOf(locale) === "ru" ? "ru" : "en";
var hasToolEvidence = (m) => (m.totalToolCalls ?? 0) >= 5;
var ORIGINAL_COMPACTION_PROOFS = {
  en: "Calls per Codex prompt: {{delegationRatio}}. Logged compactions: {{compactionsCountFormatted}}.",
  ru: "\u0412\u044B\u0437\u043E\u0432\u043E\u0432 \u043D\u0430 \u043F\u0440\u043E\u043C\u043F\u0442 \u0432 Codex \u2014 {{delegationRatio}}. \u041A\u043E\u043C\u043F\u0430\u043A\u0446\u0438\u0439 \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434 \u2014 {{compactionsCountFormatted}}."
};
function hasGrowthEvidence(m, stats) {
  if ((m.intensityGrowthPct ?? 0) < 30) return false;
  const months = stats.usage.months.filter(({ activeDays: activeDays2, tokens }) => activeDays2 > 0 && tokens > 0).sort((a, b) => a.month.localeCompare(b.month));
  const midpoint = Math.floor(months.length / 2);
  const activeDays = (window) => window.reduce((days, month2) => days + month2.activeDays, 0);
  return activeDays(months.slice(0, midpoint)) >= 3 && activeDays(months.slice(midpoint)) >= 3;
}
var STORY_RULES = [
  {
    id: "search-and-streak",
    supports: (m) => m.firstMoveClass === "\u043F\u043E\u0438\u0441\u043A" && (m.firstMoveSessionsTotal ?? 0) >= 5 && (m.firstMoveSharePct ?? 0) >= 50 && m.longestStreakDays >= 5,
    en: {
      hookEyebrow: "FIRST MOVE",
      openingHook: "What was the first move?",
      hookSubline: "Search opened {{firstMoveSharePct}}% of Codex sessions with a known first move.",
      personaTitle: "The Where-Is-It Desk",
      proofTemplate: "First move: {{firstMoveClass}} in {{firstMoveSharePct}}% of known Codex openers. Calendar streak: {{longestStreakDays}} days.",
      closingLine: "Now we know who to ask, \u201CWhere does this live?\u201D"
    },
    ru: {
      hookEyebrow: "\u041F\u0415\u0420\u0412\u042B\u0419 \u0425\u041E\u0414",
      openingHook: "\u0423\u0433\u0430\u0434\u0430\u0439 \u043F\u0435\u0440\u0432\u044B\u0439 \u0445\u043E\u0434.",
      hookSubline: "\u041F\u043E\u0438\u0441\u043A \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u043B {{firstMoveSharePct}}% \u0441\u0435\u0441\u0441\u0438\u0439 Codex \u0441 \u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u043C \u043F\u0435\u0440\u0432\u044B\u043C \u0445\u043E\u0434\u043E\u043C.",
      personaTitle: "\u0414\u0435\u0436\u0443\u0440\u043D\u044B\u0439 \u043F\u043E \xAB\u0433\u0434\u0435 \u044D\u0442\u043E?\xBB",
      proofTemplate: "\u041F\u0435\u0440\u0432\u044B\u0439 \u0445\u043E\u0434 \u2014 {{firstMoveClass}} \u0432 {{firstMoveSharePct}}% \u0441\u0435\u0441\u0441\u0438\u0439 Codex \u0441 \u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u043C \u0445\u043E\u0434\u043E\u043C. \u0421\u0435\u0440\u0438\u044F \u043F\u043E \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044E \u2014 {{longestStreakDays}} \u0434\u043D.",
      closingLine: "\u0422\u0435\u043F\u0435\u0440\u044C \u0437\u043D\u0430\u0435\u043C, \u043A\u043E\u043C\u0443 \u0430\u0434\u0440\u0435\u0441\u043E\u0432\u0430\u0442\u044C \xAB\u0410 \u0433\u0434\u0435 \u044D\u0442\u043E \u043B\u0435\u0436\u0438\u0442?\xBB."
    }
  },
  {
    id: "cache-and-output",
    supports: (m, { usage: usage2 }) => (m.totalCacheReadSharePct ?? 0) >= 65 && usage2.outputTokens > 0 && usage2.outputTokens / m.totalTokens <= 0.15,
    en: {
      hookEyebrow: "INPUT / OUTPUT",
      openingHook: "How many of {{totalTokensFormatted}} tokens were generated?",
      hookSubline: "New output: {{outputTokensFormatted}}. Cache reads: {{cacheReadTokensFormatted}}.",
      personaTitle: "The Cache Print Shop",
      proofTemplate: "Read from cache: {{cacheReadTokensFormatted}} tokens. Generated: {{outputTokensFormatted}}.",
      closingLine: "The reading room closes. Print run: {{outputTokensFormatted}} tokens."
    },
    ru: {
      hookEyebrow: "\u0412\u0425\u041E\u0414 / \u0412\u042B\u0425\u041E\u0414",
      openingHook: "\u0421\u043A\u043E\u043B\u044C\u043A\u043E \u0438\u0437 {{totalTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0441\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u043E\u0432\u0430\u043D\u043E?",
      hookSubline: "\u041D\u0430 \u0432\u044B\u0445\u043E\u0434\u0435 \u2014 {{outputTokensFormatted}}. \u0418\u0437 \u043A\u044D\u0448\u0430 \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u043D\u043E {{cacheReadTokensFormatted}}.",
      personaTitle: "\u0427\u0438\u0442\u0430\u043B\u044C\u043D\u044B\u0439 \u0437\u0430\u043B \u0441 \u0442\u0438\u043F\u043E\u0433\u0440\u0430\u0444\u0438\u0435\u0439",
      proofTemplate: "\u0418\u0437 \u043A\u044D\u0448\u0430 \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u043D\u043E {{cacheReadTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432. \u0421\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u043E\u0432\u0430\u043D\u043E {{outputTokensFormatted}}.",
      closingLine: "\u0427\u0438\u0442\u0430\u043B\u044C\u043D\u044B\u0439 \u0437\u0430\u043B \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F. \u0422\u0438\u0440\u0430\u0436 \u2014 {{outputTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432."
    }
  },
  {
    id: "calls-and-compactions",
    supports: (m) => (m.humanPromptsCount ?? 0) >= 5 && (m.delegationRatio ?? 0) >= 5 && (m.compactionsCount ?? 0) >= 2,
    en: {
      hookEyebrow: "THE TOOL BILL",
      openingHook: "Can I ask one quick question?",
      hookSubline: "Codex averaged {{delegationRatio}} tool calls per observed prompt.",
      personaTitle: "The Quick Question Desk",
      proofTemplate: "Calls per Codex prompt: {{delegationRatio}}. Codex logs recorded {{compactionsCountFormatted}} compactions.",
      closingLine: "Question closed. Keep the receipt for the tools?"
    },
    ru: {
      hookEyebrow: "\u0426\u0415\u041D\u0410 \u0412 \u0412\u042B\u0417\u041E\u0412\u0410\u0425",
      openingHook: "\u041C\u043E\u0436\u043D\u043E \u043E\u0434\u0438\u043D \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 \u0432\u043E\u043F\u0440\u043E\u0441?",
      hookSubline: "\u0412\u044B\u0437\u043E\u0432\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432 \u043D\u0430 \u043D\u0430\u0431\u043B\u044E\u0434\u0430\u0435\u043C\u044B\u0439 \u043F\u0440\u043E\u043C\u043F\u0442 Codex \u2014 {{delegationRatio}}.",
      personaTitle: "\u0411\u044E\u0440\u043E \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0445 \u0432\u043E\u043F\u0440\u043E\u0441\u043E\u0432",
      proofTemplate: "\u0412\u044B\u0437\u043E\u0432\u043E\u0432 \u043D\u0430 \u043F\u0440\u043E\u043C\u043F\u0442 \u0432 Codex \u2014 {{delegationRatio}}. \u0412 \u0436\u0443\u0440\u043D\u0430\u043B\u0430\u0445 Codex \u043E\u0442\u043C\u0435\u0447\u0435\u043D\u043E {{compactionsCountFormatted}} \u043A\u043E\u043C\u043F\u0430\u043A\u0446\u0438\u0439.",
      closingLine: "\u0412\u043E\u043F\u0440\u043E\u0441 \u0437\u0430\u043A\u0440\u044B\u0442. \u0427\u0435\u043A \u0437\u0430 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u044B \u043E\u0441\u0442\u0430\u0432\u0438\u0442\u044C?"
    }
  },
  {
    id: "agent-fleet",
    supports: (m) => hasToolEvidence(m) && m.topToolClass === "\u0430\u0433\u0435\u043D\u0442\u044B" && (m.topToolClassSharePct ?? 0) >= 40,
    en: {
      hookEyebrow: "THE TOOL QUEUE",
      openingHook: "What took over the tool queue?",
      hookSubline: "Agent tools accounted for {{topToolClassSharePct}}% of observed Codex calls.",
      personaTitle: "Flight Deck Lead",
      proofTemplate: "Agent tools made up {{topToolClassSharePct}}% of {{totalToolCallsFormatted}} observed Codex calls.",
      closingLine: "The tool queue is clear. The flight deck can stand down."
    },
    ru: {
      hookEyebrow: "\u041E\u0427\u0415\u0420\u0415\u0414\u042C \u0412\u042B\u0417\u041E\u0412\u041E\u0412",
      openingHook: "\u041A\u0442\u043E \u0437\u0430\u043D\u044F\u043B \u043E\u0447\u0435\u0440\u0435\u0434\u044C \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432?",
      hookSubline: "\u041D\u0430 \u043A\u043B\u0430\u0441\u0441 \xAB\u0430\u0433\u0435\u043D\u0442\u044B\xBB \u043F\u0440\u0438\u0448\u043B\u043E\u0441\u044C {{topToolClassSharePct}}% \u043D\u0430\u0431\u043B\u044E\u0434\u0430\u0435\u043C\u044B\u0445 \u0432\u044B\u0437\u043E\u0432\u043E\u0432 Codex.",
      personaTitle: "\u0414\u0438\u0441\u043F\u0435\u0442\u0447\u0435\u0440 \u0418\u0418-\u0444\u043B\u043E\u0442\u0430",
      proofTemplate: "{{topToolClassSharePct}}% \u0438\u0437 {{totalToolCallsFormatted}} \u043D\u0430\u0431\u043B\u044E\u0434\u0430\u0435\u043C\u044B\u0445 \u0432\u044B\u0437\u043E\u0432\u043E\u0432 Codex \u2014 \u043A\u043B\u0430\u0441\u0441 \xAB\u0430\u0433\u0435\u043D\u0442\u044B\xBB.",
      closingLine: "\u041E\u0447\u0435\u0440\u0435\u0434\u044C \u0432\u044B\u0437\u043E\u0432\u043E\u0432 \u043E\u043F\u0443\u0441\u0442\u0435\u043B\u0430. \u0414\u0438\u0441\u043F\u0435\u0442\u0447\u0435\u0440\u0441\u043A\u0430\u044F \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F."
    }
  },
  {
    id: "activity-growth",
    supports: hasGrowthEvidence,
    en: {
      hookEyebrow: "TOKENS PER DAY",
      openingHook: "When did each active day get bigger?",
      hookSubline: "In the later active months, tokens per active day rose {{intensityGrowthPct}}%.",
      personaTitle: "The Second-Half Surge",
      proofTemplate: "Later active months used {{intensityGrowthPct}}% more tokens per active day than earlier ones.",
      closingLine: "That answers when the days got bigger."
    },
    ru: {
      hookEyebrow: "\u0422\u041E\u041A\u0415\u041D\u042B \u041D\u0410 \u0414\u0415\u041D\u042C",
      openingHook: "\u041A\u043E\u0433\u0434\u0430 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043D\u0430 \u0434\u0435\u043D\u044C \u0441\u0442\u0430\u043B\u043E \u0431\u043E\u043B\u044C\u0448\u0435?",
      hookSubline: "\u0412 \u043F\u043E\u0437\u0434\u043D\u0438\u0435 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u043C\u0435\u0441\u044F\u0446\u044B \u2014 \u043D\u0430 {{intensityGrowthPct}}%.",
      personaTitle: "\u0420\u0430\u0437\u0433\u043E\u043D \u0432\u043E \u0432\u0442\u043E\u0440\u043E\u043C \u0430\u043A\u0442\u0435",
      proofTemplate: "\u0412 \u043F\u043E\u0437\u0434\u043D\u0438\u0435 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u043C\u0435\u0441\u044F\u0446\u044B \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043D\u0430 \u0434\u0435\u043D\u044C \u0431\u044B\u043B\u043E \u043D\u0430 {{intensityGrowthPct}}% \u0431\u043E\u043B\u044C\u0448\u0435, \u0447\u0435\u043C \u0432 \u0440\u0430\u043D\u043D\u0438\u0435.",
      closingLine: "\u0422\u0435\u043F\u0435\u0440\u044C \u043F\u043E\u043D\u044F\u0442\u043D\u043E, \u0432 \u043A\u0430\u043A\u043E\u043C \u0430\u043A\u0442\u0435 \u043F\u0440\u0438\u0431\u0430\u0432\u0438\u043B\u0438 \u0442\u0435\u043C\u043F."
    }
  },
  {
    id: "calendar-streak",
    supports: (m) => m.longestStreakDays >= 5,
    en: {
      hookEyebrow: "CALENDAR STREAK",
      openingHook: "The calendar kept lighting up.",
      hookSubline: "The longest streak ran for {{longestStreakDays}} active days.",
      personaTitle: "The Unbroken Run",
      proofTemplate: "Tokens on {{longestStreakDays}} consecutive calendar days.",
      closingLine: "The last square is lit. That's a wrap."
    },
    ru: {
      hookEyebrow: "\u0421\u0415\u0420\u0418\u042F \u0414\u041D\u0415\u0419",
      openingHook: "\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0437\u0430\u0433\u043E\u0440\u0430\u043B\u0441\u044F \u0434\u0435\u043D\u044C \u0437\u0430 \u0434\u043D\u0451\u043C.",
      hookSubline: "\u0421\u0430\u043C\u0430\u044F \u0434\u043B\u0438\u043D\u043D\u0430\u044F \u0441\u0435\u0440\u0438\u044F \u2014 {{longestStreakDays}} \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u043D.",
      personaTitle: "\u0421\u0435\u0440\u0438\u044F \u0431\u0435\u0437 \u043F\u0430\u0443\u0437\u044B",
      proofTemplate: "\u0414\u043D\u0435\u0439 \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \u0431\u0435\u0437 \u0440\u0430\u0437\u0440\u044B\u0432\u0430 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044F \u2014 {{longestStreakDays}}.",
      closingLine: "\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u044F\u044F \u043A\u043B\u0435\u0442\u043A\u0430 \u0437\u0430\u0433\u043E\u0440\u0435\u043B\u0430\u0441\u044C. \u0421\u0435\u0440\u0438\u044E \u043C\u043E\u0436\u043D\u043E \u0437\u0430\u043A\u0440\u044B\u0432\u0430\u0442\u044C."
    }
  },
  {
    id: "generation-volume",
    supports: (_m, { usage: usage2 }) => usage2.outputTokens >= 1e6,
    en: {
      hookEyebrow: "THE PRINT RUN",
      openingHook: "How big was the print run?",
      hookSubline: "Models generated {{outputTokensFormatted}} output tokens.",
      personaTitle: "The Print Run",
      proofTemplate: "Models generated {{outputTokensFormatted}} output tokens in the report.",
      closingLine: "The press stops here. That's the print run."
    },
    ru: {
      hookEyebrow: "\u0422\u0418\u0420\u0410\u0416 \u041C\u041E\u0414\u0415\u041B\u0415\u0419",
      openingHook: "\u041A\u0430\u043A\u043E\u0439 \u0432\u044B\u0448\u0435\u043B \u0442\u0438\u0440\u0430\u0436?",
      hookSubline: "\u041C\u043E\u0434\u0435\u043B\u0438 \u0441\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u043E\u0432\u0430\u043B\u0438 {{outputTokensFormatted}} \u0432\u044B\u0445\u043E\u0434\u043D\u044B\u0445 \u0442\u043E\u043A\u0435\u043D\u043E\u0432.",
      personaTitle: "\u0411\u043E\u043B\u044C\u0448\u043E\u0439 \u0442\u0438\u0440\u0430\u0436",
      proofTemplate: "\u0412\u044B\u0445\u043E\u0434\u043D\u044B\u0445 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0432 \u043E\u0442\u0447\u0451\u0442\u0435 \u2014 {{outputTokensFormatted}}.",
      closingLine: "\u041F\u0435\u0447\u0430\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u043D\u043E\u043A \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u043B\u0441\u044F. \u0422\u0438\u0440\u0430\u0436 \u0443 \u0442\u0435\u0431\u044F."
    }
  },
  {
    id: "terminal-lead",
    retired: true,
    supports: (m) => hasToolEvidence(m) && m.topToolClass === "\u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B" && (m.topToolClassSharePct ?? 0) >= 50,
    en: {
      hookEyebrow: "TOOL CALLS",
      openingHook: "The terminal took the lead.",
      hookSubline: "It handled {{topToolClassSharePct}}% of observed Codex tool calls.",
      personaTitle: "Console Headliner",
      proofTemplate: "Terminal tools took {{topToolClassSharePct}}% of {{totalToolCallsFormatted}} observed Codex calls.",
      closingLine: "The console gets the last line, too."
    },
    ru: {
      hookEyebrow: "\u0412\u042B\u0417\u041E\u0412\u042B \u0418\u041D\u0421\u0422\u0420\u0423\u041C\u0415\u041D\u0422\u041E\u0412",
      openingHook: "\u0412 \u0433\u043B\u0430\u0432\u043D\u043E\u0439 \u0440\u043E\u043B\u0438 \u2014 \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B.",
      hookSubline: "\u0415\u0433\u043E \u0434\u043E\u043B\u044F \u0432 \u043D\u0430\u0431\u043B\u044E\u0434\u0430\u0435\u043C\u044B\u0445 \u0432\u044B\u0437\u043E\u0432\u0430\u0445 Codex \u2014 {{topToolClassSharePct}}%.",
      personaTitle: "\u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u043A\u0440\u0443\u043F\u043D\u044B\u043C \u043F\u043B\u0430\u043D\u043E\u043C",
      proofTemplate: "\u0422\u0435\u0440\u043C\u0438\u043D\u0430\u043B \u0437\u0430\u043D\u044F\u043B {{topToolClassSharePct}}% \u0438\u0437 {{totalToolCallsFormatted}} \u043D\u0430\u0431\u043B\u044E\u0434\u0430\u0435\u043C\u044B\u0445 \u0432\u044B\u0437\u043E\u0432\u043E\u0432 Codex.",
      closingLine: "\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u044F\u044F \u0441\u0442\u0440\u043E\u043A\u0430 \u0442\u043E\u0436\u0435 \u0437\u0430 \u0442\u0435\u0440\u043C\u0438\u043D\u0430\u043B\u043E\u043C."
    }
  },
  {
    id: "one-day-output",
    supports: (m, { usage: usage2 }) => m.activeDays === 1 && usage2.outputTokens > 0,
    en: {
      hookEyebrow: "ONE WORKDAY",
      openingHook: "What fit into one day?",
      hookSubline: "Models generated {{outputTokensFormatted}} tokens.",
      personaTitle: "One Day in the Edit",
      proofTemplate: "One active day. {{outputTokensFormatted}} output tokens in the report.",
      closingLine: "One day, one cut. That's the wrap."
    },
    ru: {
      hookEyebrow: "\u041E\u0414\u0418\u041D \u0414\u0415\u041D\u042C",
      openingHook: "\u0427\u0442\u043E \u0443\u043C\u0435\u0441\u0442\u0438\u043B\u043E\u0441\u044C \u0432 \u043E\u0434\u0438\u043D \u0434\u0435\u043D\u044C?",
      hookSubline: "\u041D\u0430 \u0432\u044B\u0445\u043E\u0434\u0435 \u0443 \u043C\u043E\u0434\u0435\u043B\u0435\u0439 \u2014 {{outputTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432.",
      personaTitle: "\u041E\u0434\u0438\u043D \u0434\u0435\u043D\u044C \u0432 \u043A\u0430\u0434\u0440\u0435",
      proofTemplate: "\u041E\u0434\u0438\u043D \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0439 \u0434\u0435\u043D\u044C. \u0413\u0435\u043D\u0435\u0440\u0430\u0446\u0438\u044F \u043F\u043E \u043E\u0442\u0447\u0451\u0442\u0443 \u2014 {{outputTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432.",
      closingLine: "\u041E\u0434\u0438\u043D \u0434\u0435\u043D\u044C, \u043E\u0434\u0438\u043D \u043A\u0430\u0434\u0440. \u041C\u043E\u0436\u043D\u043E \u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0442\u043E\u0447\u043A\u0443."
    }
  },
  {
    id: "one-day-total",
    supports: (m) => m.activeDays === 1,
    en: {
      hookEyebrow: "ONE WORKDAY",
      openingHook: "What fit into one day?",
      hookSubline: "The report counted {{totalTokensFormatted}} tokens.",
      personaTitle: "One Day in the Edit",
      proofTemplate: "One active day. {{totalTokensFormatted}} tokens across the report.",
      closingLine: "One day, one cut. That's the wrap."
    },
    ru: {
      hookEyebrow: "\u041E\u0414\u0418\u041D \u0414\u0415\u041D\u042C",
      openingHook: "\u0427\u0442\u043E \u0443\u043C\u0435\u0441\u0442\u0438\u043B\u043E\u0441\u044C \u0432 \u043E\u0434\u0438\u043D \u0434\u0435\u043D\u044C?",
      hookSubline: "\u0412 \u043E\u0442\u0447\u0451\u0442\u0435 \u2014 {{totalTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432.",
      personaTitle: "\u041E\u0434\u0438\u043D \u0434\u0435\u043D\u044C \u0432 \u043A\u0430\u0434\u0440\u0435",
      proofTemplate: "\u041E\u0434\u0438\u043D \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0439 \u0434\u0435\u043D\u044C. \u041E\u0431\u0449\u0438\u0439 \u043E\u0431\u044A\u0451\u043C \u2014 {{totalTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432.",
      closingLine: "\u041E\u0434\u0438\u043D \u0434\u0435\u043D\u044C, \u043E\u0434\u0438\u043D \u043A\u0430\u0434\u0440. \u041C\u043E\u0436\u043D\u043E \u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0442\u043E\u0447\u043A\u0443."
    }
  },
  {
    id: "working-calendar",
    supports: (m) => m.activeDays > 1,
    en: {
      hookEyebrow: "WORKING DAYS",
      openingHook: "Which days made the cut?",
      hookSubline: "Tokens appeared on {{activeDays}} days. Total: {{totalTokensFormatted}}.",
      personaTitle: "Calendar Cut Editor",
      proofTemplate: "{{activeDays}} active days and {{totalTokensFormatted}} tokens in the report.",
      closingLine: "The calendar has its final cut."
    },
    ru: {
      hookEyebrow: "\u0420\u0410\u0411\u041E\u0427\u0418\u0415 \u0414\u041D\u0418",
      openingHook: "\u041A\u0430\u043A\u0438\u0435 \u0434\u043D\u0438 \u043F\u043E\u043F\u0430\u043B\u0438 \u0432 \u043A\u0430\u0434\u0440?",
      hookSubline: "\u0414\u043D\u0435\u0439 \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \u2014 {{activeDays}}. \u041E\u0431\u0449\u0438\u0439 \u043E\u0431\u044A\u0451\u043C \u2014 {{totalTokensFormatted}}.",
      personaTitle: "\u041C\u043E\u043D\u0442\u0430\u0436\u0451\u0440 \u0440\u0430\u0431\u043E\u0447\u0438\u0445 \u0434\u043D\u0435\u0439",
      proofTemplate: "{{activeDays}} \u0434\u043D. \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \xB7 {{totalTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0432\u0441\u0435\u0433\u043E.",
      closingLine: "\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u043A\u0430\u0434\u0440 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044F \u0432\u0441\u0442\u0430\u043B \u043D\u0430 \u043C\u0435\u0441\u0442\u043E."
    }
  },
  {
    id: "session-count",
    supports: (m) => m.reportedSessions > 0,
    en: {
      hookEyebrow: "SESSION LOG",
      openingHook: "How many sessions made it into the cut?",
      hookSubline: "The sources reported {{reportedSessions}} sessions.",
      personaTitle: "The Session Cut",
      proofTemplate: "{{reportedSessions}} sessions reported by the selected sources.",
      closingLine: "Every reported session has its place in the cut."
    },
    ru: {
      hookEyebrow: "\u041E\u0422\u0427\u0401\u0422\u041D\u042B\u0415 \u0421\u0415\u0421\u0421\u0418\u0418",
      openingHook: "\u0421\u043A\u043E\u043B\u044C\u043A\u043E \u0441\u0435\u0441\u0441\u0438\u0439 \u0432\u043E\u0448\u043B\u043E \u0432 \u043C\u043E\u043D\u0442\u0430\u0436?",
      hookSubline: "\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u0438 \u0441\u043E\u043E\u0431\u0449\u0438\u043B\u0438 \u043E \u0441\u0435\u0441\u0441\u0438\u044F\u0445: {{reportedSessions}}.",
      personaTitle: "\u0421\u0435\u0441\u0441\u0438\u0438 \u0432 \u043C\u043E\u043D\u0442\u0430\u0436\u0435",
      proofTemplate: "\u0421\u0435\u0441\u0441\u0438\u0439 \u043F\u043E \u043E\u0442\u0447\u0451\u0442\u0430\u043C \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0445 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u0432 \u2014 {{reportedSessions}}.",
      closingLine: "\u0412\u0441\u0435 \u043E\u0442\u0447\u0451\u0442\u043D\u044B\u0435 \u0441\u0435\u0441\u0441\u0438\u0438 \u0440\u0430\u0437\u043B\u043E\u0436\u0435\u043D\u044B \u043F\u043E \u043A\u0430\u0434\u0440\u0430\u043C."
    }
  },
  {
    id: "observed-tools",
    supports: (m) => (m.totalToolCalls ?? 0) > 0,
    en: {
      hookEyebrow: "OBSERVED CALLS",
      openingHook: "How busy was the tool log?",
      hookSubline: "It captured {{totalToolCallsFormatted}} Codex tool calls.",
      personaTitle: "The Tool Log",
      proofTemplate: "{{totalToolCallsFormatted}} tool calls in the observed Codex events.",
      closingLine: "The log has its closing line."
    },
    ru: {
      hookEyebrow: "\u0421\u041E\u0411\u042B\u0422\u0418\u042F CODEX",
      openingHook: "\u0427\u0442\u043E \u0437\u0430\u043F\u0438\u0441\u0430\u043B \u0436\u0443\u0440\u043D\u0430\u043B \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432?",
      hookSubline: "\u041D\u0430\u0431\u043B\u044E\u0434\u0430\u0435\u043C\u044B\u0445 \u0432\u044B\u0437\u043E\u0432\u043E\u0432 Codex \u2014 {{totalToolCallsFormatted}}.",
      personaTitle: "\u0416\u0443\u0440\u043D\u0430\u043B \u0432\u044B\u0437\u043E\u0432\u043E\u0432",
      proofTemplate: "\u0412\u044B\u0437\u043E\u0432\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432 \u0432 \u043D\u0430\u0431\u043B\u044E\u0434\u0430\u0435\u043C\u044B\u0445 \u0441\u043E\u0431\u044B\u0442\u0438\u044F\u0445 Codex \u2014 {{totalToolCallsFormatted}}.",
      closingLine: "\u0416\u0443\u0440\u043D\u0430\u043B \u0434\u043E\u043F\u0438\u0441\u0430\u043B \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u044E\u044E \u0441\u0442\u0440\u043E\u043A\u0443."
    }
  },
  {
    id: "empty-calendar",
    supports: (m) => m.activeDays === 0,
    en: {
      hookEyebrow: "THE CALENDAR",
      openingHook: "The calendar stayed dark.",
      hookSubline: "The selected period has zero recorded active days.",
      personaTitle: "An Empty Frame",
      proofTemplate: "Active days with recorded tokens: {{activeDays}}.",
      closingLine: "The frame stays open for the next run."
    },
    ru: {
      hookEyebrow: "\u041A\u0410\u041B\u0415\u041D\u0414\u0410\u0420\u042C",
      openingHook: "\u041A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u043E\u0441\u0442\u0430\u043B\u0441\u044F \u0442\u0451\u043C\u043D\u044B\u043C.",
      hookSubline: "\u0417\u0430 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u0434\u043D\u0435\u0439 \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \u2014 {{activeDays}}.",
      personaTitle: "\u041F\u0443\u0441\u0442\u043E\u0439 \u043A\u0430\u0434\u0440",
      proofTemplate: "\u0410\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u043D\u0435\u0439 \u0441 \u0442\u043E\u043A\u0435\u043D\u0430\u043C\u0438 \u0437\u0430 \u043F\u0435\u0440\u0438\u043E\u0434 \u2014 {{activeDays}}.",
      closingLine: "\u041A\u0430\u0434\u0440 \u043E\u0441\u0442\u0430\u0451\u0442\u0441\u044F \u043E\u0442\u043A\u0440\u044B\u0442\u044B\u043C \u0434\u043B\u044F \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0433\u043E \u0437\u0430\u043F\u0443\u0441\u043A\u0430."
    }
  }
];
function findUnsupportedAutoStory(recap, metrics, stats) {
  const previous = recap.meta.autoStory;
  if (!previous && (recap.meta.generatedBy !== "init-recap" || storyLanguage(recap.meta.locale) !== "ru")) return;
  const claims = [];
  recap.slides.forEach((slide, index) => {
    if (!slide.enabled) return;
    const field = `slides[${index}]`;
    if (slide.type === "hook") {
      claims.push([`${field}.subline`, "hookSubline", slide.subline]);
      claims.push([`${field}.headline`, "openingHook", slide.headline]);
    }
    if (slide.type === "persona" || slide.type === "summary") {
      const isPersona = slide.type === "persona";
      const hasSubline = Boolean(resolveTemplateString(slide.subline, metrics, `${field}.subline`, []));
      const hasHeadline = Boolean(resolveTemplateString(slide.headline, metrics, `${field}.headline`, []));
      claims.push([
        hasSubline ? `${field}.subline` : isPersona ? "persona.proofTemplate" : "callback.closingLine",
        isPersona ? "proofTemplate" : "closingLine",
        hasSubline ? slide.subline : isPersona ? recap.persona.proofTemplate : recap.callback.closingLine
      ]);
      claims.push([
        hasHeadline ? `${field}.headline` : "persona.title",
        "personaTitle",
        hasHeadline ? slide.headline : recap.persona.title
      ]);
    }
  });
  if (previous) {
    if (previous.version !== STORY_VERSION) return;
    const rule = STORY_RULES.find(({ id }) => id === previous.id);
    if (!rule || rule.supports(metrics, stats)) return;
    return claims.find(([, key, text]) => {
      const template = text.trim();
      return STORY_LANGUAGES.some((language) => template === rule[language][key] || rule.id === "calls-and-compactions" && key === "proofTemplate" && template === ORIGINAL_COMPACTION_PROOFS[language]);
    })?.[0];
  }
  const options = legacyStoryOptions(metrics, stats.usage.outputTokens);
  return claims.find(([, key, template]) => {
    if (key === "hookSubline") return false;
    const matching2 = options.filter((story) => story[key] === template);
    return matching2.length > 0 && !matching2.some((story) => story.supported);
  })?.[0];
}
function defaultCardCoverage(derived) {
  const { metrics: m } = derived;
  return {
    growth: derived.intensityProgress !== null,
    models: derived.modelsBreakdown.length > 0,
    arsenal: (m.totalToolCalls ?? 0) > 0 || (m.compactionsCount ?? 0) > 0 || m.topSkill !== null,
    spotlight: derived.peakDay !== null,
    persona: m.activeDays > 0 || m.reportedSessions > 0 || codexProof(m) !== void 0
  };
}
function generateDefaultRecapConfig(stats, locale = "en") {
  const derived = deriveMetrics(stats);
  const { metrics: m, behaviorLabel } = derived;
  const rule = STORY_RULES.find(({ retired, supports }) => !retired && supports(m, stats));
  const language = storyLanguage(locale);
  const { hookEyebrow, openingHook, hookSubline, closingLine, personaTitle, proofTemplate } = rule[language];
  const ru = language === "ru";
  const hasTools = behaviorLabel !== null && (m.totalToolCalls ?? 0) > 0;
  const arsenalHeadline = hasTools ? m.delegationRatio === null ? ru ? "{{totalToolCallsFormatted}} \u0432\u044B\u0437\u043E\u0432\u043E\u0432 \u0438\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u043E\u0432" : "{{totalToolCallsFormatted}} tool calls" : ru ? "\u0412\u044B\u0437\u043E\u0432\u043E\u0432 \u043D\u0430 \u043F\u0440\u043E\u043C\u043F\u0442 \u2014 {{delegationRatio}}" : "Calls per observed prompt: {{delegationRatio}}" : ru ? "\u0418\u043D\u0441\u0442\u0440\u0443\u043C\u0435\u043D\u0442\u044B \u0438 \u0441\u043A\u0438\u043B\u043B\u044B" : "Tools and skills";
  const coverage = defaultCardCoverage(derived);
  const slides = [
    {
      id: "hook",
      type: "hook",
      enabled: true,
      durationSec: 4,
      posterTimeRatio: 0.78,
      eyebrow: hookEyebrow,
      headline: openingHook,
      subline: hookSubline
    },
    {
      id: "scale",
      type: "scale",
      enabled: true,
      durationSec: 6,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "\u0422\u041E\u041A\u0415\u041D\u042B \u041F\u041E\u0414 \u041B\u0423\u041F\u041E\u0419" : "TOKEN CLOSE-UP",
      headline: ru ? "\u0420\u0430\u0437\u0431\u0438\u0440\u0430\u0435\u043C \u0442\u043E\u043A\u0435\u043D\u044B \u043F\u043E \u0441\u043B\u043E\u044F\u043C" : "Where did the tokens go?",
      subline: ru ? "\u0427\u0442\u043E \u043F\u0440\u0438\u0448\u043B\u043E \u0438\u0437 \u043A\u044D\u0448\u0430 \u0438 \u0447\u0442\u043E \u043C\u043E\u0434\u0435\u043B\u0438 \u0441\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u043E\u0432\u0430\u043B\u0438" : "What came from cache and what the models generated"
    },
    {
      id: "growth",
      type: "growth",
      enabled: coverage.growth,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "\u0422\u0415\u041C\u041F \u0418 \u041E\u0411\u042A\u0401\u041C" : "PACE AND VOLUME",
      headline: ru ? "\u0423 \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u043C\u0435\u0441\u044F\u0446\u0430 \u0441\u0432\u043E\u0439 \u0442\u0435\u043C\u043F" : "Watch the months come into focus",
      subline: m.secondHalfSharePct === null ? ru ? "\u041E\u0431\u044A\u0451\u043C \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u043E \u043C\u0435\u0441\u044F\u0446\u0430\u043C" : "Token volume by month" : ru ? "{{secondHalfSharePct}}% \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u0440\u0438\u0448\u043B\u0438\u0441\u044C \u043D\u0430 \u043F\u043E\u0437\u0434\u043D\u0438\u0435 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u043C\u0435\u0441\u044F\u0446\u044B" : "Later active months accounted for {{secondHalfSharePct}}% of the tokens",
      callout: ru ? "\u041F\u0438\u043A\u043E\u0432\u044B\u0439 \u043C\u0435\u0441\u044F\u0446: {{peakMonthLabel}} ({{peakMonthTokensFormatted}} \u0442\u043E\u043A\u0435\u043D\u043E\u0432)" : "Peak month: {{peakMonthLabel}} ({{peakMonthTokensFormatted}} tokens)"
    },
    {
      id: "models",
      type: "models",
      enabled: coverage.models,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "\u041A\u0410\u0421\u0422 \u041C\u041E\u0414\u0415\u041B\u0415\u0419" : "CAST LIST",
      headline: ru ? "\u041A\u0442\u043E \u0431\u044B\u043B \u0432 \u0433\u043B\u0430\u0432\u043D\u043E\u0439 \u0440\u043E\u043B\u0438?" : "Who got top billing?",
      subline: m.topModelSharePct === null ? ru ? "\u0422\u043E\u043A\u0435\u043D\u044B \u0441 \u0440\u0430\u0437\u0431\u0438\u0432\u043A\u043E\u0439 \u043F\u043E \u043C\u043E\u0434\u0435\u043B\u044F\u043C" : "Token totals by entry" : ru ? "{{topModelSharePct}}% \u0432\u0441\u0435\u0445 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u043F\u0435\u0440\u0438\u043E\u0434\u0430" : "{{topModelSharePct}}% of all tokens in the period",
      callout: ru ? "\u041C\u043E\u0434\u0435\u043B\u0435\u0439 \u0432 \u043E\u0442\u0447\u0451\u0442\u0435: {{distinctModelsCount}}" : "Models in the report: {{distinctModelsCount}}"
    },
    {
      id: "rhythm",
      type: "rhythm",
      enabled: true,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "\u0420\u0410\u0411\u041E\u0427\u0418\u0419 \u0420\u0418\u0422\u041C" : "THE WORK RHYTHM",
      headline: ru ? "\u0422\u0432\u043E\u0439 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u044C \u0432 \u0442\u043E\u043A\u0435\u043D\u0430\u0445" : "A calendar drawn in tokens",
      subline: ru ? "\u0427\u0435\u043C \u044F\u0440\u0447\u0435 \u0434\u0435\u043D\u044C, \u0442\u0435\u043C \u0431\u043E\u043B\u044C\u0448\u0435 \u0442\u043E\u043A\u0435\u043D\u043E\u0432" : "Brighter days had more tokens"
    },
    {
      id: "arsenal",
      type: "arsenal",
      enabled: coverage.arsenal,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "\u0410\u0420\u0421\u0415\u041D\u0410\u041B CODEX" : "CODEX TOOLBOX",
      headline: arsenalHeadline,
      subline: stats.codexBehavior?.status === "partial" ? ru ? "\u041F\u043E \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438 Codex \xB7 \u043D\u0435\u043F\u043E\u043B\u043D\u044B\u0435 \u043D\u0430\u0431\u043B\u044E\u0434\u0435\u043D\u0438\u044F" : "Observed Codex activity \xB7 partial coverage" : ru ? "\u041F\u043E \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438 Codex" : "Observed Codex activity",
      callout: m.topToolClassesSummary ? ru ? "\u0413\u043B\u0430\u0432\u043D\u044B\u0435 \u043A\u043B\u0430\u0441\u0441\u044B: {{topToolClassesSummary}}" : "Leading classes: {{topToolClassesSummary}}" : void 0
    },
    {
      id: "spotlight",
      type: "spotlight",
      enabled: coverage.spotlight,
      durationSec: 6,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "\u041A\u0410\u0414\u0420 \u0421\u0415\u0417\u041E\u041D\u0410" : "A DAY UP CLOSE",
      headline: ru ? "{{peakDayLabel}} \u2014 \u0434\u0435\u043D\u044C \u043A\u0440\u0443\u043F\u043D\u044B\u043C \u043F\u043B\u0430\u043D\u043E\u043C" : "{{peakDayLabel}} in close-up",
      subline: ru ? "\u0421\u0435\u0441\u0441\u0438\u0439 Codex \u0437\u0430 \u0434\u0435\u043D\u044C: {{peakDaySessions}} \xB7 \u0418\u043D\u0442\u0435\u0440\u0432\u0430\u043B: {{peakDaySpanFormatted}}" : "Codex sessions: {{peakDaySessions}} \xB7 Window: {{peakDaySpanFormatted}}",
      callout: ru ? "\u0421\u043E\u0431\u044B\u0442\u0438\u0439: {{peakDayEvents}} \xB7 \u0413\u043B\u0430\u0432\u043D\u044B\u0439 \u043A\u043B\u0430\u0441\u0441 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0439: {{peakDayTopClass}}" : "Events: {{peakDayEvents}} \xB7 Leading class: {{peakDayTopClass}}"
    },
    {
      id: "persona",
      type: "persona",
      enabled: coverage.persona,
      durationSec: 7,
      posterTimeRatio: 0.78,
      eyebrow: ru ? "\u0422\u0412\u041E\u0419 \u0410\u0420\u0425\u0415\u0422\u0418\u041F" : "YOUR ARCHETYPE",
      headline: "",
      subline: ""
    },
    {
      id: "summary",
      type: "summary",
      enabled: true,
      durationSec: 8,
      posterTimeRatio: 0.65,
      eyebrow: "VIBERECAP",
      headline: "",
      subline: ""
    }
  ];
  return {
    schemaVersion: 1,
    meta: {
      yearLabel: "{{periodLabel}}",
      locale,
      generatedBy: "init-recap",
      autoStory: { id: rule.id, version: STORY_VERSION, locale }
    },
    theme: {
      preset: "vibe-dark",
      backgroundStyle: "grid"
    },
    audio: {
      mode: "custom",
      customAudioPath: "assets/default-track.m4a",
      audioStartSec: 10,
      fadeInSec: 0.6,
      fadeOutSec: 2.2,
      beatSync: true
    },
    slides,
    callback: {
      openingHook,
      closingLine
    },
    persona: {
      title: personaTitle,
      proofTemplate
    }
  };
}

// src/builder/build-html.ts
var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
var MAX_AUDIO_BYTES = 12 * 1024 * 1024;
var IMAGE_MIME_BY_EXT = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};
var AUDIO_MIME_BY_EXT = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg"
};
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
var BUNDLED_AUDIO_SPECS = [
  {
    id: "vibe-beat-1",
    label: "VibeBeat 1 \xB7 Electro Breakbeat",
    relPath: "assets/default-track.m4a",
    defaultStartSec: 10
  },
  {
    id: "vibe-beat-2",
    label: "VibeBeat 2 \xB7 Big Beat Drive",
    relPath: "assets/default-track-2.m4a",
    defaultStartSec: 18
  },
  {
    id: "vibe-beat-3",
    label: "VibeBeat 3 \xB7 Acid Synth Drive",
    relPath: "assets/default-track-3.m4a",
    defaultStartSec: 10
  }
];
function findPackageRoot() {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 4; i++) {
    if (fs.existsSync(path.join(dir, "package.json")) || fs.existsSync(path.join(dir, "prebuilt", "cli.mjs")) && fs.existsSync(path.join(dir, "assets"))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}
function bundledAudioSpec(resolved, pkgRoot) {
  return BUNDLED_AUDIO_SPECS.find(({ relPath }) => path.resolve(pkgRoot, relPath) === resolved);
}
function resolveMediaPath(filePath, pkgRoot) {
  if (path.isAbsolute(filePath)) return path.resolve(filePath);
  const pkgCandidate = path.resolve(pkgRoot, filePath);
  if (bundledAudioSpec(pkgCandidate, pkgRoot) && fs.existsSync(pkgCandidate)) return pkgCandidate;
  const cwdCandidate = path.resolve(process.cwd(), filePath);
  return fs.existsSync(cwdCandidate) ? cwdCandidate : pkgCandidate;
}
function loadBundledAudioTracks(pkgRoot) {
  const result = [];
  for (const spec of BUNDLED_AUDIO_SPECS) {
    const abs = path.resolve(pkgRoot, spec.relPath);
    if (!fs.existsSync(abs)) continue;
    const stat = fs.statSync(abs);
    if (!stat.isFile() || stat.size > MAX_AUDIO_BYTES) continue;
    const ext = path.extname(abs).toLowerCase();
    const mime = AUDIO_MIME_BY_EXT[ext];
    if (!mime) continue;
    const buf = fs.readFileSync(abs);
    result.push({
      id: spec.id,
      label: spec.label,
      dataUrl: `data:${mime};base64,${buf.toString("base64")}`,
      defaultStartSec: spec.defaultStartSec
    });
  }
  return result;
}
function readMediaAsDataUrl(resolved, allowedMimes, maxBytes, field, issues, warnings) {
  if (!fs.existsSync(resolved)) {
    issues.push({ field, message: "\u0444\u0430\u0439\u043B \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" });
    return void 0;
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    issues.push({ field, message: "path must point to a regular file" });
    return void 0;
  }
  if (stat.size > maxBytes) {
    const mb2 = (stat.size / (1024 * 1024)).toFixed(1);
    const limitMb = (maxBytes / (1024 * 1024)).toFixed(0);
    issues.push({
      field,
      message: `file size ${mb2} MB exceeds ${limitMb} MB embed limit`
    });
    return void 0;
  }
  const ext = path.extname(resolved).toLowerCase();
  const mime = allowedMimes[ext];
  if (!mime) {
    issues.push({
      field,
      message: `\u041D\u0435\u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u043C\u043E\u0435 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u0435 \u0444\u0430\u0439\u043B\u0430. \u0414\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B ${Object.keys(allowedMimes).join(", ")}.`
    });
    return void 0;
  }
  const buf = fs.readFileSync(resolved);
  const mb = (stat.size / (1024 * 1024)).toFixed(2);
  if (field === "audio.customAudioPath") {
    warnings.push(
      `\u0412\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u0438\u0439 \u0430\u0443\u0434\u0438\u043E\u0444\u0430\u0439\u043B (${mb} \u041C\u0411, base64 \u0446\u0435\u043B\u0438\u043A\u043E\u043C \u0432\u043D\u0443\u0442\u0440\u0438 HTML, \u0432\u043A\u043B\u044E\u0447\u0430\u044F \u043C\u0435\u0442\u0430\u0434\u0430\u043D\u043D\u044B\u0435).`
    );
  } else if (field === "theme.backgroundImagePath") {
    warnings.push(
      `\u0412\u0441\u0442\u0440\u0430\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u043E\u0435 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0435 (${mb} \u041C\u0411, base64 \u0446\u0435\u043B\u0438\u043A\u043E\u043C \u0432\u043D\u0443\u0442\u0440\u0438 HTML, \u0432\u043A\u043B\u044E\u0447\u0430\u044F EXIF/\u043C\u0435\u0442\u0430\u0434\u0430\u043D\u043D\u044B\u0435).`
    );
  }
  return `data:${mime};base64,${buf.toString("base64")}`;
}
function preparePublicPayload(stats, recap, blocklist) {
  const inputIssues = validateStatsAndBlocklist(stats, blocklist);
  const configIssues = validateRecapConfig(recap);
  const validationIssues = [...inputIssues, ...configIssues];
  const warnings = [];
  const privateInputs = inputIssues.length === 0 ? runRecapInputPrivacyLintGuard(recap, blocklist) : [];
  if (validationIssues.length > 0 || privateInputs.length > 0) {
    return { payload: null, validationIssues, privacyViolations: privateInputs, warnings };
  }
  const i18n = createI18n(recap.meta.locale, recap.uiLabels);
  const canonical = deriveMetrics(stats);
  const derived = deriveMetrics(stats, i18n);
  const unsupportedClaim = findUnsupportedAutoStory(recap, canonical.metrics, stats);
  if (unsupportedClaim) {
    validationIssues.push({
      field: unsupportedClaim,
      message: "\u0422\u0435\u043A\u0443\u0449\u0430\u044F \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0430\u0435\u0442 \u043E\u0441\u043D\u043E\u0432\u0430\u043D\u0438\u0435 \u0430\u0432\u0442\u043E\u0441\u0446\u0435\u043D\u0430\u0440\u0438\u044F."
    });
  }
  const { reasoningShareOfOutputPct, totalCacheReadSharePct } = derived.metrics;
  const m = {
    ...derived.metrics,
    delegationRatio: derived.metrics.delegationRatio === null ? null : i18n.number(derived.metrics.delegationRatio, { useGrouping: false }),
    reasoningShareOfOutputPct: reasoningShareOfOutputPct === null ? null : formatPercentage(reasoningShareOfOutputPct, i18n),
    totalCacheReadSharePct: totalCacheReadSharePct === null ? null : formatPercentage(totalCacheReadSharePct, i18n)
  };
  const generatedText = /* @__PURE__ */ new Map();
  const { trustedMetricKeys, metricRanges } = derived;
  const resolveText = (template, field, publicField = field, visible = true) => {
    const ranges = [];
    const issues = visible ? validationIssues : [];
    const text = resolveTemplateString(template, m, field, issues, (key, start, end) => {
      if (trustedMetricKeys.has(key)) {
        ranges.push({ start, end });
      } else {
        for (const range of metricRanges[key] ?? []) {
          ranges.push({ start: start + range.start, end: start + range.end });
        }
      }
    }, i18n);
    if (!visible && issues.length) return "";
    if (ranges.length) generatedText.set(publicField, ranges);
    return text;
  };
  const markGenerated = (field, value) => {
    generatedText.set(field, [{ start: 0, end: value.length }]);
  };
  const markMetric = (field, key) => {
    const value = m[key];
    if (typeof value !== "string") return;
    if (trustedMetricKeys.has(key)) markGenerated(field, value);
    else if (metricRanges[key]) generatedText.set(field, metricRanges[key]);
  };
  const checkLen = (val, limit, field) => {
    if (val.length > limit) {
      validationIssues.push({
        field,
        message: `resolved text length ${val.length} exceeds ${limit} chars (risk of Canvas overflow)`
      });
    }
  };
  const resolvedYearLabel = resolveText(recap.meta.yearLabel, "meta.yearLabel");
  if (resolvedYearLabel !== derived.periodLabel) {
    warnings.push(
      "meta.yearLabel \u043E\u0442\u043B\u0438\u0447\u0430\u0435\u0442\u0441\u044F \u043E\u0442 \u043F\u0435\u0440\u0438\u043E\u0434\u0430 \u0432 stats.json (\u043F\u0440\u0438 \u0441\u043C\u0435\u043D\u0435 \u043F\u0435\u0440\u0438\u043E\u0434\u0430 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 recap.json)."
    );
  }
  const resolvedSlides = [];
  const coverage = defaultCardCoverage(canonical);
  for (let i = 0; i < recap.slides.length; i++) {
    const s = recap.slides[i];
    if (!s.enabled) continue;
    const prefix = `slides[${i}]`;
    if (recap.meta.generatedBy === "init-recap" && coverage[s.type] === false) {
      validationIssues.push({
        field: `${prefix}.enabled`,
        message: "\u0414\u043B\u044F \u044D\u0442\u043E\u0439 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u0432 \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0435 \u043D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445."
      });
      continue;
    }
    const publicPrefix = `slides[${resolvedSlides.length}]`;
    const eyebrow = resolveText(s.eyebrow, `${prefix}.eyebrow`, `${publicPrefix}.eyebrow`);
    const headline = resolveText(s.headline, `${prefix}.headline`, `${publicPrefix}.headline`);
    const subline = resolveText(s.subline, `${prefix}.subline`, `${publicPrefix}.subline`);
    const callout = s.callout === void 0 ? void 0 : resolveText(s.callout, `${prefix}.callout`, `${publicPrefix}.callout`);
    checkLen(eyebrow, MAX_TEXT_LENGTH.eyebrow, `${prefix}.eyebrow`);
    checkLen(headline, MAX_TEXT_LENGTH.headline, `${prefix}.headline`);
    checkLen(subline, MAX_TEXT_LENGTH.subline, `${prefix}.subline`);
    if (callout !== void 0) {
      checkLen(callout, MAX_TEXT_LENGTH.callout, `${prefix}.callout`);
    }
    resolvedSlides.push({
      id: s.id,
      type: s.type,
      durationSec: s.durationSec,
      posterTimeRatio: s.posterTimeRatio,
      eyebrow,
      headline,
      subline,
      callout
    });
  }
  const personaSlides = resolvedSlides.filter(({ type }) => type === "persona");
  const summarySlides = resolvedSlides.filter(({ type }) => type === "summary");
  const openingHook = resolveText(recap.callback.openingHook, "callback.openingHook", "callback.openingHook", false);
  const closingLine = resolveText(
    recap.callback.closingLine,
    "callback.closingLine",
    "callback.closingLine",
    summarySlides.some(({ subline }) => !subline)
  );
  const personaTitle = resolveText(
    recap.persona.title,
    "persona.title",
    "persona.title",
    [...personaSlides, ...summarySlides].some(({ headline }) => !headline)
  );
  const personaProof = resolveText(
    recap.persona.proofTemplate,
    "persona.proofTemplate",
    "persona.proof",
    personaSlides.some(({ subline }) => !subline)
  );
  const personaTheme = recap.persona.engineeringTheme === void 0 ? void 0 : resolveText(
    recap.persona.engineeringTheme,
    "persona.engineeringTheme",
    "persona.engineeringTheme",
    personaSlides.some(({ callout }) => !callout)
  );
  checkLen(personaTitle, MAX_TEXT_LENGTH.title, "persona.title");
  checkLen(personaProof, MAX_TEXT_LENGTH.proof, "persona.proofTemplate");
  if (personaTheme !== void 0) {
    checkLen(personaTheme, MAX_TEXT_LENGTH.engineeringTheme, "persona.engineeringTheme");
  }
  checkLen(closingLine, MAX_TEXT_LENGTH.closingLine, "callback.closingLine");
  const pkgRoot = findPackageRoot();
  let backgroundImageDataUrl;
  if (recap.theme.backgroundStyle === "image" && recap.theme.backgroundImagePath) {
    backgroundImageDataUrl = readMediaAsDataUrl(
      resolveMediaPath(recap.theme.backgroundImagePath, pkgRoot),
      IMAGE_MIME_BY_EXT,
      MAX_IMAGE_BYTES,
      "theme.backgroundImagePath",
      validationIssues,
      warnings
    );
  }
  const bundledTracks = loadBundledAudioTracks(pkgRoot);
  let customAudioDataUrl;
  let defaultBundledTrackId;
  if (recap.audio.mode === "custom" && recap.audio.customAudioPath) {
    const resolved = resolveMediaPath(recap.audio.customAudioPath, pkgRoot);
    const spec = bundledAudioSpec(resolved, pkgRoot);
    if (spec && bundledTracks.some(({ id }) => id === spec.id)) {
      defaultBundledTrackId = spec.id;
    } else {
      customAudioDataUrl = readMediaAsDataUrl(
        resolved,
        AUDIO_MIME_BY_EXT,
        MAX_AUDIO_BYTES,
        "audio.customAudioPath",
        validationIssues,
        warnings
      );
    }
  }
  if (validationIssues.length > 0) {
    return { payload: null, validationIssues, privacyViolations: [], warnings };
  }
  const observed = stats.codexBehavior;
  let codexBehavior2 = null;
  if (observed?.status === "disabled" || observed?.status === "unavailable") {
    codexBehavior2 = { source: observed.source, status: observed.status };
  } else if (observed && m.totalToolCalls !== null && observed.humanPromptsCount !== null && m.compactionsCount !== null && observed.signatureSessions !== null) {
    const { signaturePairFrom, signaturePairTo } = observed;
    codexBehavior2 = {
      source: observed.source,
      status: observed.status,
      label: m.behaviorLabel,
      observedSessions: observed.observedSessions,
      totalToolCalls: m.totalToolCalls,
      humanPromptsCount: observed.humanPromptsCount,
      delegationRatio: derived.metrics.delegationRatio,
      compactionsCount: m.compactionsCount,
      topToolClassesSummary: m.topToolClassesSummary,
      hourlyStarts24: observed.hourlyStarts24,
      peakWindowLabel: m.peakWindowLabel,
      firstMoveClass: observed.firstMoveClass,
      signaturePair: signaturePairFrom && signaturePairTo ? [signaturePairFrom, signaturePairTo] : null,
      signatureSessions: observed.signatureSessions,
      totalMcpCalls: m.totalMcpCalls ?? 0,
      topMcpServers: observed.topMcpServers.slice(0, 3),
      topSkills: observed.topSkills.slice(0, 3),
      toolClassCounts: observed.toolClassCounts,
      peakDay: derived.peakDay
    };
  }
  const payload = {
    schemaVersion: 1,
    meta: {
      yearLabel: resolvedYearLabel,
      locale: recap.meta.locale
    },
    uiLabels: recap.uiLabels,
    period: {
      mode: stats.period.mode,
      year: stats.period.year,
      label: derived.periodLabel,
      startDate: stats.period.startDate,
      endDate: stats.period.endDate,
      spanDays: stats.period.spanDays,
      shortHistory: stats.period.shortHistory,
      empty: stats.period.empty
    },
    theme: {
      preset: recap.theme.preset,
      accent: recap.theme.accent,
      bgStart: recap.theme.bgStart,
      bgEnd: recap.theme.bgEnd,
      backgroundStyle: recap.theme.backgroundStyle,
      backgroundImageDataUrl
    },
    audio: {
      mode: recap.audio.mode,
      customAudioDataUrl,
      bundledTracks: bundledTracks.length > 0 ? bundledTracks : void 0,
      defaultBundledTrackId,
      audioStartSec: recap.audio.audioStartSec,
      fadeInSec: recap.audio.fadeInSec,
      fadeOutSec: recap.audio.fadeOutSec,
      beatSync: recap.audio.beatSync
    },
    slides: resolvedSlides,
    callback: {
      openingHook,
      closingLine
    },
    persona: {
      title: personaTitle,
      proof: personaProof,
      engineeringTheme: personaTheme
    },
    stats: {
      usageLabel: derived.usageLabel,
      reportedSessionsLabel: derived.reportedSessionsLabel,
      activeDays: stats.usage.activeDays,
      reportedSessions: stats.usage.reportedSessions,
      totalTokens: stats.usage.totalTokens,
      inputTokens: stats.usage.inputTokens,
      outputTokens: stats.usage.outputTokens,
      cacheCreationTokens: stats.usage.cacheCreationTokens,
      cacheReadTokens: stats.usage.cacheReadTokens,
      breakdownInconsistent: stats.usage.breakdownInconsistent,
      cacheHitRatePct: stats.usage.cacheHitRatePct,
      reasoningOutputTokens: stats.usage.reasoningOutputTokens,
      longestStreakDays: stats.usage.longestStreakDays,
      topModel: m.topModel,
      topModelTokens: m.topModelTokens ?? 0,
      topModelSharePct: m.topModelSharePct,
      distinctModelsCount: m.distinctModelsCount,
      topEngineeringTopicsSummary: m.topEngineeringTopicsSummary,
      modelAttributionStatus: stats.usage.modelAttributionStatus,
      unattributedModelTokens: stats.usage.unattributedModelTokens,
      dailyActivity: stats.usage.days,
      modelsBreakdown: derived.modelsBreakdown,
      quarterlyModels: derived.quarterlyModels,
      monthlyActivity: derived.monthlyActivity,
      intensityProgress: derived.intensityProgress,
      agentsBreakdown: derived.agentsBreakdown,
      codexBehavior: codexBehavior2,
      seedHash: stats.seedHash
    }
  };
  markMetric("stats.usageLabel", "usageLabel");
  markMetric("stats.reportedSessionsLabel", "reportedSessionsLabel");
  markMetric("stats.topEngineeringTopicsSummary", "topEngineeringTopicsSummary");
  if (codexBehavior2?.status === "complete" || codexBehavior2?.status === "partial") {
    markMetric("stats.codexBehavior.label", "behaviorLabel");
    markMetric("stats.codexBehavior.peakWindowLabel", "peakWindowLabel");
    markMetric("stats.codexBehavior.topToolClassesSummary", "topToolClassesSummary");
    markMetric("stats.codexBehavior.peakDay.spanFormatted", "peakDaySpanFormatted");
  }
  derived.monthlyActivity.forEach(({ label }, index) => markGenerated(`stats.monthlyActivity[${index}].label`, label));
  derived.quarterLabels.forEach(({ ranges }, index) => {
    generatedText.set(`stats.quarterlyModels[${index}].label`, ranges);
  });
  const progress = derived.intensityProgress;
  if (progress) {
    markGenerated("stats.intensityProgress.earlyPeriodLabel", progress.earlyPeriodLabel);
    markGenerated("stats.intensityProgress.recentPeriodLabel", progress.recentPeriodLabel);
    markGenerated("stats.intensityProgress.peakMonthLabel", progress.peakMonthLabel);
  }
  if (derived.peakDay) markGenerated("stats.codexBehavior.peakDay.label", derived.peakDay.label);
  const privacyViolations = runPrivacyLintGuard(payload, blocklist, generatedText);
  if (privacyViolations.length > 0) {
    return { payload: null, validationIssues: [], privacyViolations, warnings };
  }
  return { payload, validationIssues: [], privacyViolations: [], warnings };
}
function escapeInlineJson(json) {
  return json.replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function escapeInlineScript(js) {
  return js.replace(/<\/script/gi, "<\\/script");
}
async function loadPlayerBrowserBundle(repoRoot) {
  const prebuiltPath = path.join(repoRoot, "prebuilt", "player.js");
  if (process.env.RECAP_DEV_REBUILD !== "1" && fs.existsSync(prebuiltPath)) {
    const prebuilt = fs.readFileSync(prebuiltPath, "utf8");
    if (prebuilt.trim().length > 0) {
      return prebuilt;
    }
  }
  const esbuildPkg = "esbuild";
  let esbuildMod;
  try {
    esbuildMod = await import(esbuildPkg);
  } catch {
    throw new Error(
      "\u041D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u043F\u0440\u0435\u0434\u0441\u043E\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u0431\u0430\u043D\u0434\u043B \u043F\u043B\u0435\u0435\u0440\u0430 \u0438 \u043D\u0435 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D esbuild. \u0412\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u0435 npm run build:prebuilt."
    );
  }
  const playerEntry = path.join(repoRoot, "src", "player", "main.ts");
  const built = await esbuildMod.build({
    entryPoints: [playerEntry],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: ["chrome120", "edge120", "safari17"],
    minify: true,
    sourcemap: false
  });
  const jsCode = built.outputFiles?.[0]?.text;
  if (!jsCode) {
    throw new Error("esbuild produced empty browser bundle");
  }
  return jsCode;
}
async function buildStandaloneHtml(options) {
  const jsCode = await loadPlayerBrowserBundle(options.repoRoot);
  const safePayloadJson = escapeInlineJson(JSON.stringify(options.payload));
  const safeJs = escapeInlineScript(jsCode);
  const i18n = getPayloadI18n(options.payload);
  const ui = (key, params) => escapeHtml(i18n.t(key, params));
  const safeTitleHtml = ui("player.title", { period: options.payload.meta.yearLabel });
  const duration = options.payload.slides.reduce((sum, slide) => sum + slide.durationSec, 0);
  const muted = options.payload.audio.mode === "mute";
  const html = `<!DOCTYPE html>
<!-- VibeRecap (MIT License, https://github.com/Badmoonz/VibeRecap) \xB7 bundles mp4-muxer (MIT License) -->
<html lang="${escapeHtml(i18n.locale)}" dir="${i18n.direction}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${safeTitleHtml}</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #070b0f;
      --panel: #101720;
      --panel-border: rgba(255, 255, 255, 0.11);
      --text: #f3f7fa;
      --muted: #93a4b8;
      --accent: #00e676;
      --accent-soft: rgba(0, 230, 118, 0.16);
      --danger: #ff5c7a;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background: radial-gradient(circle at 20% 0%, #102027 0%, #070b0f 65%);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans CJK JP", "Yu Gothic", "Hiragino Sans", Arial, sans-serif;
    }
    .app {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 28px;
      min-height: 100vh;
      padding: 20px;
    }
    .stage-wrap {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }
    .phone-frame {
      position: relative;
      width: min(410px, calc((100vh - 70px) * 9 / 16), calc(100vw - 32px));
      aspect-ratio: 9 / 16;
      border-radius: 26px;
      overflow: hidden;
      background: #05080b;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.14);
      user-select: none;
      -webkit-user-select: none;
      touch-action: manipulation;
    }
    #recap-canvas {
      width: 100%;
      height: 100%;
      display: block;
      cursor: pointer;
    }
    .story-bars {
      position: absolute;
      top: 12px;
      left: 14px;
      right: 14px;
      display: flex;
      gap: 5px;
      pointer-events: none;
      z-index: 4;
    }
    .story-bar {
      flex: 1;
      height: 3px;
      border-radius: 99px;
      background: rgba(255, 255, 255, 0.24);
      overflow: hidden;
    }
    .story-bar-fill {
      width: 0%;
      height: 100%;
      background: #ffffff;
      border-radius: 99px;
    }
    .panel {
      width: min(360px, 100vw - 32px);
      background: var(--panel);
      border: 1px solid var(--panel-border);
      border-radius: 20px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    .panel h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .panel .subtitle {
      margin: 4px 0 0;
      font-size: 13px;
      color: var(--muted);
      line-height: 1.4;
    }
    .section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--panel-border);
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .row {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    button {
      appearance: none;
      border: 1px solid var(--panel-border);
      background: rgba(255, 255, 255, 0.06);
      color: var(--text);
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      padding: 10px 13px;
      border-radius: 12px;
      cursor: pointer;
      transition: background 0.15s ease, transform 0.1s ease, border-color 0.15s ease;
    }
    button:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.24);
    }
    button:active:not(:disabled) { transform: scale(0.98); }
    button:disabled { opacity: 0.45; cursor: not-allowed; }
    button.primary {
      background: var(--accent);
      color: #05130b;
      border-color: transparent;
      width: 100%;
    }
    button.primary:hover:not(:disabled) {
      background: #27f28e;
    }
    button.danger {
      background: rgba(255, 92, 122, 0.18);
      color: #ff99ac;
      border-color: rgba(255, 92, 122, 0.4);
    }
    .pill-group {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .pill-group button {
      padding: 6px 10px;
      font-size: 12px;
      flex: 1;
    }
    .pill-group button.active {
      background: var(--accent-soft);
      border-color: var(--accent);
      color: #d9ffe9;
    }
    select.track-select {
      width: 100%;
      appearance: none;
      background: rgba(255, 255, 255, 0.06);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 9px 32px 9px 12px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      outline: none;
      background-image: linear-gradient(45deg, transparent 50%, var(--muted) 50%), linear-gradient(135deg, var(--muted) 50%, transparent 50%);
      background-position: calc(100% - 16px) 50%, calc(100% - 11px) 50%;
      background-size: 5px 5px, 5px 5px;
      background-repeat: no-repeat;
    }
    html[dir="rtl"] select.track-select {
      padding: 9px 12px 9px 32px;
      background-position: 11px 50%, 16px 50%;
    }
    select.track-select:hover, select.track-select:focus {
      border-color: var(--accent);
    }
    select.track-select option {
      background: #101620;
      color: var(--text);
    }
    .slider-row {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .slider-row input[type="range"] {
      flex: 1;
      accent-color: var(--accent);
    }
    .status-box {
      font-size: 12px;
      line-height: 1.45;
      color: var(--muted);
      background: rgba(255, 255, 255, 0.04);
      border-radius: 10px;
      padding: 9px 11px;
      min-height: 36px;
      word-break: break-word;
    }
    .status-box strong { color: var(--text); }
    .progress-track {
      width: 100%;
      height: 6px;
      border-radius: 99px;
      background: rgba(255, 255, 255, 0.1);
      overflow: hidden;
      display: none;
    }
    .progress-track.visible { display: block; }
    .progress-fill {
      height: 100%;
      width: 0%;
      background: var(--accent);
      transition: width 0.08s linear;
    }
    .hint {
      font-size: 11px;
      color: var(--muted);
      line-height: 1.4;
    }
    @media (max-width: 860px) {
      .app { flex-direction: column; padding: 14px 10px 32px; gap: 16px; }
      .phone-frame { width: min(390px, calc(100vw - 24px)); }
    }
  </style>
</head>
<body>
  <div class="app">
    <div class="stage-wrap">
      <div class="phone-frame" id="phone-frame">
        <div class="story-bars" id="story-bars" aria-hidden="true"></div>
        <canvas id="recap-canvas" width="1080" height="1920" aria-label="${ui("player.canvas")}"></canvas>
      </div>
    </div>

    <aside class="panel">
      <div>
        <h1 id="panel-title">${safeTitleHtml}</h1>
        <p class="subtitle" id="panel-subtitle">${ui("player.subtitle")}</p>
      </div>

      <div class="section">
        <div class="section-title">${ui("player.section.playback")}</div>
        <div class="row">
          <button id="btn-prev" title="${ui("player.controls.previous")}" aria-label="${ui("player.controls.previous")}">${i18n.direction === "rtl" ? "\u2192" : "\u2190"}</button>
          <button id="btn-play" style="flex:1">${ui("player.controls.pause")}</button>
          <button id="btn-next" title="${ui("player.controls.next")}" aria-label="${ui("player.controls.next")}">${i18n.direction === "rtl" ? "\u2190" : "\u2192"}</button>
          <button id="btn-restart" title="${ui("player.controls.restart")}" aria-label="${ui("player.controls.restart")}">\u21BA</button>
        </div>
        <div class="hint" id="slide-counter">${ui("player.controls.slideCounter", {
    current: i18n.number(Math.min(1, options.payload.slides.length)),
    total: i18n.number(options.payload.slides.length),
    elapsed: formatPlayerClock(0, i18n),
    duration: formatPlayerClock(duration, i18n)
  })}</div>
      </div>

      <div class="section">
        <div class="section-title">${ui("player.section.theme")}</div>
        <div class="pill-group" id="theme-pills"></div>
      </div>

      <div class="section">
        <div class="section-title">${ui("player.section.audio")}</div>
        <select id="select-audio-track" class="track-select" aria-label="${ui("player.audio.trackPicker")}"></select>
        <div class="row">
          <button id="btn-mute" aria-pressed="${muted}">${ui(muted ? "player.audio.muteOff" : "player.audio.muteOn")}</button>
          <button id="btn-pick-audio" style="flex:1">${ui("player.audio.pickCustom")}</button>
          <input id="input-audio" type="file" accept="audio/*" aria-label="${ui("player.audio.pickCustom")}" hidden />
        </div>
        <div class="slider-row" id="audio-start-row" style="display:none">
          <span>${ui("player.audio.start")}</span>
          <input id="input-audio-start" type="range" min="0" max="180" step="1" value="0" aria-label="${ui("player.audio.startAt")}" />
          <span id="audio-start-val">${ui("player.audio.seconds", { count: i18n.number(0) })}</span>
        </div>
        <div class="hint" id="audio-info">${ui("player.audio.loading")}</div>
      </div>

      <div class="section">
        <div class="section-title">${ui("player.section.export")}</div>
        <button id="btn-export-video" class="primary">${ui("player.export.downloadMp4")}</button>
        <div class="row" id="export-cancel-row" style="display:none">
          <button id="btn-cancel-export" class="danger" style="width:100%">${ui("player.export.cancel")}</button>
        </div>
        <div class="progress-track" id="export-progress-track" role="progressbar" aria-label="${ui("player.export.progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="progress-fill" id="export-progress-fill"></div>
        </div>
        <div class="row">
          <button id="btn-export-png" style="flex:1">${ui("player.export.currentPng")}</button>
          <button id="btn-export-zip" style="flex:1">${ui("player.export.allZip")}</button>
        </div>
        <div class="status-box" id="export-status" role="status">${ui("player.export.ready")}</div>
      </div>
    </aside>
  </div>

  <script id="recap-payload" type="application/json">${safePayloadJson}</script>
  <script>${safeJs}</script>
</body>
</html>
`;
  fs.mkdirSync(path.dirname(options.outHtmlPath), { recursive: true });
  fs.writeFileSync(options.outHtmlPath, html, "utf8");
  return { outHtmlPath: options.outHtmlPath, bytes: Buffer.byteLength(html, "utf8") };
}

// src/parser/index.ts
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs2 from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path2 from "node:path";
import { createInterface } from "node:readline";
var CliError = class extends Error {
  constructor(message, exitCode = 2) {
    super(message);
    this.exitCode = exitCode;
  }
  exitCode;
};
function parseFlags(argv, valueFlags, repeatableFlags = [], switches = []) {
  if (argv.some((arg) => arg === "--exclude-cwd" || arg.startsWith("--exclude-cwd="))) {
    throw new CliError("\u0424\u043B\u0430\u0433 --exclude-cwd \u0443\u0434\u0430\u043B\u0451\u043D. VibeRecap \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u0438\u0441\u043A\u043B\u044E\u0447\u0430\u0435\u0442 \u043F\u0440\u043E\u0435\u043A\u0442\u044B \u043F\u0440\u0438 \u0441\u043A\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0438.");
  }
  const flags = /* @__PURE__ */ new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) throw new CliError("\u041F\u043E\u0437\u0438\u0446\u0438\u043E\u043D\u043D\u044B\u0435 \u0430\u0440\u0433\u0443\u043C\u0435\u043D\u0442\u044B \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u044E\u0442\u0441\u044F.");
    const separator = token.indexOf("=");
    const name = token.slice(2, separator === -1 ? void 0 : separator);
    const isSwitch = switches.includes(name);
    if (!isSwitch && !valueFlags.includes(name)) {
      throw new CliError("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0444\u043B\u0430\u0433. \u0421\u043F\u0438\u0441\u043E\u043A \u0444\u043B\u0430\u0433\u043E\u0432 \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0447\u0435\u0440\u0435\u0437 --help.");
    }
    if (flags.has(name) && !repeatableFlags.includes(name)) {
      throw new CliError(`\u0424\u043B\u0430\u0433 --${name} \u043C\u043E\u0436\u043D\u043E \u0443\u043A\u0430\u0437\u0430\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u043E\u0434\u0438\u043D \u0440\u0430\u0437.`);
    }
    if (isSwitch) {
      if (separator !== -1) throw new CliError(`\u0424\u043B\u0430\u0433 --${name} \u043D\u0435 \u043F\u0440\u0438\u043D\u0438\u043C\u0430\u0435\u0442 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435.`);
      flags.set(name, []);
      continue;
    }
    const value = separator === -1 ? argv[++index] : token.slice(separator + 1);
    if (!value?.trim() || separator === -1 && value.startsWith("--")) {
      throw new CliError(`\u0414\u043B\u044F \u0444\u043B\u0430\u0433\u0430 --${name} \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435.`);
    }
    const values = flags.get(name) ?? [];
    values.push(value);
    flags.set(name, values);
  }
  return flags;
}
var CODEX_LOG_SUBDIRS = ["sessions", "archived_sessions"];
var ROOT_FLAGS = ["codex-home", "sessions-dir", "extra-sessions-dir"];
function isDirectory(file) {
  return fs2.statSync(file, { throwIfNoEntry: false })?.isDirectory() ?? false;
}
function resolveRoot(value, flag) {
  if (value.includes(",")) throw new CliError(`\u041F\u0443\u0442\u044C \u0434\u043B\u044F --${flag} \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u0437\u0430\u043F\u044F\u0442\u0443\u044E.`);
  if (value !== value.trim()) throw new CliError(`\u041F\u0443\u0442\u044C \u0434\u043B\u044F --${flag} \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u043D\u0430\u0447\u0438\u043D\u0430\u0442\u044C\u0441\u044F \u0438\u043B\u0438 \u0437\u0430\u043A\u0430\u043D\u0447\u0438\u0432\u0430\u0442\u044C\u0441\u044F \u043F\u0440\u043E\u0431\u0435\u043B\u043E\u043C.`);
  let resolved;
  try {
    resolved = fs2.realpathSync(value);
    if (!isDirectory(resolved)) throw new Error();
    fs2.accessSync(resolved, fs2.constants.R_OK | fs2.constants.X_OK);
    if (flag !== "codex-home" && CODEX_LOG_SUBDIRS.some(
      (name) => isDirectory(path2.join(resolved, name))
    )) {
      throw new CliError(`\u0414\u043B\u044F --${flag} \u043D\u0443\u0436\u0435\u043D \u043A\u0430\u0442\u0430\u043B\u043E\u0433 \u0436\u0443\u0440\u043D\u0430\u043B\u043E\u0432. \u0414\u043B\u044F \u0434\u043E\u043C\u0430\u0448\u043D\u0435\u0433\u043E \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 Codex \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 --codex-home.`);
    }
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError(`\u0414\u043B\u044F --${flag} \u0443\u043A\u0430\u0436\u0438\u0442\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0439 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0439 \u043A\u0430\u0442\u0430\u043B\u043E\u0433.`);
  }
  if (resolved.includes(",")) throw new CliError(`\u041A\u0430\u043D\u043E\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043F\u0443\u0442\u044C \u0434\u043B\u044F --${flag} \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u0437\u0430\u043F\u044F\u0442\u0443\u044E.`);
  if (resolved !== resolved.trim()) {
    throw new CliError(`\u041A\u0430\u043D\u043E\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043F\u0443\u0442\u044C \u0434\u043B\u044F --${flag} \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u043D\u0430\u0447\u0438\u043D\u0430\u0442\u044C\u0441\u044F \u0438\u043B\u0438 \u0437\u0430\u043A\u0430\u043D\u0447\u0438\u0432\u0430\u0442\u044C\u0441\u044F \u043F\u0440\u043E\u0431\u0435\u043B\u043E\u043C.`);
  }
  return resolved;
}
function inheritedHomes(env) {
  const userHome = env.HOME || env.USERPROFILE || (env.HOMEDRIVE && env.HOMEPATH ? env.HOMEDRIVE + env.HOMEPATH : os.homedir());
  const configured = (env.CODEX_HOME ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
  const homes = configured.length ? configured : [path2.join(userHome, ".codex")];
  const resolved = /* @__PURE__ */ new Set();
  for (const home of homes) {
    const directory = home === "~" || home.startsWith("~/") ? path2.join(userHome, home.slice(2)) : home;
    try {
      const canonical = fs2.realpathSync(directory);
      if (isDirectory(canonical)) resolved.add(canonical);
    } catch {
    }
  }
  return [...resolved];
}
function homeScanRoots(home) {
  const children = CODEX_LOG_SUBDIRS.flatMap((name) => {
    const candidate = path2.join(home, name);
    try {
      return isDirectory(candidate) ? [fs2.realpathSync(candidate)] : [];
    } catch {
      return [];
    }
  });
  return children.length ? children : [home];
}
function containsDirectory(parent, child) {
  const relative = path2.relative(parent, child);
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path2.sep}`) && !path2.isAbsolute(relative);
}
function areSplitHomeRoots(first, second) {
  const names = [path2.basename(first), path2.basename(second)];
  return path2.dirname(first) === path2.dirname(second) && names.includes("sessions") && names.includes("archived_sessions");
}
function validateRoots(flags, env) {
  if (flags.has("codex-home") && flags.has("sessions-dir")) {
    throw new CliError("\u0424\u043B\u0430\u0433\u0438 --codex-home \u0438 --sessions-dir \u043D\u0435\u0441\u043E\u0432\u043C\u0435\u0441\u0442\u0438\u043C\u044B.");
  }
  const homes = [...new Set(flags.get("codex-home")?.map((value) => resolveRoot(value, "codex-home")))];
  const sessions = [...new Set(flags.get("sessions-dir")?.map((value) => resolveRoot(value, "sessions-dir")))];
  const requestedExtras = [...new Set(flags.get("extra-sessions-dir")?.map(
    (value) => resolveRoot(value, "extra-sessions-dir")
  ))];
  const selectedHomes = homes.length || sessions.length || !requestedExtras.length ? homes : inheritedHomes(env);
  const baseRoots = /* @__PURE__ */ new Set([...selectedHomes, ...sessions]);
  const extras = requestedExtras.filter((root) => !baseRoots.has(root));
  const roots = [
    ...selectedHomes.map((root) => ({ root, direct: false, scanRoots: homeScanRoots(root) })),
    ...[...sessions, ...extras].map((root) => ({ root, direct: true, scanRoots: [root] }))
  ];
  for (let index = 0; index < roots.length; index += 1) {
    const first = roots[index];
    for (const second of roots.slice(index + 1)) {
      if (containsDirectory(first.root, second.root) || containsDirectory(second.root, first.root) || first.direct && second.direct && areSplitHomeRoots(first.root, second.root) || first.scanRoots.some((a) => second.scanRoots.some(
        (b) => a === b || containsDirectory(a, b) || containsDirectory(b, a)
      ))) {
        throw new CliError("\u041A\u0430\u0442\u0430\u043B\u043E\u0433\u0438 Codex \u043F\u0435\u0440\u0435\u0441\u0435\u043A\u0430\u044E\u0442\u0441\u044F. \u0414\u043B\u044F sessions \u0438 archived_sessions \u043E\u0434\u043D\u043E\u0433\u043E \u0434\u043E\u043C\u0430 \u043F\u0435\u0440\u0435\u0434\u0430\u0439\u0442\u0435 \u043E\u0431\u0449\u0438\u0439 \u0440\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u0447\u0435\u0440\u0435\u0437 --codex-home.");
      }
    }
  }
  return [
    ...homes.flatMap((root) => ["--codex-home", root]),
    ...sessions.flatMap((root) => ["--sessions-dir", root]),
    ...extras.flatMap((root) => ["--extra-sessions-dir", root])
  ];
}
function parseScannerArgs(argv, env = process.env, defaultSource = "codex") {
  const flags = parseFlags(
    argv,
    ["source", "period", "timezone", "now", "output-dir", ...ROOT_FLAGS],
    ["source", ...ROOT_FLAGS],
    ["no-enrich", "force-unlock"]
  );
  const sources = [...new Set((flags.get("source") ?? [defaultSource]).flatMap(
    (value) => value.split(",").map((source2) => source2.trim())
  ))];
  if (sources.some((source2) => source2 !== "all" && !SOURCE_IDS.some((id) => id === source2)) || sources.includes("all") && sources.length > 1) {
    throw new CliError(`\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 --source. \u0423\u043A\u0430\u0436\u0438\u0442\u0435 all \u0438\u043B\u0438 \u0438\u0434\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0440\u044B \u0447\u0435\u0440\u0435\u0437 \u0437\u0430\u043F\u044F\u0442\u0443\u044E: ${SOURCE_IDS.join(", ")}.`);
  }
  if (ROOT_FLAGS.some((flag) => flags.has(flag)) && !sources.includes("codex") && !sources.includes("all")) {
    throw new CliError("\u0424\u043B\u0430\u0433\u0438 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u043E\u0432 Codex \u0442\u0440\u0435\u0431\u0443\u044E\u0442 --source codex \u0438\u043B\u0438 all.");
  }
  const period2 = flags.get("period")?.[0] ?? "auto";
  if (!/^(?:auto|last-365d|all|[0-9]{4})$/.test(period2) || period2 === "0000") {
    throw new CliError("\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 --period. \u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 auto, YYYY, last-365d \u0438\u043B\u0438 all.");
  }
  const timezone2 = flags.get("timezone")?.[0];
  if (timezone2 !== void 0 && !isIanaTimezone(timezone2)) {
    throw new CliError("\u0414\u043B\u044F --timezone \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0447\u0430\u0441\u043E\u0432\u043E\u0439 \u043F\u043E\u044F\u0441 IANA, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 Europe/Moscow.");
  }
  const now = flags.get("now")?.[0];
  if (now !== void 0 && !isRfc3339(now)) {
    throw new CliError("\u0414\u043B\u044F --now \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0434\u0430\u0442\u0430 \u0438 \u0432\u0440\u0435\u043C\u044F RFC3339 \u0441 \u0447\u0430\u0441\u043E\u0432\u044B\u043C \u043F\u043E\u044F\u0441\u043E\u043C.");
  }
  return {
    outputDir: flags.get("output-dir")?.[0],
    forceUnlock: flags.has("force-unlock"),
    scannerArgs: [
      "--source",
      sources.join(","),
      "--period",
      period2,
      ...timezone2 === void 0 ? [] : ["--timezone", timezone2],
      ...now === void 0 ? [] : ["--now", now],
      ...validateRoots(flags, env),
      ...flags.has("no-enrich") ? ["--no-enrich"] : []
    ]
  };
}
var SCANNER_PACKAGE_BY_PLATFORM = {
  "darwin-arm64": {
    pkg: "@badmoonz/viberecap-scanner-darwin-arm64",
    bin: "bin/viberecap-scanner",
    os: "darwin",
    cpu: "arm64",
    targetTriple: "aarch64-apple-darwin"
  },
  "darwin-x64": {
    pkg: "@badmoonz/viberecap-scanner-darwin-x64",
    bin: "bin/viberecap-scanner",
    os: "darwin",
    cpu: "x64",
    targetTriple: "x86_64-apple-darwin"
  },
  "linux-x64": {
    pkg: "@badmoonz/viberecap-scanner-linux-x64-gnu",
    bin: "bin/viberecap-scanner",
    os: "linux",
    cpu: "x64",
    libc: "glibc",
    targetTriple: "x86_64-unknown-linux-gnu"
  },
  "linux-arm64": {
    pkg: "@badmoonz/viberecap-scanner-linux-arm64-gnu",
    bin: "bin/viberecap-scanner",
    os: "linux",
    cpu: "arm64",
    libc: "glibc",
    targetTriple: "aarch64-unknown-linux-gnu"
  },
  "win32-x64": {
    pkg: "@badmoonz/viberecap-scanner-win32-x64-msvc",
    bin: "bin/viberecap-scanner.exe",
    os: "win32",
    cpu: "x64",
    targetTriple: "x86_64-pc-windows-msvc"
  }
};
function isExecutable(file) {
  try {
    fs2.accessSync(file, fs2.constants.X_OK);
    return fs2.statSync(file).isFile();
  } catch {
    return false;
  }
}
function isLinuxMusl() {
  if (process.platform !== "linux") return false;
  try {
    const report = process.report?.getReport?.();
    return report?.header !== void 0 && !report.header.glibcVersionRuntime;
  } catch {
    return false;
  }
}
function resolveOptionalScannerBin(repoRoot, spec) {
  try {
    const requireFromRoot = createRequire(path2.join(repoRoot, "package.json"));
    const resolved = requireFromRoot.resolve(`${spec.pkg}/${spec.bin}`);
    return isExecutable(resolved) ? resolved : void 0;
  } catch {
    return void 0;
  }
}
function resolveScannerBin(repoRoot, env = process.env, platform = process.platform, arch = process.arch) {
  const override = env.VIBERECAP_SCANNER_BIN;
  if (override !== void 0) {
    if (override.trim() && isExecutable(path2.resolve(override))) return path2.resolve(override);
    throw new CliError("VIBERECAP_SCANNER_BIN \u0434\u043E\u043B\u0436\u0435\u043D \u0443\u043A\u0430\u0437\u044B\u0432\u0430\u0442\u044C \u043D\u0430 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0439 \u0438\u0441\u043F\u043E\u043B\u043D\u044F\u0435\u043C\u044B\u0439 \u0444\u0430\u0439\u043B.", 1);
  }
  const key = `${platform}-${arch}`;
  const spec = SCANNER_PACKAGE_BY_PLATFORM[key];
  const suffix = platform === "win32" ? ".exe" : "";
  const optionalBinary = spec ? resolveOptionalScannerBin(repoRoot, spec) : void 0;
  const binary = optionalBinary ?? [
    path2.join(repoRoot, "prebuilt", "bin", `viberecap-scanner-${platform}-${arch}${suffix}`),
    path2.join(repoRoot, "scanner", "target", "release", `viberecap-scanner${suffix}`),
    path2.join(repoRoot, "scanner", "target", "debug", `viberecap-scanner${suffix}`)
  ].find(isExecutable);
  if (!binary) {
    const sourceDocs = "https://github.com/Badmoonz/VibeRecap#build-from-source";
    if (!spec) {
      throw new CliError(
        `Prebuilt viberecap-scanner is not published for ${key}. Build from source (npm run build:scanner) or set VIBERECAP_SCANNER_BIN. See ${sourceDocs}`,
        1
      );
    }
    if (platform === "linux" && isLinuxMusl()) {
      throw new CliError(
        `Prebuilt Linux scanner (${spec.pkg}) requires glibc (musl/Alpine is not supported yet). Build from source (npm run build:scanner) or set VIBERECAP_SCANNER_BIN. See ${sourceDocs}`,
        1
      );
    }
    throw new CliError(
      `\u041D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D viberecap-scanner (${spec.pkg}). \u0415\u0441\u043B\u0438 \u0441\u0442\u0430\u0432\u0438\u043B\u0438 \u0441 --omit=optional, \u043F\u0435\u0440\u0435\u0443\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0435 \u0431\u0435\u0437 \u044D\u0442\u043E\u0433\u043E \u0444\u043B\u0430\u0433\u0430, \u043B\u0438\u0431\u043E \u0441\u043E\u0431\u0435\u0440\u0438\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 npm run build:scanner / \u0437\u0430\u0434\u0430\u0439\u0442\u0435 VIBERECAP_SCANNER_BIN. \u041F\u043E\u0434\u0440\u043E\u0431\u043D\u0435\u0435: ${sourceDocs}`,
      1
    );
  }
  return binary;
}
var SCANNER_DIAGNOSTICS = /* @__PURE__ */ new Map([
  ["VIBERECAP_ERR:invalid_args", { exitCode: 2, message: "\u0421\u043A\u0430\u043D\u0435\u0440 \u043E\u0442\u043A\u043B\u043E\u043D\u0438\u043B \u0430\u0440\u0433\u0443\u043C\u0435\u043D\u0442\u044B. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B \u043A\u043E\u043C\u0430\u043D\u0434\u044B." }],
  ["VIBERECAP_ERR:invalid_path", { exitCode: 2, message: "\u0421\u043A\u0430\u043D\u0435\u0440 \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u044B\u0439 \u043A\u0430\u0442\u0430\u043B\u043E\u0433 Codex." }],
  ["VIBERECAP_ERR:source_read_failed", { exitCode: 1, message: "\u0421\u043A\u0430\u043D\u0435\u0440 \u043D\u0435 \u0441\u043C\u043E\u0433 \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0434\u0430\u043D\u043D\u044B\u0435 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0445 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u0432." }],
  ["VIBERECAP_ERR:safe_int_overflow", { exitCode: 1, message: "\u0417\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u0432 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0435 \u043F\u0440\u0435\u0432\u044B\u0448\u0430\u0435\u0442 \u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0434\u0438\u0430\u043F\u0430\u0437\u043E\u043D \u0446\u0435\u043B\u044B\u0445 \u0447\u0438\u0441\u0435\u043B." }],
  ["VIBERECAP_ERR:internal", { exitCode: 1, message: "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u044F\u044F \u043E\u0448\u0438\u0431\u043A\u0430 viberecap-scanner." }]
]);
async function runScanner(repoRoot, scannerArgs, env = process.env) {
  const binary = resolveScannerBin(repoRoot, env);
  const stdout = await new Promise((resolve, reject) => {
    const child = spawn(binary, scannerArgs, { env: { ...env }, stdio: ["ignore", "pipe", "pipe"] });
    const chunks = [];
    const diagnosticMessages = /* @__PURE__ */ new Map();
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    createInterface({ input: child.stderr, crlfDelay: Infinity }).on("line", (line) => {
      const diagnostic = SCANNER_DIAGNOSTICS.get(line);
      if (diagnostic) diagnosticMessages.set(diagnostic.exitCode, diagnostic.message);
    });
    child.on("error", () => reject(new CliError("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u044C viberecap-scanner.", 1)));
    child.on("close", (code) => {
      if (code === 0) resolve(Buffer.concat(chunks));
      else if (code === null) reject(new CliError("viberecap-scanner \u0431\u044B\u043B \u043F\u0440\u0435\u0440\u0432\u0430\u043D.", 1));
      else {
        const message = diagnosticMessages.get(code) ?? (code === 2 ? "viberecap-scanner \u043E\u0442\u043A\u043B\u043E\u043D\u0438\u043B \u0430\u0440\u0433\u0443\u043C\u0435\u043D\u0442\u044B (\u043A\u043E\u0434 2)." : `\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F viberecap-scanner (\u043A\u043E\u0434 ${code}).`);
        reject(new CliError(message, code === 2 ? 2 : 1));
      }
    });
  });
  let value;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(stdout));
  } catch {
    throw new CliError("viberecap-scanner \u0434\u043E\u043B\u0436\u0435\u043D \u0432\u0435\u0440\u043D\u0443\u0442\u044C \u043E\u0434\u0438\u043D \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 JSON-\u043E\u0431\u044A\u0435\u043A\u0442 \u0432 UTF-8.", 1);
  }
  const [issue] = validateScannerEnvelope(value);
  if (issue) throw new CliError(`\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u043E\u0442\u0432\u0435\u0442 viberecap-scanner. ${issue.field}: ${issue.message}`, 1);
  return value;
}
function existingRegularFile(file) {
  const stat = fs2.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return false;
  if (!stat.isFile()) throw new Error();
  return true;
}
function tryCreatePublishLock(file) {
  const temporary = `${file}.${process.pid}.${randomUUID()}`;
  const fd = fs2.openSync(temporary, "wx", 384);
  try {
    try {
      fs2.writeFileSync(fd, JSON.stringify({ pid: process.pid, createdAtMs: Date.now() }));
    } finally {
      fs2.closeSync(fd);
    }
    try {
      fs2.linkSync(temporary, file);
      return true;
    } catch (error) {
      if (error.code === "EEXIST") return false;
      throw error;
    }
  } finally {
    fs2.unlinkSync(temporary);
  }
}
function publishLockState(file) {
  let lock;
  try {
    const stat = fs2.lstatSync(file);
    if (!stat.isFile() || stat.size > 1024) return "occupied";
    const contents = fs2.readFileSync(file, "utf8");
    if (stat.size === 0 && contents === "") return "legacy-empty";
    lock = JSON.parse(contents);
  } catch (error) {
    return error.code === "ENOENT" ? "missing" : "occupied";
  }
  if (!lock || typeof lock !== "object" || !("pid" in lock) || !("createdAtMs" in lock)) return "occupied";
  const { pid, createdAtMs } = lock;
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0 || pid > 2147483647 || typeof createdAtMs !== "number" || !Number.isSafeInteger(createdAtMs) || createdAtMs <= 0) {
    return "occupied";
  }
  try {
    process.kill(pid, 0);
  } catch (error) {
    if (error.code === "ESRCH") return "stale";
  }
  return "occupied";
}
function acquirePublishLock(file, forceUnlock) {
  const mayRemove = (state2) => state2 === "stale" || forceUnlock && state2 === "legacy-empty";
  if (tryCreatePublishLock(file)) return;
  const state = publishLockState(file);
  if (state === "missing" && tryCreatePublishLock(file)) return;
  if (state === "legacy-empty" && !forceUnlock) {
    throw new CliError(
      "\u041D\u0430\u0439\u0434\u0435\u043D\u0430 \u043F\u0443\u0441\u0442\u0430\u044F \u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u043A\u0430 \u043E\u0442 \u0441\u0442\u0430\u0440\u043E\u0439 \u0432\u0435\u0440\u0441\u0438\u0438 VibeRecap. \u0423\u0431\u0435\u0434\u0438\u0442\u0435\u0441\u044C, \u0447\u0442\u043E \u0441\u0442\u0430\u0440\u044B\u0435 \u043F\u0440\u043E\u0446\u0435\u0441\u0441\u044B parse \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u044B, \u0438 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 parse \u0441 \u0444\u043B\u0430\u0433\u043E\u043C --force-unlock.",
      1
    );
  }
  if (!mayRemove(state)) throw new Error("Publication lock is occupied");
  const recovery = `${file}.recover`;
  acquirePublishLock(recovery, forceUnlock);
  try {
    if (mayRemove(publishLockState(file))) fs2.unlinkSync(file);
    if (!tryCreatePublishLock(file)) throw new Error("Publication lock is occupied");
  } finally {
    fs2.unlinkSync(recovery);
  }
}
function writeParseOutputs(outputDir, envelope, { forceUnlock = false } = {}) {
  const [issue] = validateScannerEnvelope(envelope);
  if (issue) throw new CliError(`\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430. ${issue.field}: ${issue.message}`, 1);
  const [violation] = runStatsPrivacyLintGuard(envelope.stats, envelope.blocklist);
  if (violation) {
    throw new CliError(`Privacy Lint Guard: [${violation.field}] ${violation.reason}.`, 1);
  }
  const statsPath = path2.join(outputDir, "stats.json");
  const blocklistPath = path2.join(outputDir, ".lint-blocklist.json");
  const lockFile = path2.join(outputDir, ".parse-publish.lock");
  try {
    fs2.mkdirSync(outputDir, { recursive: true, mode: 448 });
    acquirePublishLock(lockFile, forceUnlock);
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError("\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0432\u044B\u0432\u043E\u0434\u0430 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0438\u043B\u0438 \u0437\u0430\u043D\u044F\u0442 \u0434\u0440\u0443\u0433\u043E\u0439 \u043F\u0443\u0431\u043B\u0438\u043A\u0430\u0446\u0438\u0435\u0439.", 1);
  }
  let stagingDir;
  try {
    existingRegularFile(statsPath);
    const hasBlocklist = existingRegularFile(blocklistPath);
    stagingDir = fs2.mkdtempSync(path2.join(outputDir, ".parse-stage-"));
    const stagedStats = path2.join(stagingDir, "stats.json");
    const stagedBlocklist = path2.join(stagingDir, ".lint-blocklist.json");
    const backup = path2.join(stagingDir, "previous-blocklist.json");
    fs2.writeFileSync(stagedStats, `${JSON.stringify(envelope.stats, null, 2)}
`, { mode: 384 });
    fs2.writeFileSync(stagedBlocklist, `${JSON.stringify(envelope.blocklist, null, 2)}
`, { mode: 384 });
    if (hasBlocklist) fs2.copyFileSync(blocklistPath, backup);
    fs2.renameSync(stagedBlocklist, blocklistPath);
    try {
      fs2.renameSync(stagedStats, statsPath);
    } catch (error) {
      if (hasBlocklist) fs2.renameSync(backup, blocklistPath);
      else fs2.unlinkSync(blocklistPath);
      throw error;
    }
    return { statsPath };
  } catch {
    throw new CliError("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u043F\u0443\u0431\u043B\u0438\u043A\u043E\u0432\u0430\u0442\u044C \u043F\u0430\u0440\u0443 stats.json \u0438 .lint-blocklist.json.", 1);
  } finally {
    try {
      if (stagingDir) fs2.rmSync(stagingDir, { recursive: true, force: true });
    } finally {
      fs2.unlinkSync(lockFile);
    }
  }
}

// src/cli.ts
var REPO_ROOT = fileURLToPath2(new URL("../", import.meta.url));
var DEFAULT_OUTPUT_DIRNAME = "viberecap-output";
var HELP = `VibeRecap CLI \u2014 personal coding-agent recap (100% local, zero network)

Quick start (one command: parse all detected agents -> init-recap -> build):
  npx @badmoonz/viberecap [--period auto|YYYY|last-365d|all] [--source all|codex|id1,id2]
                          [--locale <bcp47>] [--output-dir <dir>] [--out <path>]

Commands:
  parse [--source codex|all|id1,id2] [--period auto|YYYY|last-365d|all]
        [--timezone <IANA>] [--now <RFC3339>] [--no-enrich] [--force-unlock]
        [--codex-home <dir> | --sessions-dir <dir>] [--extra-sessions-dir <dir>]
  init-recap [--locale <tag>] [--force]
  validate
  build [--out <path>] [--locale <tag>]
  skill [--reference]
  --version

Default --output-dir is ./${DEFAULT_OUTPUT_DIRNAME} in your current directory.
Existing recap.json files keep their saved meta.locale and authored edits.`;
function readPackageVersion() {
  try {
    const pkg = JSON.parse(fs3.readFileSync(path3.join(REPO_ROOT, "package.json"), "utf8"));
    return typeof pkg.version === "string" ? pkg.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}
function readJsonFile(filePath) {
  let content;
  try {
    content = fs3.readFileSync(filePath);
  } catch {
    const file = path3.basename(filePath);
    if (file === ".lint-blocklist.json") {
      throw new Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0444\u0430\u0439\u043B .lint-blocklist.json. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 parse.");
    }
    throw new Error(`\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C ${file}.`);
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(content));
  } catch {
    throw new Error(`\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 JSON \u0432 ${path3.basename(filePath)}.`);
  }
}
function outputDirectory(value) {
  if (value !== void 0) {
    return { dir: path3.resolve(value), isDefault: false };
  }
  return { dir: path3.resolve(process.cwd(), DEFAULT_OUTPUT_DIRNAME), isDefault: true };
}
function ensurePrivateDefaultOutputDir(dir) {
  fs3.mkdirSync(dir, { recursive: true, mode: 448 });
  if (process.platform !== "win32") {
    try {
      fs3.chmodSync(dir, 448);
    } catch {
    }
  }
  const gitignorePath = path3.join(dir, ".gitignore");
  if (!fs3.existsSync(gitignorePath)) {
    try {
      fs3.writeFileSync(gitignorePath, "*\n", { mode: 384 });
    } catch {
    }
  }
}
function readParseOutputs(outputDir) {
  const stats = readJsonFile(path3.join(outputDir, "stats.json"));
  const [statsIssue] = validateStatsReport(stats, outputDir);
  if (statsIssue) throw new Error(statsIssue.message);
  const blocklist = readJsonFile(path3.join(outputDir, ".lint-blocklist.json"));
  const [pairIssue] = validateStatsAndBlocklist(stats, blocklist);
  if (pairIssue) throw new Error(`[${pairIssue.field}] ${pairIssue.message}`);
  const pair = { stats, blocklist };
  const [violation] = runStatsPrivacyLintGuard(pair.stats, pair.blocklist);
  if (violation) throw new Error(`Privacy Lint Guard: [${violation.field}] ${violation.reason}.`);
  return pair;
}
async function cmdParse(argv, defaultSource = "codex") {
  const { outputDir, forceUnlock, scannerArgs } = parseScannerArgs(argv, process.env, defaultSource);
  const target = outputDirectory(outputDir);
  const envelope = await runScanner(REPO_ROOT, scannerArgs);
  if (target.isDefault) ensurePrivateDefaultOutputDir(target.dir);
  writeParseOutputs(target.dir, envelope, { forceUnlock });
  const { stats } = envelope;
  const { periodLabel, reportedSessionsLabel, metrics } = deriveMetrics(stats);
  console.log(`\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0430 \u0432 ${path3.join(target.dir, "stats.json")} (generationId: ${stats.generationId}).`);
  console.log(`\u041F\u0435\u0440\u0438\u043E\u0434: ${periodLabel} (${stats.period.startDate}\u2026${stats.period.endDate}, ${stats.timezone}).`);
  if (stats.period.empty) {
    console.log(`\u0417\u0430 \u043F\u0435\u0440\u0438\u043E\u0434 ${periodLabel} \u043D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u0431 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0438 \u0442\u043E\u043A\u0435\u043D\u043E\u0432. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 --period all.`);
  } else {
    console.log(`\u0410\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u043D\u0435\u0439: ${metrics.activeDays} \xB7 ${reportedSessionsLabel}: ${metrics.reportedSessions} \xB7 \u0422\u043E\u043A\u0435\u043D\u043E\u0432: ${metrics.totalTokensFormatted}`);
  }
  const { readErrorsCount, malformedLinesCount, skippedFilesCount } = stats.diagnostics;
  if (readErrorsCount || malformedLinesCount || skippedFilesCount) {
    console.warn(`\u0427\u0442\u0435\u043D\u0438\u0435 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u0432: \u043E\u0448\u0438\u0431\u043E\u043A \u2014 ${readErrorsCount}, \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D\u043D\u044B\u0445 \u0441\u0442\u0440\u043E\u043A \u2014 ${malformedLinesCount}, \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D\u043E \u0444\u0430\u0439\u043B\u043E\u0432 \u2014 ${skippedFilesCount}.`);
  }
  return { code: 0, empty: stats.period.empty, outputDir: target.dir, periodLabel };
}
function writeRecapConfig(recapPath, recap) {
  try {
    fs3.writeFileSync(recapPath, `${JSON.stringify(recap, null, 2)}
`, { mode: 384 });
  } catch {
    throw new Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C recap.json.");
  }
}
function requestedLocale(flags) {
  const tag = flags.get("locale")?.[0];
  if (tag === void 0) return;
  const locale = normalizeLocale(tag);
  if (!locale) throw new CliError("\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u044F\u0437\u044B\u043A\u043E\u0432\u043E\u0439 \u0442\u0435\u0433 BCP 47 \u0432 --locale, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 en, ru \u0438\u043B\u0438 pt-BR.");
  return locale;
}
function savedLocale(recapPath) {
  try {
    const saved = readJsonFile(recapPath);
    const locale = saved?.meta?.locale;
    return typeof locale === "string" ? normalizeLocale(locale) : void 0;
  } catch {
    return void 0;
  }
}
function writeDefaultRecapConfig(recapPath, stats, locale) {
  writeRecapConfig(recapPath, generateDefaultRecapConfig(stats, locale));
  if (!isBuiltinLocale(locale)) {
    console.warn("\u0414\u043B\u044F \u044D\u0442\u043E\u0439 \u043B\u043E\u043A\u0430\u043B\u0438 \u0441\u043E\u0437\u0434\u0430\u043D\u0430 \u0430\u043D\u0433\u043B\u0438\u0439\u0441\u043A\u0430\u044F \u0437\u0430\u0433\u043E\u0442\u043E\u0432\u043A\u0430. \u041F\u0435\u0440\u0435\u0432\u0435\u0434\u0438\u0442\u0435 \u0441\u0446\u0435\u043D\u0430\u0440\u0438\u0439 \u0438 \u0437\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0432\u0435\u0441\u044C \u0441\u043B\u043E\u0432\u0430\u0440\u044C uiLabels \u043F\u0435\u0440\u0435\u0434 validate \u0438 build.");
  }
}
function cmdInitRecap(flags) {
  const explicitLocale = requestedLocale(flags);
  const { dir: outputDir } = outputDirectory(flags.get("output-dir")?.[0]);
  const { stats } = readParseOutputs(outputDir);
  const recapPath = path3.join(outputDir, "recap.json");
  if (stats.period.empty) {
    throw new Error("\u041D\u0435\u0432\u043E\u0437\u043C\u043E\u0436\u043D\u043E \u0441\u043E\u0437\u0434\u0430\u0442\u044C recap.json: \u0437\u0430 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u043D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u0431 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0438 \u0442\u043E\u043A\u0435\u043D\u043E\u0432.");
  }
  if (fs3.existsSync(recapPath) && !flags.has("force")) {
    console.log("recap.json \u0443\u0436\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442. \u0414\u043B\u044F \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u0438 \u0430\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0445 \u043F\u0440\u0430\u0432\u043E\u043A \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 --force.");
    return 0;
  }
  const locale = explicitLocale ?? (flags.has("force") ? savedLocale(recapPath) : void 0) ?? selectLocale(process.env);
  writeDefaultRecapConfig(recapPath, stats, locale);
  console.log("\u0411\u0430\u0437\u043E\u0432\u044B\u0439 \u043A\u043E\u043D\u0444\u0438\u0433 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D \u0432 recap.json.");
  return 0;
}
async function cmdValidateOrBuild(command, flags) {
  const explicitLocale = requestedLocale(flags);
  const { dir: outputDir } = outputDirectory(flags.get("output-dir")?.[0]);
  const { stats, blocklist } = readParseOutputs(outputDir);
  const recapPath = path3.join(outputDir, "recap.json");
  if (stats.period.empty) {
    throw new Error("\u0417\u0430 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u043D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u0431 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0438 \u0442\u043E\u043A\u0435\u043D\u043E\u0432 \u0434\u043B\u044F recap.");
  }
  if (command === "build" && !fs3.existsSync(recapPath)) {
    writeDefaultRecapConfig(recapPath, stats, explicitLocale ?? selectLocale(process.env));
  }
  const recap = readJsonFile(recapPath);
  const prep = preparePublicPayload(stats, recap, blocklist);
  if (!prep.payload) {
    for (const issue of prep.validationIssues) {
      const index = /^slides\[(\d+)\]/.exec(issue.field)?.[1];
      const type = index !== void 0 && Array.isArray(recap?.slides) ? recap.slides[Number(index)]?.type : void 0;
      const card = type && VALID_SLIDE_TYPES.includes(type) ? `\u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0430 ${type} \xB7 ` : "";
      console.error(`[${card}${issue.field}] ${issue.message}`);
    }
    if (prep.validationIssues.length > 0) {
      if (recap?.meta?.generatedBy === "init-recap") {
        console.error(
          "\u0424\u0430\u0439\u043B recap.json \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D. \u0415\u0441\u043B\u0438 \u0448\u0430\u0431\u043B\u043E\u043D \u043D\u0435 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043B\u0438, \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 \u0435\u0433\u043E \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439 npx @badmoonz/viberecap init-recap --force (\u0438\u043B\u0438 node prebuilt/cli.mjs init-recap --force). \u041F\u0440\u0438 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0438 --output-dir \u0443\u043A\u0430\u0436\u0438\u0442\u0435 \u0442\u043E\u0442 \u0436\u0435 \u043A\u0430\u0442\u0430\u043B\u043E\u0433."
        );
      } else {
        console.error("\u0424\u0430\u0439\u043B recap.json \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u044B\u0435 \u043F\u043E\u043B\u044F \u043F\u043E\u0434 \u0442\u0435\u043A\u0443\u0449\u0443\u044E \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0443.");
      }
    }
    for (const issue of prep.privacyViolations) console.error(`Privacy Lint Guard: [${issue.field}] ${issue.reason}`);
    return 1;
  }
  for (const warning of prep.warnings) console.warn(`\u041F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0435\u043D\u0438\u0435: ${warning}`);
  const { slides } = prep.payload;
  const totalSec = slides.reduce((sum, slide) => sum + slide.durationSec, 0);
  if (command === "validate") {
    console.log(`recap.json \u043F\u0440\u043E\u0448\u0451\u043B \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0443 \u0444\u043E\u0440\u043C\u0430\u0442\u0430 \u0438 \u043F\u0440\u0438\u0432\u0430\u0442\u043D\u043E\u0441\u0442\u0438 (${slides.length} \u0441\u043B\u0430\u0439\u0434\u043E\u0432, ${totalSec} \u0441).`);
    return 0;
  }
  const outHtmlPath = path3.resolve(flags.get("out")?.[0] ?? path3.join(outputDir, "recap.html"));
  const built = await buildStandaloneHtml({ repoRoot: REPO_ROOT, payload: prep.payload, outHtmlPath });
  console.log(`\u0413\u043E\u0442\u043E\u0432\u043E: ${built.outHtmlPath} (${Math.round(built.bytes / 1024)} \u041A\u0411, ${slides.length} \u0441\u043B\u0430\u0439\u0434\u043E\u0432, ${totalSec} \u0441).`);
  console.log("\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0444\u0430\u0439\u043B \u0432 Chrome, Edge \u0438\u043B\u0438 Safari \u0434\u043B\u044F \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0430 \u0438 \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0430 MP4, PNG \u0438\u043B\u0438 ZIP.");
  console.log("\u0414\u0435\u043B\u0438\u0442\u0435\u0441\u044C \u0442\u043E\u043B\u044C\u043A\u043E recap.html \u0438\u043B\u0438 \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u043C \u0432\u0438\u0434\u0435\u043E/PNG (\u043D\u0435 \u043F\u0435\u0440\u0435\u0441\u044B\u043B\u0430\u0439\u0442\u0435 .lint-blocklist.json).");
  return 0;
}
function cmdSkill(flags) {
  const skillPath = path3.join(REPO_ROOT, ".agents", "skills", "recap", "SKILL.md");
  const refPath = path3.join(REPO_ROOT, ".agents", "skills", "recap", "references", "REFERENCE.md");
  if (!fs3.existsSync(skillPath)) {
    throw new Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043D\u0430\u0439\u0442\u0438 \u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u0441\u043A\u0438\u043B\u043B\u0430 SKILL.md.");
  }
  const skillText = fs3.readFileSync(skillPath, "utf8").trimEnd();
  if (flags.has("reference")) {
    if (!fs3.existsSync(refPath)) {
      throw new Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043D\u0430\u0439\u0442\u0438 \u0441\u043F\u0440\u0430\u0432\u043E\u0447\u043D\u0438\u043A \u0441\u043A\u0438\u043B\u043B\u0430 references/REFERENCE.md.");
    }
    const refText = fs3.readFileSync(refPath, "utf8").trimEnd();
    console.log(`${skillText}

---

${refText}`);
    return 0;
  }
  console.log(skillText);
  if (fs3.existsSync(refPath)) {
    console.log(`
<!-- For the full metric & uiLabels reference, run: npx @badmoonz/viberecap skill --reference -->`);
  }
  return 0;
}
function splitOneShotArgs(argv) {
  const combined = parseFlags(
    argv,
    ["source", "period", "timezone", "now", "output-dir", "codex-home", "sessions-dir", "extra-sessions-dir", "locale", "out"],
    ["source", "codex-home", "sessions-dir", "extra-sessions-dir"],
    ["no-enrich", "force-unlock"]
  );
  requestedLocale(combined);
  const parseArgv = [];
  const parseOnlyValueFlags = ["source", "period", "timezone", "now", "output-dir", "codex-home", "sessions-dir", "extra-sessions-dir"];
  for (const name of parseOnlyValueFlags) {
    for (const value of combined.get(name) ?? []) {
      parseArgv.push(`--${name}`, value);
    }
  }
  for (const flag of ["no-enrich", "force-unlock"]) {
    if (combined.has(flag)) parseArgv.push(`--${flag}`);
  }
  const buildFlags = /* @__PURE__ */ new Map();
  for (const name of ["output-dir", "out", "locale"]) {
    const values = combined.get(name);
    if (values) buildFlags.set(name, values);
  }
  return { parseArgv, buildFlags };
}
async function cmdOneShot(argv) {
  const { parseArgv, buildFlags } = splitOneShotArgs(argv);
  const parsed = await cmdParse(parseArgv, "all");
  if (parsed.empty) {
    return 1;
  }
  return cmdValidateOrBuild("build", buildFlags);
}
async function main() {
  const args = process.argv.slice(2);
  const [command, ...rest] = args;
  try {
    if (command === "--help" || command === "-h" || rest.length === 1 && (rest[0] === "--help" || rest[0] === "-h")) {
      console.log(HELP);
      return;
    }
    if (command === "--version" || command === "-v") {
      console.log(readPackageVersion());
      return;
    }
    if (command === void 0 || command.startsWith("--")) {
      process.exitCode = await cmdOneShot(args);
      return;
    }
    switch (command) {
      case "parse":
        process.exitCode = (await cmdParse(rest, "codex")).code;
        break;
      case "init-recap":
        process.exitCode = cmdInitRecap(parseFlags(rest, ["output-dir", "locale"], [], ["force"]));
        break;
      case "validate":
      case "build":
        process.exitCode = await cmdValidateOrBuild(
          command,
          parseFlags(rest, command === "build" ? ["output-dir", "out", "locale"] : ["output-dir"])
        );
        break;
      case "skill":
        process.exitCode = cmdSkill(parseFlags(rest, [], [], ["reference"]));
        break;
      default:
        throw new CliError("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043A\u043E\u043C\u0430\u043D\u0434\u0430. \u0421\u043F\u0438\u0441\u043E\u043A \u043A\u043E\u043C\u0430\u043D\u0434 \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0447\u0435\u0440\u0435\u0437 --help.");
    }
  } catch (error) {
    const message = error instanceof Error && !("code" in error) ? error.message : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u044C \u043A\u043E\u043C\u0430\u043D\u0434\u0443.";
    console.error(`\u041E\u0448\u0438\u0431\u043A\u0430: ${message}`);
    process.exitCode = error instanceof CliError ? error.exitCode : 1;
  }
}
void main();
