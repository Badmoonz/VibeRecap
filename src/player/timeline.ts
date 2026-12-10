import type { PublicResolvedSlide } from "../shared/recap-schema.ts";

export interface SlideSegment {
  index: number;
  slide: PublicResolvedSlide;
  startSec: number;
  endSec: number;
  durationSec: number;
  posterTimeSec: number;
}

export interface Timeline {
  segments: SlideSegment[];
  totalDurationSec: number;
}

export interface LocatedSlide {
  segment: SlideSegment;
  localTimeSec: number;
  progress: number; // 0..1 within slide
  enterAlpha: number; // 0..1 smooth fade-in
  exitAlpha: number; // 0..1 smooth fade-out
}

export const TRANSITION_SEC = 0.42;

export function buildTimeline(slides: PublicResolvedSlide[]): Timeline {
  const segments: SlideSegment[] = [];
  let cursor = 0;
  slides.forEach((slide, index) => {
    const startSec = cursor;
    const endSec = cursor + slide.durationSec;
    const posterTimeSec = startSec + slide.durationSec * slide.posterTimeRatio;
    segments.push({
      index,
      slide,
      startSec,
      endSec,
      durationSec: slide.durationSec,
      posterTimeSec,
    });
    cursor = endSec;
  });
  return {
    segments,
    totalDurationSec: Math.max(0.1, cursor),
  };
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function locateSlide(timeline: Timeline, timeSec: number): LocatedSlide {
  const clamped = Math.max(0, Math.min(timeline.totalDurationSec - 0.0001, timeSec));
  let seg = timeline.segments[timeline.segments.length - 1]!;
  for (const s of timeline.segments) {
    if (clamped >= s.startSec && clamped < s.endSec) {
      seg = s;
      break;
    }
  }
  const localTimeSec = Math.max(0, clamped - seg.startSec);
  const progress = clamp01(localTimeSec / seg.durationSec);
  const enterAlpha = easeOutCubic(clamp01(localTimeSec / TRANSITION_SEC));
  const remaining = Math.max(0, seg.endSec - clamped);
  const isLast = seg.index === timeline.segments.length - 1;
  const exitAlpha = isLast ? 1 : easeOutCubic(clamp01(remaining / (TRANSITION_SEC * 0.85)));

  return {
    segment: seg,
    localTimeSec,
    progress,
    enterAlpha,
    exitAlpha,
  };
}
