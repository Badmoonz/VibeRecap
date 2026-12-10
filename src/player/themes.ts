import type { ThemePreset } from "../shared/recap-schema.ts";

export const CANVAS_W = 1080;
export const CANVAS_H = 1920;

// Stories Safe Area (keeps all primary typography clear of Telegram / Instagram / VK overlays)
export const SAFE_TOP = 220;
export const SAFE_BOTTOM = 1660;
export const SAFE_LEFT = 76;
export const SAFE_RIGHT = 1004;
export const SAFE_W = SAFE_RIGHT - SAFE_LEFT; // 928
export const SAFE_H = SAFE_BOTTOM - SAFE_TOP; // 1440

export interface ThemePalette {
  id: ThemePreset;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  accentAlt: string;
  accentSoft: string;
  text: string;
  muted: string;
  cardBg: string;
  cardBorder: string;
  heatmap: [string, string, string, string, string]; // levels 0..4
}

export const THEME_PALETTES: Record<ThemePreset, ThemePalette> = {
  "vibe-dark": {
    id: "vibe-dark",
    label: "VibeRecap",
    bgStart: "#050B0D",
    bgEnd: "#0B201B",
    accent: "#00E676",
    accentAlt: "#00D4FF",
    accentSoft: "rgba(0, 230, 118, 0.16)",
    text: "#F3FAF6",
    muted: "#95B0A5",
    cardBg: "rgba(12, 26, 23, 0.72)",
    cardBorder: "rgba(0, 230, 118, 0.22)",
    heatmap: ["#10201B", "#0E4A2D", "#127A46", "#18B464", "#00F582"],
  },
  "cyber-violet": {
    id: "cyber-violet",
    label: "Cyber Violet",
    bgStart: "#0A0616",
    bgEnd: "#1D0E38",
    accent: "#B87BFF",
    accentAlt: "#FF52D9",
    accentSoft: "rgba(184, 123, 255, 0.18)",
    text: "#F8F4FF",
    muted: "#B3A1CE",
    cardBg: "rgba(22, 13, 42, 0.74)",
    cardBorder: "rgba(184, 123, 255, 0.28)",
    heatmap: ["#1A122E", "#412473", "#6B38B8", "#9755F0", "#C88CFF"],
  },
  "minimal-mono": {
    id: "minimal-mono",
    label: "Minimal",
    bgStart: "#0B0C0E",
    bgEnd: "#17191E",
    accent: "#FFB74D",
    accentAlt: "#E6EDF3",
    accentSoft: "rgba(255, 183, 77, 0.16)",
    text: "#F8FAFC",
    muted: "#9DA7B3",
    cardBg: "rgba(26, 29, 36, 0.78)",
    cardBorder: "rgba(255, 255, 255, 0.16)",
    heatmap: ["#1E2128", "#4D3B22", "#876128", "#C88B2E", "#FFB74D"],
  },
  "neon-wrapped": {
    id: "neon-wrapped",
    label: "Neon",
    bgStart: "#090D22",
    bgEnd: "#221036",
    accent: "#FF557D",
    accentAlt: "#A8FF24",
    accentSoft: "rgba(255, 85, 125, 0.18)",
    text: "#FFF7FA",
    muted: "#C4A8C9",
    cardBg: "rgba(26, 15, 46, 0.74)",
    cardBorder: "rgba(255, 85, 125, 0.28)",
    heatmap: ["#1E1533", "#642046", "#A42E5D", "#DF4170", "#FF668E"],
  },
};

export function resolvePalette(
  preset: ThemePreset,
  overrides?: { accent?: string; bgStart?: string; bgEnd?: string },
): ThemePalette {
  const base = THEME_PALETTES[preset] ?? THEME_PALETTES["vibe-dark"];
  return {
    ...base,
    accent: overrides?.accent ?? base.accent,
    bgStart: overrides?.bgStart ?? base.bgStart,
    bgEnd: overrides?.bgEnd ?? base.bgEnd,
  };
}
