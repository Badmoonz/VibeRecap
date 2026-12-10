import type { SourceId } from "./stats-schema.ts";

// Labels from the pinned built-in adapters, with the scanner's Claude override.
const SOURCE_LABELS: Record<SourceId, string> = {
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
  dsh: "DeepSeek Harness",
};

export function isRegisteredSourceLabel(id: SourceId, label: string): boolean {
  return typeof label === "string" && SOURCE_LABELS[id] === label;
}
