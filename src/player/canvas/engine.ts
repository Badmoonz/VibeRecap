import type { PublicRecapPayload, ThemePreset } from "../../shared/recap-schema.ts";
import { CANVAS_H, CANVAS_W, resolvePalette } from "../themes.ts";
import { locateSlide, type Timeline } from "../timeline.ts";
import { drawBackground } from "./primitives.ts";
import { renderSlideByType } from "./slides.ts";

export interface RenderOverrides {
  themePreset?: ThemePreset;
  bgImage: HTMLImageElement | null;
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  payload: PublicRecapPayload,
  timeline: Timeline,
  timeSec: number,
  audioEnergy: number,
  overrides: RenderOverrides,
): void {
  const activePreset = overrides.themePreset ?? payload.theme.preset;
  const palette = resolvePalette(activePreset, {
    accent: activePreset === payload.theme.preset ? payload.theme.accent : undefined,
    bgStart: activePreset === payload.theme.preset ? payload.theme.bgStart : undefined,
    bgEnd: activePreset === payload.theme.preset ? payload.theme.bgEnd : undefined,
  });

  ctx.save();
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // 1. Continuous animated background (beat-synced)
  drawBackground(
    ctx,
    palette,
    payload.theme.backgroundStyle,
    timeSec,
    payload.audio.beatSync ? audioEnergy : 0,
    payload.stats.seedHash,
    overrides.bgImage,
  );

  // 2. Active slide with smooth transition alpha (child elements multiply globalAlpha) & gentle vertical shift inside Safe Area
  const loc = locateSlide(timeline, timeSec);
  const alpha = loc.enterAlpha * loc.exitAlpha;
  const slideOffsetY = (1 - loc.enterAlpha) * 16;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, slideOffsetY);
  renderSlideByType({
    ctx,
    payload,
    slide: loc.segment.slide,
    palette,
    localTime: loc.localTimeSec,
    progress: loc.progress,
    globalTime: timeSec,
    audioEnergy: payload.audio.beatSync ? audioEnergy : 0,
  });
  ctx.restore();

  ctx.restore();
}
