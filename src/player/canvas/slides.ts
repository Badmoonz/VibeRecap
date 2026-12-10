import { hasObservedCodexBehavior, type PublicRecapPayload, type PublicResolvedSlide } from "../../shared/recap-schema.ts";
import { getPayloadI18n, type RecapI18n } from "../../shared/i18n.ts";
import { tokenVolumeMetaphor } from "../../shared/template-resolve.ts";
import type { ToolClass } from "../../shared/stats-schema.ts";
import {
  CANVAS_W,
  SAFE_BOTTOM,
  SAFE_LEFT,
  SAFE_TOP,
  SAFE_W,
  type ThemePalette,
} from "../themes.ts";
import { clamp01, easeOutBack, easeOutCubic } from "../timeline.ts";
import {
  formatCacheHitRate,
  formatTokenBreakdown,
  formatTokenShare,
  tokenSegments,
  TOKEN_CATEGORIES,
  TOKEN_COLORS,
} from "./token-breakdown.ts";
import {
  computeHeatmapLayout,
  drawAdaptiveWrappedText,
  drawEyebrowPill,
  drawFittedSingleLine,
  drawGithubHeatmap,
  drawHourlyRing24,
  drawRoundedRectPath,
  drawSeedOrbits,
  drawTravelingDot,
  fillGlassCard,
  FONT_MONO,
  FONT_SANS,
} from "./primitives.ts";

export interface SlideRenderContext {
  ctx: CanvasRenderingContext2D;
  payload: PublicRecapPayload;
  slide: PublicResolvedSlide;
  palette: ThemePalette;
  localTime: number;
  progress: number;
  globalTime: number;
  audioEnergy: number;
}

const TOOL_CLASS_COLORS: Record<ToolClass, string> = {
  поиск: "#00D4FF",
  чтение: "#00E676",
  правка: "#FFB74D",
  терминал: "#FF6B8B",
  планирование: "#B87BFF",
  скиллы: "#5EEAD4",
  агенты: "#818CF8",
  MCP: "#FFD54F",
  прочее: "#94A3B8",
};
// Isolate model and source IDs from surrounding right-to-left prose.
function displayId(i18n: RecapI18n, id: string): string {
  return i18n.direction === "rtl" && /^[\x20-\x7e]+$/.test(id) ? `\u2066${id}\u2069` : id;
}

function renderHookSlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, slide, palette, localTime, progress } = rc;
  const baseAlpha = ctx.globalAlpha;
  const appear = easeOutCubic(clamp01(localTime / 0.85));
  const blink = Math.sin(localTime * 7) > -0.15 ? 1 : 0.25;

  const cursorX = SAFE_LEFT + 28;
  const cursorY = SAFE_TOP + 210;

  drawTravelingDot(ctx, cursorX, cursorY, 13, palette, 0.8 + blink * 0.5);

  drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.hook.prompt", { period: rc.payload.meta.yearLabel }),
    x: cursorX + 38,
    y: cursorY,
    maxWidth: SAFE_W - 68,
    baseSize: 28,
    minSize: 18,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accent,
    baseline: "middle",
  });

  const eyebrowEnd = drawEyebrowPill(ctx, slide.eyebrow, SAFE_LEFT, SAFE_TOP + 295, palette);

  const headShift = (1 - appear) * 32;
  ctx.save();
  ctx.globalAlpha = baseAlpha * appear;
  const head = drawAdaptiveWrappedText(ctx, {
    text: slide.headline,
    x: SAFE_LEFT,
    y: eyebrowEnd + 42 + headShift,
    maxWidth: SAFE_W,
    maxLines: 4,
    maxHeight: 380,
    baseSize: 76,
    minSize: 44,
    weight: 800,
    color: palette.text,
  });

  const subAppear = easeOutCubic(clamp01((localTime - 0.45) / 0.75));
  ctx.globalAlpha = baseAlpha * subAppear;
  drawAdaptiveWrappedText(ctx, {
    text: slide.subline,
    x: SAFE_LEFT,
    y: head.bottomY + 32,
    maxWidth: SAFE_W,
    maxLines: 3,
    maxHeight: SAFE_BOTTOM - 140 - (head.bottomY + 32),
    baseSize: 36,
    minSize: 24,
    weight: 500,
    color: palette.muted,
  });
  ctx.restore();

  const barY = SAFE_BOTTOM - 86;
  ctx.save();
  drawRoundedRectPath(ctx, SAFE_LEFT, barY, SAFE_W, 8, 99);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  drawRoundedRectPath(ctx, SAFE_LEFT, barY, Math.max(18, SAFE_W * easeOutCubic(progress)), 8, 99);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.restore();
}

function renderScaleSlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, payload, slide, palette, localTime } = rc;
  const s = payload.stats;
  const baseAlpha = ctx.globalAlpha;
  const inset = 28;
  const gap = 20;
  const innerX = SAFE_LEFT + inset;
  const innerW = SAFE_W - inset * 2;

  const eyebrowEnd = drawEyebrowPill(ctx, slide.eyebrow, SAFE_LEFT, SAFE_TOP + 16, palette);
  const head = drawAdaptiveWrappedText(ctx, {
    text: slide.headline,
    x: SAFE_LEFT,
    y: eyebrowEnd + 24,
    maxWidth: SAFE_W,
    maxLines: 3,
    maxHeight: 205,
    baseSize: 56,
    minSize: 36,
    weight: 800,
    color: palette.text,
  });

  const countT = easeOutCubic(clamp01((localTime - 0.2) / 1.3));
  const cardY = head.bottomY + 26;
  const halfW = (SAFE_W - gap) / 2;
  const bigCardH = 196;
  [
    { count: s.activeDays, label: i18n.t("canvas.scale.activeDays"), color: palette.accent },
    { count: s.reportedSessions, label: s.reportedSessionsLabel, color: palette.text },
  ].forEach(({ count, label, color }, i) => {
    const x = SAFE_LEFT + i * (halfW + gap);
    fillGlassCard(ctx, x, cardY, halfW, bigCardH, palette, 28, i === 0);
    drawFittedSingleLine(ctx, {
      text: i18n.number(Math.round(count * countT)),
      x: x + 30,
      y: cardY + 26,
      maxWidth: halfW - 60,
      baseSize: 86,
      minSize: 42,
      weight: 800,
      color,
    });
    drawFittedSingleLine(ctx, {
      text: label,
      x: x + 32,
      y: cardY + 137,
      maxWidth: halfW - 64,
      baseSize: 26,
      minSize: 17,
      weight: 600,
      color: palette.muted,
    });
  });

  const tokenY = cardY + bigCardH + gap;
  const tokenH = 448;
  const inputCachePct = formatCacheHitRate(s.cacheHitRatePct, s, i18n);
  const inputCacheShare = inputCachePct === null ? null : i18n.t("canvas.scale.inputShare", { share: inputCachePct });
  const totalShare = (count: number) => !s.breakdownInconsistent && s.totalTokens > 0
    ? i18n.t("canvas.scale.totalShare", { share: formatTokenShare(count, s.totalTokens, i18n) ?? "" })
    : null;
  const reasoning = s.reasoningOutputTokens;
  const reasoningLabel = reasoning === null ? null
    : reasoning > s.outputTokens ? i18n.t("canvas.scale.reasoningConflict", { count: i18n.compact(reasoning) })
    : reasoning === 0 ? i18n.t("canvas.scale.reasoningZero", { count: i18n.number(0) })
    : i18n.t("canvas.scale.reasoning", { count: i18n.compact(reasoning), share: formatTokenShare(reasoning, s.outputTokens, i18n) ?? "" });
  const categoryDetails = {
    inputTokens: totalShare(s.inputTokens),
    outputTokens: reasoningLabel ?? totalShare(s.outputTokens),
    cacheReadTokens: [inputCacheShare, totalShare(s.cacheReadTokens)].filter(Boolean).join(" · "),
    cacheCreationTokens: s.cacheCreationTokens > 0 ? totalShare(s.cacheCreationTokens) : null,
  };

  ctx.save();
  ctx.globalAlpha = baseAlpha * easeOutCubic(clamp01((localTime - 0.55) / 0.8));
  fillGlassCard(ctx, SAFE_LEFT, tokenY, SAFE_W, tokenH, palette, 28, false);
  drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.scale.anatomy"),
    x: innerX,
    y: tokenY + 24,
    maxWidth: innerW * 0.48,
    baseSize: 26,
    minSize: 18,
    weight: 800,
    fontFamily: FONT_MONO,
    color: palette.accent,
  });
  drawFittedSingleLine(ctx, {
    text: [
      i18n.t("canvas.scale.total", { count: i18n.compact(s.totalTokens) }),
      inputCachePct === null ? null : i18n.t("canvas.scale.cacheHit", { share: inputCachePct }),
    ].filter(Boolean).join(" · "),
    x: innerX + innerW,
    y: tokenY + 28,
    maxWidth: innerW * 0.49,
    baseSize: 21,
    minSize: 15,
    weight: 600,
    color: palette.muted,
    align: "right",
  });

  const tileGap = 12;
  const tileW = (innerW - tileGap) / 2;
  const tileH = 126;
  TOKEN_CATEGORIES.forEach(({ key, label }, i) => {
    const tokens = s[key];
    const color = TOKEN_COLORS[key];
    const detail = categoryDetails[key];
    const x = innerX + (i % 2) * (tileW + tileGap);
    const y = tokenY + 69 + Math.floor(i / 2) * (tileH + tileGap);
    drawRoundedRectPath(ctx, x, y, tileW, tileH, 16);
    ctx.fillStyle = `${color}16`;
    ctx.fill();
    ctx.strokeStyle = `${color}55`;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    drawFittedSingleLine(ctx, {
      text: i18n.t(label),
      x: x + 18,
      y: y + 11,
      maxWidth: tileW - 36,
      baseSize: 22,
      minSize: 16,
      weight: 700,
      color,
    });
    drawFittedSingleLine(ctx, {
      text: i18n.compact(tokens),
      x: x + 18,
      y: y + 36,
      maxWidth: tileW - 36,
      baseSize: 43,
      minSize: 24,
      weight: 800,
      color: palette.text,
    });
    if (detail) {
      drawFittedSingleLine(ctx, {
        text: detail,
        x: x + 18,
        y: y + 92,
        maxWidth: tileW - 36,
        baseSize: 19,
        minSize: 15,
        weight: 600,
        color: palette.muted,
      });
    }
  });

  const bandY = tokenY + 359;
  const bandH = 17;
  if (s.breakdownInconsistent) {
    drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.scale.conflict"),
      x: innerX,
      y: bandY + 12,
      maxWidth: innerW,
      baseSize: 23,
      minSize: 16,
      weight: 600,
      color: palette.muted,
    });
  } else if (s.totalTokens > 0) {
    const segments = tokenSegments(s, s.totalTokens);
    const remainder = segments.find(({ color }) => color === TOKEN_COLORS.unattributed)?.tokens ?? 0;
    ctx.save();
    drawRoundedRectPath(ctx, innerX, bandY, innerW, bandH, bandH / 2);
    ctx.clip();
    let x = innerX;
    for (const { tokens, color } of segments) {
      const width = innerW * (tokens / s.totalTokens);
      ctx.fillStyle = color;
      ctx.fillRect(x, bandY, width, bandH);
      x += width;
    }
    ctx.restore();

    if (remainder > 0) {
      drawFittedSingleLine(ctx, {
        text: i18n.t("canvas.scale.unattributed", { count: i18n.compact(remainder) }),
        x: innerX,
        y: bandY + 33,
        maxWidth: innerW,
        baseSize: 21,
        minSize: 16,
        weight: 600,
        color: palette.muted,
      });
    }
  }
  ctx.restore();

  const workY = tokenY + tokenH + gap;
  const workH = Math.min(254, SAFE_BOTTOM - 16 - workY);
  const agents = s.agentsBreakdown.slice(0, 3);
  const hasMultipleAgents = s.agentsBreakdown.length > 1;
  ctx.save();
  ctx.globalAlpha = baseAlpha * easeOutCubic(clamp01((localTime - 1.05) / 0.85));
  fillGlassCard(ctx, SAFE_LEFT, workY, SAFE_W, workH, palette, 28, false);
  drawFittedSingleLine(ctx, {
    text: hasMultipleAgents ? i18n.t("canvas.scale.agents") : i18n.t("canvas.scale.cacheAndRhythm"),
    x: innerX,
    y: workY + 22,
    maxWidth: innerW,
    baseSize: 24,
    minSize: 17,
    weight: 800,
    fontFamily: FONT_MONO,
    color: palette.accent,
  });

  if (hasMultipleAgents) {
    const colGap = 16;
    const colW = (innerW - colGap * (agents.length - 1)) / agents.length;
    agents.forEach((agent, i) => {
      const x = innerX + i * (colW + colGap);
      drawFittedSingleLine(ctx, {
        text: displayId(i18n, agent.label), x, y: workY + 64, maxWidth: colW,
        baseSize: 21, minSize: 16, weight: 700, color: palette.muted,
      });
      drawFittedSingleLine(ctx, {
        text: i18n.t("canvas.tokens.short", { count: i18n.compact(agent.tokens) }), x, y: workY + 90, maxWidth: colW,
        baseSize: 35, minSize: 23, weight: 800, color: palette.text,
      });
      drawFittedSingleLine(ctx, {
        text: [
          i18n.t("canvas.tokens.inputShort", { count: i18n.compact(agent.inputTokens) }),
          i18n.t("canvas.tokens.outputShort", { count: i18n.compact(agent.outputTokens) }),
        ].join(" · "),
        x, y: workY + 140, maxWidth: colW,
        baseSize: 18, minSize: 14, weight: 600, color: palette.muted,
      });
      drawFittedSingleLine(ctx, {
        text: [
          i18n.t("canvas.tokens.cacheShort", { count: i18n.compact(agent.cacheReadTokens) }),
          agent.cacheCreationTokens > 0 ? i18n.t("canvas.tokens.writeShort", { count: i18n.compact(agent.cacheCreationTokens) }) : null,
        ].filter(Boolean).join(" · "),
        x, y: workY + 169, maxWidth: colW,
        baseSize: 18, minSize: 14, weight: 600, color: palette.muted,
      });
    });
  } else {
    const avg = s.activeDays > 0 ? Math.round(s.totalTokens / s.activeDays) : null;
    const efficiency = [
      ...(inputCachePct === null ? [] : [{ value: inputCachePct, label: i18n.t("canvas.scale.cacheReadOfInput") }]),
      ...(avg === null ? [] : [{ value: i18n.compact(avg), label: i18n.t("canvas.scale.tokensPerActiveDay") }]),
    ];
    const colW = innerW / Math.max(1, efficiency.length);
    efficiency.forEach(({ value, label }, i) => {
      const x = innerX + colW * i;
      drawFittedSingleLine(ctx, {
        text: value, x, y: workY + 62, maxWidth: colW - 12,
        baseSize: 40, minSize: 24, weight: 800, color: palette.text,
      });
      drawFittedSingleLine(ctx, {
        text: label, x, y: workY + 111, maxWidth: colW - 12,
        baseSize: 20, minSize: 16, weight: 600, color: palette.muted,
      });
    });
    const metaphor = tokenVolumeMetaphor(s.totalTokens, i18n);
    if (metaphor) {
      drawAdaptiveWrappedText(ctx, {
        text: i18n.t("canvas.scale.metaphor", { metaphor }),
        x: innerX,
        y: workY + 151,
        maxWidth: innerW,
        maxLines: 2,
        maxHeight: 48,
        baseSize: 22,
        minSize: 16,
        weight: 500,
        color: palette.muted,
      });
    }
  }

  const otherAgents = s.agentsBreakdown.length - agents.length;
  const workCallout = [otherAgents > 0 ? i18n.t("canvas.scale.otherAgents", { count: i18n.number(otherAgents) }) : null, slide.callout]
    .filter(Boolean).join(" · ");
  if (workCallout) {
    drawFittedSingleLine(ctx, {
      text: workCallout,
      x: innerX,
      y: workY + workH - 36,
      maxWidth: innerW,
      baseSize: 20,
      minSize: 15,
      weight: 500,
      color: palette.muted,
    });
  }
  ctx.restore();
}

function renderGrowthSlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, payload, slide, palette, localTime } = rc;
  const baseAlpha = ctx.globalAlpha;
  const s = payload.stats;
  const months = s.monthlyActivity;
  const prog = s.intensityProgress;

  const eyebrowEnd = drawEyebrowPill(ctx, slide.eyebrow, SAFE_LEFT, SAFE_TOP + 16, palette);
  const head = drawAdaptiveWrappedText(ctx, {
    text: slide.headline,
    x: SAFE_LEFT,
    y: eyebrowEnd + 22,
    maxWidth: SAFE_W,
    maxLines: 2,
    maxHeight: 146,
    baseSize: 52,
    minSize: 34,
    weight: 800,
    color: palette.text,
  });

  // Monthly token volumes on a shared absolute scale.
  const chartY = head.bottomY + 24;
  const chartH = 510;
  fillGlassCard(ctx, SAFE_LEFT, chartY, SAFE_W, chartH, palette, 28, true);

  const rightHdr = drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.growth.tokensPerMonth"),
    x: SAFE_LEFT + SAFE_W - 30,
    y: chartY + 24,
    maxWidth: 260,
    baseSize: 19,
    minSize: 15,
    weight: 600,
    fontFamily: FONT_MONO,
    color: palette.muted,
    align: "right",
    baseline: "top",
  });
  drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.growth.monthly"),
    x: SAFE_LEFT + 30,
    y: chartY + 24,
    maxWidth: SAFE_W - 60 - rightHdr.width - 16,
    baseSize: 20,
    minSize: 15,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accent,
    baseline: "top",
  });

  const plotLeft = SAFE_LEFT + 110;
  const plotRight = SAFE_LEFT + SAFE_W - 36;
  const plotW = plotRight - plotLeft;
  const plotTop = chartY + 86;
  const plotBottom = chartY + chartH - 66;
  const plotH = plotBottom - plotTop;
  const maxVal = months.reduce((max, { tokens }) => Math.max(max, tokens), 0);
  const tickCount = Math.min(3, maxVal);
  const chartReveal = easeOutCubic(clamp01((localTime - 0.15) / 1.35));

  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= tickCount; i++) {
    const fraction = tickCount === 0 ? 1 : i / tickCount;
    const gy = plotTop + plotH * fraction;
    ctx.beginPath();
    ctx.moveTo(plotLeft, gy);
    ctx.lineTo(plotRight, gy);
    ctx.stroke();
    drawFittedSingleLine(ctx, {
      text: i18n.compact(Math.round(maxVal * (1 - fraction))),
      x: plotLeft - 12,
      y: gy,
      maxWidth: 72,
      baseSize: 17,
      minSize: 13,
      weight: 550,
      fontFamily: FONT_MONO,
      color: palette.muted,
      align: "right",
      baseline: "middle",
    });
  }

  if (months.length > 0) {
    const n = months.length;
    const slotW = plotW / n;
    const barW = Math.min(62, slotW * 0.66);
    const labelEvery = Math.max(1, Math.ceil(70 / slotW));
    const peakKey = prog?.peakMonth ?? months.find(({ tokens }) => tokens === maxVal)?.month;

    months.forEach((month, index) => {
      const stagger = clamp01((chartReveal * n - index * 0.45) / Math.max(1, n * 0.55));
      const cx = plotLeft + slotW * (index + 0.5);
      const bx = cx - barW / 2;
      const isPeak = month.month === peakKey && month.tokens > 0;
      const height = maxVal > 0 ? (month.tokens / maxVal) * plotH * stagger : 0;
      const barTop = plotBottom - height;
      if (height > 0) {
        ctx.globalAlpha = baseAlpha * (isPeak ? 1 : 0.58);
        ctx.fillStyle = isPeak ? palette.accent : palette.accentAlt;
        ctx.fillRect(bx, barTop, barW, height);
        ctx.globalAlpha = baseAlpha;
      }

      if (isPeak && stagger > 0.5) {
        const labelW = 100;
        drawFittedSingleLine(ctx, {
          text: i18n.compact(month.tokens),
          x: Math.min(plotRight - labelW / 2, Math.max(plotLeft + labelW / 2, cx)),
          y: barTop - 30,
          maxWidth: labelW,
          baseSize: 21,
          minSize: 15,
          weight: 800,
          fontFamily: FONT_MONO,
          color: palette.accent,
          align: "center",
          baseline: "top",
        });
      }

      if (index % labelEvery === 0) {
        const labelW = Math.min(120, slotW * labelEvery - 4);
        drawFittedSingleLine(ctx, {
          text: month.label,
          x: Math.min(plotRight - labelW / 2, Math.max(plotLeft + labelW / 2, cx)),
          y: plotBottom + 16,
          maxWidth: labelW,
          baseSize: n > 9 ? 18 : 21,
          minSize: 13,
          weight: isPeak ? 800 : 600,
          fontFamily: FONT_MONO,
          color: isPeak ? palette.text : palette.muted,
          align: "center",
          baseline: "top",
        });
      }
    });
  }
  ctx.restore();

  // Bottom row: Start -> Finish card + Peak Month card
  const cardsY = chartY + chartH + 24;
  const cardsH = Math.min(410, Math.max(270, SAFE_BOTTOM - 16 - cardsY));
  const gap = 22;
  const halfW = (SAFE_W - gap) / 2;
  const cardReveal = easeOutCubic(clamp01((localTime - 0.9) / 0.85));

  ctx.save();
  ctx.globalAlpha = baseAlpha * cardReveal;
  fillGlassCard(ctx, SAFE_LEFT, cardsY, halfW, cardsH, palette, 26, false);
  fillGlassCard(ctx, SAFE_LEFT + halfW + gap, cardsY, halfW, cardsH, palette, 26, false);

  if (prog) {
    // Left card: Start -> Finish acceleration
    const lx = SAFE_LEFT + 30;
    const lw = halfW - 60;
    let lCurY = cardsY + 26;

    const lTitle = drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.growth.startToFinish"),
      x: lx,
      y: lCurY,
      maxWidth: lw,
      baseSize: 19,
      minSize: 15,
      weight: 700,
      fontFamily: FONT_MONO,
      color: palette.accent,
      baseline: "top",
    });
    lCurY = lTitle.bottomY + 14;

    const multLabel = `×${i18n.number(prog.growthMultiplier)}`;
    const multDraw = drawFittedSingleLine(ctx, {
      text: multLabel,
      x: lx,
      y: lCurY,
      maxWidth: lw,
      baseSize: 78,
      minSize: 44,
      weight: 900,
      color: palette.accent,
      baseline: "top",
    });
    lCurY = multDraw.bottomY + 12;

    const rangeDraw = drawFittedSingleLine(ctx, {
      text: `${prog.earlyPeriodLabel} → ${prog.recentPeriodLabel}`,
      x: lx,
      y: lCurY,
      maxWidth: lw,
      baseSize: 22,
      minSize: 16,
      weight: 700,
      fontFamily: FONT_MONO,
      color: palette.text,
      baseline: "top",
    });
    lCurY = rangeDraw.bottomY + 14;

    const earlyTokens = i18n.compact(prog.earlyAvgTokensPerActiveDay);
    const recentTokens = i18n.compact(prog.recentAvgTokensPerActiveDay);
    drawAdaptiveWrappedText(ctx, {
      text: i18n.t("canvas.growth.change", { early: earlyTokens, recent: recentTokens }),
      x: lx,
      y: lCurY,
      maxWidth: lw,
      maxLines: 2,
      maxHeight: 62,
      baseSize: 21,
      minSize: 15,
      weight: 500,
      color: palette.muted,
    });

    // Peak month volume and its reported token categories.
    const rx = SAFE_LEFT + halfW + gap + 30;
    const rw = halfW - 60;
    let rCurY = cardsY + 26;

    const rTitle = drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.growth.peak"),
      x: rx,
      y: rCurY,
      maxWidth: rw,
      baseSize: 19,
      minSize: 15,
      weight: 700,
      fontFamily: FONT_MONO,
      color: palette.accentAlt,
      baseline: "top",
    });
    rCurY = rTitle.bottomY + 18;

    const peakMonthCap =
      prog.peakMonthLabel.length > 0
        ? prog.peakMonthLabel[0]!.toUpperCase() + prog.peakMonthLabel.slice(1)
        : "—";
    const pmDraw = drawFittedSingleLine(ctx, {
      text: peakMonthCap,
      x: rx,
      y: rCurY,
      maxWidth: rw,
      baseSize: 54,
      minSize: 30,
      weight: 800,
      color: palette.text,
      baseline: "top",
    });
    rCurY = pmDraw.bottomY + 16;

    const pmStats = drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.tokens.total", { count: i18n.compact(prog.peakMonthTokens) }),
      x: rx,
      y: rCurY,
      maxWidth: rw,
      baseSize: 23,
      minSize: 16,
      weight: 600,
      color: palette.muted,
      baseline: "top",
    });
    rCurY = pmStats.bottomY + 16;

    const peak = months.find(({ month }) => month === prog.peakMonth);
    if (peak) {
      const breakdown = drawAdaptiveWrappedText(ctx, {
        text: formatTokenBreakdown(peak, i18n, true),
        x: rx,
        y: rCurY,
        maxWidth: rw,
        maxLines: 2,
        maxHeight: 56,
        baseSize: 19,
        minSize: 15,
        weight: 650,
        fontFamily: FONT_MONO,
        color: palette.text,
      });
      rCurY = breakdown.bottomY + 14;
    }

    const remRightH = cardsY + cardsH - rCurY - 20;
    if (remRightH >= 36 && prog.secondHalfSharePct !== null) {
      drawAdaptiveWrappedText(ctx, {
        text: i18n.t("canvas.growth.recentShare", { share: i18n.percent(prog.secondHalfSharePct) }),
        x: rx,
        y: rCurY,
        maxWidth: rw,
        maxLines: 3,
        maxHeight: remRightH,
        baseSize: 23,
        minSize: 17,
        weight: 600,
        color: palette.text,
      });
    }
  } else {
    drawAdaptiveWrappedText(ctx, {
      text: slide.subline,
      x: SAFE_LEFT + 30,
      y: cardsY + 34,
      maxWidth: SAFE_W - 60,
      maxLines: 3,
      maxHeight: cardsH - 60,
      baseSize: 28,
      minSize: 20,
      weight: 600,
      color: palette.muted,
    });
  }
  ctx.restore();
}

const modelCounts = new Map<string, Intl.PluralRules>();

function modelCountKey(i18n: RecapI18n, n: number) {
  let rules = modelCounts.get(i18n.intlLocale);
  if (!rules) {
    rules = new Intl.PluralRules(i18n.intlLocale);
    modelCounts.set(i18n.intlLocale, rules);
  }
  return `canvas.models.count.${rules.select(n)}` as const;
}

function renderModelsSlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, payload, slide, palette, localTime } = rc;
  const baseAlpha = ctx.globalAlpha;
  const s = payload.stats;

  const eyebrowEnd = drawEyebrowPill(ctx, slide.eyebrow, SAFE_LEFT, SAFE_TOP + 16, palette);
  const head = drawAdaptiveWrappedText(ctx, {
    text: slide.headline,
    x: SAFE_LEFT,
    y: eyebrowEnd + 22,
    maxWidth: SAFE_W,
    maxLines: 2,
    maxHeight: 140,
    baseSize: 52,
    minSize: 34,
    weight: 800,
    color: palette.text,
  });

  // Hero card: Top model by tokens
  const heroY = head.bottomY + 24;
  const leadingModel = s.modelsBreakdown.find(({ model }) => model === s.topModel);
  const heroH = leadingModel ? 278 : 224;
  fillGlassCard(ctx, SAFE_LEFT, heroY, SAFE_W, heroH, palette, 28, true);

  const countBadgeText = i18n.t(modelCountKey(i18n, s.distinctModelsCount), { count: i18n.number(s.distinctModelsCount) });
  const badgeRight = drawFittedSingleLine(ctx, {
    text: countBadgeText,
    x: SAFE_LEFT + SAFE_W - 32,
    y: heroY + 26,
    maxWidth: 340,
    baseSize: 20,
    minSize: 15,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accentAlt,
    align: "right",
    baseline: "top",
  });
  const heroLbl = drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.models.top"),
    x: SAFE_LEFT + 32,
    y: heroY + 26,
    maxWidth: SAFE_W - 64 - badgeRight.width - 18,
    baseSize: 20,
    minSize: 16,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accent,
    baseline: "top",
  });

  const topModelName = s.topModel ? displayId(i18n, s.topModel) : i18n.t("canvas.models.noData");
  const topDraw = drawFittedSingleLine(ctx, {
    text: topModelName,
    x: SAFE_LEFT + 32,
    y: heroLbl.bottomY + 18,
    maxWidth: SAFE_W - 64,
    baseSize: 64,
    minSize: 34,
    weight: 900,
    color: palette.text,
    baseline: "top",
  });

  const topTokens = i18n.t("canvas.tokens.total", { count: i18n.compact(s.topModelTokens) });
  const detail = s.topModel === null
    ? i18n.t("canvas.models.noBreakdown")
    : s.topModelSharePct === null
      ? topTokens
      : `${topTokens} · ${i18n.t("canvas.models.totalShare", { share: i18n.percent(s.topModelSharePct) })}`;
  const detailDraw = drawFittedSingleLine(ctx, {
    text: detail,
    x: SAFE_LEFT + 32,
    y: Math.min(heroY + heroH - 42, topDraw.bottomY + 16),
    maxWidth: SAFE_W - 64,
    baseSize: 25,
    minSize: 18,
    weight: 600,
    color: palette.muted,
    baseline: "top",
  });

  if (leadingModel) {
    drawFittedSingleLine(ctx, {
      text: formatTokenBreakdown(leadingModel, i18n),
      x: SAFE_LEFT + 32,
      y: detailDraw.bottomY + 12,
      maxWidth: SAFE_W - 64,
      baseSize: 22,
      minSize: 16,
      weight: 650,
      fontFamily: FONT_MONO,
      color: palette.text,
      baseline: "top",
    });
  }

  // Quarterly model fleet evolution card
  const qY = heroY + heroH + 24;
  const qH = Math.max(460, SAFE_BOTTOM - 16 - qY);
  fillGlassCard(ctx, SAFE_LEFT, qY, SAFE_W, qH, palette, 28, false);

  const quarters = s.quarterlyModels.slice(-6).map((quarter) => ({
    quarter,
    showBar: quarter.totalTokens > 0 && quarter.models.length > 0 &&
      quarter.models.every((model) => model.sharePct !== null),
  }));
  const quarterNote = s.quarterlyModels.length > quarters.length
    ? i18n.t("canvas.models.latestQuarters", { shown: i18n.number(quarters.length), total: i18n.number(s.quarterlyModels.length) })
    : i18n.t("canvas.models.quarters", { count: i18n.number(quarters.length) });

  const qRight = drawFittedSingleLine(ctx, {
    text: quarterNote,
    x: SAFE_LEFT + SAFE_W - 32,
    y: qY + 26,
    maxWidth: 260,
    baseSize: 19,
    minSize: 15,
    weight: 600,
    fontFamily: FONT_MONO,
    color: palette.muted,
    align: "right",
    baseline: "top",
  });
  const qTitle = drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.models.quarterly"),
    x: SAFE_LEFT + 32,
    y: qY + 26,
    maxWidth: SAFE_W - 64 - qRight.width - 18,
    baseSize: 20,
    minSize: 15,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accentAlt,
    baseline: "top",
  });

  const modelColors = ["#38BDF8", "#4ADE80", "#FBBF24", "#FB7185", "#C084FC", "#2DD4BF", "#F97316", "#818CF8"];
  const otherModels = "Другие";
  const otherColor = "#64748B";
  const globalTotals = new Map(s.modelsBreakdown.map(({ model, tokens }) => [model, tokens]));
  const byGlobalVolume = (a: string, b: string) =>
    (globalTotals.get(b) ?? 0) - (globalTotals.get(a) ?? 0) || (a < b ? -1 : a > b ? 1 : 0);
  const quarterLeaders = new Set(quarters.flatMap(({ quarter }) =>
    quarter.topModel && quarter.topModel !== otherModels ? [quarter.topModel] : [],
  ));
  const highlighted = new Set(quarterLeaders);
  if (s.topModel && s.topModel !== otherModels) highlighted.add(s.topModel);
  const maxHighlighted = Math.min(modelColors.length, Math.max(6, highlighted.size));
  for (const model of [...globalTotals.keys()].sort(byGlobalVolume)) {
    if (highlighted.size >= maxHighlighted) break;
    if (model !== otherModels) highlighted.add(model);
  }

  const legendItems = [...highlighted].sort(byGlobalVolume).map((name, index) => ({
    name,
    color: modelColors[index]!,
  }));
  const modelColorMap = new Map(legendItems.map(({ name, color }) => [name, color]));
  const quarterBars = quarters.map(({ quarter, showBar }) => {
    const segments: Array<{ color: string; tokens: number }> = [];
    let otherTokens = 0;
    if (showBar) {
      for (const { model, tokens } of quarter.models) {
        if (tokens === 0) continue;
        const color = modelColorMap.get(model);
        if (color) segments.push({ color, tokens });
        else otherTokens += tokens;
      }
      if (otherTokens > 0) segments.push({ color: otherColor, tokens: otherTokens });
    }
    return { quarter, showBar, segments, otherTokens };
  });
  if (quarterBars.some(({ otherTokens }) => otherTokens > 0)) {
    legendItems.push({ name: i18n.t("canvas.models.other"), color: otherColor });
  }

  const attributionNote = s.modelAttributionStatus === "inconsistent"
    ? i18n.t("canvas.models.conflict")
    : s.unattributedModelTokens > 0
      ? i18n.t("canvas.models.unattributed", { count: i18n.compact(s.unattributedModelTokens) })
      : "";
  const legendColumns = 3;
  const legendRowH = 30;
  const legendH = Math.ceil(legendItems.length / legendColumns) * legendRowH + 24 + (attributionNote ? 36 : 0);
  const rowsTop = qTitle.bottomY + 26;
  const rowsAvailH = Math.max(180, qY + qH - legendH - rowsTop);
  const qCount = Math.max(1, quarters.length);
  const rowStep = Math.min(126, Math.floor(rowsAvailH / qCount));
  const barReveal = easeOutCubic(clamp01((localTime - 0.5) / 1.2));
  const barX = SAFE_LEFT + 32;
  const barW = SAFE_W - 64;
  const barH = Math.min(32, Math.max(20, rowStep - 56));

  quarterBars.forEach(({ quarter: q, showBar, segments }, idx) => {
    const ry = rowsTop + idx * rowStep;
    const totalDraw = drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.tokens.total", { count: i18n.compact(q.totalTokens) }),
      x: barX + barW,
      y: ry,
      maxWidth: 210,
      baseSize: 21,
      minSize: 15,
      weight: 600,
      fontFamily: FONT_MONO,
      color: palette.muted,
      align: "right",
      baseline: "top",
    });

    const topModel = q.models.find((model) => model.model === q.topModel);
    const leadShare = showBar && q.topModelSharePct !== null
      ? `(${i18n.percent(q.topModelSharePct)})`
      : topModel ? `(${i18n.t("canvas.tokens.short", { count: i18n.compact(topModel.tokens) })})` : "";
    let qLeadText: string;
    if (q.topModel) {
      const model = displayId(i18n, q.topModel);
      qLeadText = i18n.hasTranslation("canvas.models.quarterLead")
        ? i18n.t("canvas.models.quarterLead", { quarter: q.label, model, share: leadShare }).trim()
        : `${q.label} · ${model}${leadShare ? ` ${leadShare}` : ""}`;
    } else {
      qLeadText = i18n.t("canvas.models.quarterNoBreakdown", { quarter: q.label });
    }
    const leadDraw = drawFittedSingleLine(ctx, {
      text: qLeadText,
      x: barX,
      y: ry,
      maxWidth: barW - totalDraw.width - 18,
      baseSize: 24,
      minSize: 17,
      weight: 700,
      color: q.totalTokens > 0 ? palette.text : palette.muted,
      baseline: "top",
    });

    const segY = leadDraw.bottomY + 10;
    if (!showBar) {
      if (q.models.length > 0) {
        const reason = q.totalTokens === 0
          ? i18n.t("canvas.models.quarterZero")
          : s.modelAttributionStatus === "inconsistent"
            ? i18n.t("canvas.models.periodConflict")
            : i18n.t("canvas.models.quarterConflict");
        drawFittedSingleLine(ctx, {
          text: i18n.t("canvas.models.sharesHidden", { reason }),
          x: barX,
          y: segY,
          maxWidth: barW,
          baseSize: 19,
          minSize: 15,
          weight: 600,
          color: palette.muted,
        });
      }
      return;
    }

    ctx.save();
    drawRoundedRectPath(ctx, barX, segY, barW, barH, 10);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();

    ctx.clip();
    const totalBarW = barW * barReveal;
    let curX = barX;
    for (const { color, tokens } of segments) {
      const w = totalBarW * (tokens / q.totalTokens);
      if (w <= 0) continue;
      ctx.fillStyle = color;
      ctx.fillRect(curX, segY, w, barH);
      if (w > 6) {
        ctx.fillStyle = "rgba(6, 12, 18, 0.55)";
        ctx.fillRect(curX + w - 2, segY, 2, barH);
      }
      curX += w;
    }
    ctx.restore();
  });

  if (attributionNote) {
    drawFittedSingleLine(ctx, {
      text: attributionNote,
      x: barX,
      y: qY + qH - 42,
      maxWidth: barW,
      baseSize: 21,
      minSize: 16,
      weight: 600,
      color: palette.muted,
    });
  }

  const legendColW = barW / legendColumns;
  ctx.save();
  ctx.globalAlpha = baseAlpha;
  legendItems.forEach(({ name, color }, index) => {
    const x = barX + (index % legendColumns) * legendColW;
    const y = qY + qH - legendH + 16 + Math.floor(index / legendColumns) * legendRowH;
    ctx.beginPath();
    ctx.arc(x + 8, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    drawFittedSingleLine(ctx, {
      text: displayId(i18n, name),
      x: x + 22,
      y,
      maxWidth: legendColW - 38,
      baseSize: 20,
      minSize: 14,
      weight: 600,
      color: palette.muted,
      baseline: "middle",
    });
  });
  ctx.restore();
}

function renderRhythmSlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, payload, slide, palette, localTime, globalTime } = rc;
  const s = payload.stats;
  const behavior = s.codexBehavior;
  const observed = hasObservedCodexBehavior(behavior) ? behavior : null;
  const starts = observed?.hourlyStarts24;
  const showHourRing = starts?.some((count) => count > 0) ?? false;

  const eyebrowEnd = drawEyebrowPill(ctx, slide.eyebrow, SAFE_LEFT, SAFE_TOP + 16, palette);
  const head = drawAdaptiveWrappedText(ctx, {
    text: slide.headline,
    x: SAFE_LEFT,
    y: eyebrowEnd + 22,
    maxWidth: SAFE_W,
    maxLines: 2,
    maxHeight: 140,
    baseSize: 52,
    minSize: 34,
    weight: 800,
    color: palette.text,
  });

  // Dynamic height calculation for mandatory GitHub-style Contribution Heatmap card
  const hmInnerW = SAFE_W - 44;
  const hmLayout = computeHeatmapLayout(payload.period, s.dailyActivity, hmInnerW);
  const hmCardY = head.bottomY + 26;
  const hmCardH = Math.ceil(68 + hmLayout.totalHeight + 24);
  fillGlassCard(ctx, SAFE_LEFT, hmCardY, SAFE_W, hmCardH, palette, 28, true);

  const hmHeader = hmLayout.clampedMultiYear
    ? i18n.t("canvas.rhythm.dailyYear")
    : i18n.t("canvas.rhythm.daily");
  drawFittedSingleLine(ctx, {
    text: hmHeader,
    x: SAFE_LEFT + 30,
    y: hmCardY + 24,
    maxWidth: SAFE_W - 60,
    baseSize: 20,
    minSize: 16,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.muted,
    baseline: "top",
  });

  drawGithubHeatmap(ctx, {
    i18n,
    x: SAFE_LEFT + 22,
    y: hmCardY + 62,
    w: hmInnerW,
    period: payload.period,
    dailyActivity: s.dailyActivity,
    peakDate: hmLayout.peakTokenDate,
    palette,
    revealProgress: clamp01((localTime - 0.2) / 1.6),
    timeSec: globalTime,
  });

  const lowerY = hmCardY + hmCardH + 26;
  const lowerH = Math.min(showHourRing ? 486 : 272, Math.max(248, SAFE_BOTTOM - 16 - lowerY));
  fillGlassCard(ctx, SAFE_LEFT, lowerY, SAFE_W, lowerH, palette, 28, false);

  const rightX = SAFE_LEFT + (showHourRing ? 478 : 34);
  const rightW = SAFE_W - (showHourRing ? 506 : 68);
  let curY = lowerY + 38;

  if (showHourRing && starts && observed) {
    const ringRadiusScale = Math.min(1, (lowerH - 60) / 420);
    drawHourlyRing24(ctx, {
      i18n,
      cx: SAFE_LEFT + 236,
      cy: lowerY + lowerH / 2,
      innerR: Math.round(88 * ringRadiusScale),
      maxBarH: Math.round(74 * ringRadiusScale),
      hourlyStarts24: starts,
      palette,
      revealProgress: clamp01((localTime - 1.0) / 1.3),
      timeSec: globalTime,
    });

    const startLabel = drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.rhythm.codexStarts"),
      x: rightX,
      y: curY,
      maxWidth: rightW,
      baseSize: 20,
      minSize: 16,
      weight: 700,
      fontFamily: FONT_MONO,
      color: palette.accentAlt,
      baseline: "top",
    });
    const window = drawAdaptiveWrappedText(ctx, {
      text: observed.peakWindowLabel ?? i18n.t("canvas.rhythm.hourly"),
      x: rightX,
      y: startLabel.bottomY + 12,
      maxWidth: rightW,
      maxLines: 2,
      maxHeight: 106,
      baseSize: 44,
      minSize: 28,
      weight: 800,
      color: palette.text,
    });
    curY = window.bottomY + 26;
  }

  const lbl2 = drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.rhythm.streak"),
    x: rightX,
    y: curY,
    maxWidth: rightW,
    baseSize: 20,
    minSize: 16,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accent,
    baseline: "top",
  });
  curY = lbl2.bottomY + 12;

  const streakDraw = drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.rhythm.daysShort", { count: i18n.number(s.longestStreakDays) }),
    x: rightX,
    y: curY,
    maxWidth: rightW,
    baseSize: 62,
    minSize: 38,
    weight: 800,
    color: palette.text,
    baseline: "top",
  });
  curY = streakDraw.bottomY + 16;

  const remH = lowerY + lowerH - curY - 22;
  if (remH >= 32) {
    drawAdaptiveWrappedText(ctx, {
      text: slide.subline,
      x: rightX,
      y: curY,
      maxWidth: rightW,
      maxLines: 3,
      maxHeight: remH,
      baseSize: 23,
      minSize: 18,
      weight: 500,
      color: palette.muted,
    });
  }
}

function renderArsenalSlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, payload, slide, palette, localTime } = rc;
  const behavior = payload.stats.codexBehavior;
  const observed = hasObservedCodexBehavior(behavior) ? behavior : null;

  const eyebrowEnd = drawEyebrowPill(ctx, slide.eyebrow, SAFE_LEFT, SAFE_TOP + 16, palette);
  const head = drawAdaptiveWrappedText(ctx, {
    text: slide.headline,
    x: SAFE_LEFT,
    y: eyebrowEnd + 22,
    maxWidth: SAFE_W,
    maxLines: 2,
    maxHeight: 138,
    baseSize: 52,
    minSize: 34,
    weight: 800,
    color: palette.text,
  });

  if (!observed) {
    drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.arsenal.noData"),
      x: SAFE_LEFT,
      y: head.bottomY + 24,
      maxWidth: SAFE_W,
      baseSize: 29,
      minSize: 20,
      weight: 600,
      color: palette.muted,
    });
    return;
  }

  const cardY = head.bottomY + 24;
  const cardH = 340;
  const inset = 28;
  const innerX = SAFE_LEFT + inset;
  const innerW = SAFE_W - inset * 2;
  const badgeW = 264;
  const badgeX = innerX + innerW - badgeW;
  fillGlassCard(ctx, SAFE_LEFT, cardY, SAFE_W, cardH, palette, 28, true);

  drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.arsenal.delegation"),
    x: innerX,
    y: cardY + 39,
    maxWidth: innerW - badgeW - 20,
    baseSize: 25,
    minSize: 18,
    fontFamily: FONT_MONO,
    color: palette.accent,
    baseline: "middle",
  });
  ctx.save();
  drawRoundedRectPath(ctx, badgeX, cardY + 21, badgeW, 36, 18);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.cardBorder;
  ctx.stroke();
  ctx.restore();
  drawFittedSingleLine(ctx, {
    text: observed.status === "partial" ? i18n.t("canvas.arsenal.partial") : i18n.t("canvas.arsenal.observed"),
    x: badgeX + badgeW / 2,
    y: cardY + 39,
    maxWidth: badgeW - 24,
    baseSize: 21,
    minSize: 16,
    color: palette.text,
    align: "center",
    baseline: "middle",
  });

  const ratio = observed.delegationRatio === null
    ? "—"
    : `${i18n.number(observed.delegationRatio, { maximumFractionDigits: 1, useGrouping: false })}×`;
  const tiles = [
    { value: i18n.compact(observed.totalToolCalls), label: i18n.t("canvas.arsenal.toolCalls"), color: palette.text },
    { value: ratio, label: i18n.t("canvas.arsenal.toolsPerPrompt"), color: palette.accent },
    { value: (observed.compactionsCount >= 100_000 ? i18n.compact(observed.compactionsCount) : i18n.number(observed.compactionsCount)), label: i18n.t("canvas.arsenal.compactions"), color: palette.accentAlt },
  ];
  const gap = 16;
  const tileW = (innerW - gap * (tiles.length - 1)) / tiles.length;
  const tileH = 158;
  tiles.forEach(({ value, label, color }, index) => {
    const reveal = easeOutCubic(clamp01((localTime - 0.22 - index * 0.13) / 0.64));
    const x = innerX + index * (tileW + gap);
    const y = cardY + 79 + (1 - reveal) * 10;
    ctx.save();
    ctx.globalAlpha *= reveal;
    drawRoundedRectPath(ctx, x, y, tileW, tileH, 22);
    const tint = ctx.createLinearGradient(x, y, x, y + tileH);
    tint.addColorStop(0, `${color}20`);
    tint.addColorStop(1, `${color}08`);
    ctx.fillStyle = tint;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = `${color}4D`;
    ctx.stroke();

    drawFittedSingleLine(ctx, {
      text: value,
      x: x + tileW / 2,
      y: y + 62,
      maxWidth: tileW - 32,
      baseSize: 64,
      minSize: 20,
      weight: 900,
      color,
      align: "center",
      baseline: "middle",
    });
    drawFittedSingleLine(ctx, {
      text: label,
      x: x + tileW / 2,
      y: y + 121,
      maxWidth: tileW - 32,
      baseSize: 22,
      minSize: 17,
      weight: 600,
      color: palette.muted,
      align: "center",
      baseline: "middle",
    });
    ctx.restore();
  });

  const callout = slide.callout ||
    (observed.toolClassCounts.length > 0 ? i18n.t("canvas.arsenal.topClasses", { classes: observed.toolClassCounts
      .slice(0, 3).map(({ toolClass }) => i18n.toolClass(toolClass)).join(" · ") }) : "");
  if (callout) {
    drawAdaptiveWrappedText(ctx, {
      text: callout,
      x: innerX,
      y: cardY + 265,
      maxWidth: innerW,
      maxLines: 2,
      maxHeight: cardH - 285,
      baseSize: 24,
      minSize: 18,
      weight: 600,
      color: palette.muted,
    });
  }

  const gridY = cardY + cardH + 22;
  const availGridH = SAFE_BOTTOM - 16 - gridY;
  const hasMcp = observed.topMcpServers.length > 0;
  const skills = observed.topSkills.map(({ name, mentions }) => ({ name: displayId(i18n, name), count: mentions }));
  const hasSkills = skills.length > 0;
  const mcp = observed.topMcpServers.map(({ name, calls }) => ({ name: displayId(i18n, name), count: calls }));
  const listReveal = easeOutCubic(clamp01((localTime - 1.0) / 1.0));

  const drawBarListCard = (
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    totalLabel: string,
    items: Array<{ name: string; count: number; color?: string }>,
    barColor: string,
  ) => {
    fillGlassCard(ctx, x, y, w, h, palette, 26, false);

    // Measure right label first, then fit left title cleanly
    const rightDraw = drawFittedSingleLine(ctx, {
      text: totalLabel,
      x: x + w - 28,
      y: y + 24,
      maxWidth: w * 0.42,
      baseSize: 21,
      minSize: 16,
      weight: 600,
      color: palette.muted,
      align: "right",
      baseline: "top",
    });
    drawFittedSingleLine(ctx, {
      text: title,
      x: x + 28,
      y: y + 24,
      maxWidth: w - 56 - rightDraw.width - 18,
      baseSize: 20,
      minSize: 15,
      weight: 700,
      fontFamily: FONT_MONO,
      color: barColor,
      baseline: "top",
    });

    const maxCount = Math.max(1, ...items.map((it) => it.count));
    const listTop = y + 72;
    const count = Math.min(3, items.length);
    const rowStep = Math.min(92, Math.floor((h - 90) / Math.max(1, count)));

    items.slice(0, 3).forEach((item, idx) => {
      const ry = listTop + idx * rowStep;
      const itemColor = item.color ?? barColor;
      const numDraw = drawFittedSingleLine(ctx, {
        text: i18n.number(item.count),
        x: x + w - 28,
        y: ry,
        maxWidth: 140,
        baseSize: 25,
        minSize: 18,
        weight: 700,
        fontFamily: FONT_MONO,
        color: itemColor,
        align: "right",
        baseline: "top",
      });
      const nameDraw = drawFittedSingleLine(ctx, {
        text: item.name,
        x: x + 28,
        y: ry,
        maxWidth: w - 56 - numDraw.width - 20,
        baseSize: 27,
        minSize: 18,
        weight: 700,
        color: palette.text,
        baseline: "top",
      });

      const barY = Math.max(nameDraw.bottomY + 10, ry + 38);
      const barW = (w - 56) * (item.count / maxCount) * listReveal;
      ctx.save();
      drawRoundedRectPath(ctx, x + 28, barY, w - 56, 13, 99);
      ctx.fillStyle = "rgba(255,255,255,0.09)";
      ctx.fill();
      drawRoundedRectPath(ctx, x + 28, barY, Math.max(14, barW), 13, 99);
      ctx.fillStyle = itemColor;
      ctx.fill();
      ctx.restore();
    });
  };

  if (hasMcp && hasSkills) {
    const gapCards = 20;
    const eachH = Math.min(355, Math.floor((availGridH - gapCards) / 2));
    drawBarListCard(
      SAFE_LEFT,
      gridY,
      SAFE_W,
      eachH,
      i18n.t("canvas.arsenal.mcp"),
      i18n.t("canvas.arsenal.totalMcp", { count: i18n.number(observed.totalMcpCalls) }),
      mcp,
      "#FFD54F",
    );
    drawBarListCard(
      SAFE_LEFT,
      gridY + eachH + gapCards,
      SAFE_W,
      eachH,
      i18n.t("canvas.arsenal.skills"),
      i18n.t("canvas.arsenal.mentions"),
      skills,
      "#5EEAD4",
    );
  } else if (hasMcp) {
    drawBarListCard(
      SAFE_LEFT,
      gridY,
      SAFE_W,
      Math.min(410, availGridH),
      i18n.t("canvas.arsenal.mcp"),
      i18n.t("canvas.arsenal.totalMcp", { count: i18n.number(observed.totalMcpCalls) }),
      mcp,
      "#FFD54F",
    );
  } else if (hasSkills) {
    drawBarListCard(
      SAFE_LEFT,
      gridY,
      SAFE_W,
      Math.min(410, availGridH),
      i18n.t("canvas.arsenal.skills"),
      i18n.t("canvas.arsenal.mentions"),
      skills,
      "#5EEAD4",
    );
  } else {
    const items = observed.toolClassCounts.slice(0, 3).map((tc) => ({
      name: i18n.toolClass(tc.toolClass),
      count: tc.calls,
      color: TOOL_CLASS_COLORS[tc.toolClass],
    }));
    drawBarListCard(
      SAFE_LEFT,
      gridY,
      SAFE_W,
      Math.min(410, availGridH),
      i18n.t("canvas.arsenal.classes"),
      i18n.t("canvas.arsenal.calls"),
      items,
      palette.accent,
    );
  }
}

function renderSpotlightSlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, payload, slide, palette, localTime, globalTime } = rc;
  const behavior = payload.stats.codexBehavior;
  const peak = hasObservedCodexBehavior(behavior) ? behavior.peakDay : null;
  const eyebrowEnd = drawEyebrowPill(ctx, slide.eyebrow, SAFE_LEFT, SAFE_TOP + 16, palette);
  if (!peak) {
    drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.spotlight.noData"),
      x: SAFE_LEFT,
      y: eyebrowEnd + 24,
      maxWidth: SAFE_W,
      baseSize: 36,
      minSize: 24,
      weight: 600,
      color: palette.muted,
    });
    return;
  }

  // Draw the date as a calendar cell.
  const zoomT = easeOutBack(clamp01(localTime / 0.95));
  const cx = SAFE_LEFT + SAFE_W / 2;
  const badgeSize = 274;
  const badgeY = eyebrowEnd + 36;

  ctx.save();
  const r = 136 * clamp01(zoomT);
  const glow = ctx.createRadialGradient(cx, badgeY + badgeSize / 2, 20, cx, badgeY + badgeSize / 2, r * 1.9);
  glow.addColorStop(0, `${palette.accent}55`);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, badgeY + badgeSize / 2, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  drawRoundedRectPath(ctx, cx - badgeSize / 2, badgeY, badgeSize, badgeSize, 46);
  ctx.fillStyle = palette.heatmap[4];
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();

  const peakDate = new Date(`${peak.date}T00:00:00Z`);
  const dayPart = i18n.date(peakDate, { day: "numeric" });
  const monthPart = i18n.date(peakDate, {
    month: "long",
    ...(payload.period?.startDate.slice(0, 4) !== payload.period?.endDate.slice(0, 4)
      ? { year: "numeric" } : {}),
  });

  drawFittedSingleLine(ctx, {
    text: dayPart,
    x: cx,
    y: badgeY + 42,
    maxWidth: badgeSize - 36,
    baseSize: 78,
    minSize: 44,
    weight: 900,
    color: "#06150D",
    align: "center",
    baseline: "top",
  });
  if (monthPart) {
    drawFittedSingleLine(ctx, {
      text: monthPart,
      x: cx,
      y: badgeY + 132,
      maxWidth: badgeSize - 36,
      baseSize: 38,
      minSize: 22,
      weight: 800,
      color: "#06150D",
      align: "center",
      baseline: "top",
    });
  }
  drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.spotlight.sessions", { count: i18n.number(peak.sessions) }),
    x: cx,
    y: badgeY + 194,
    maxWidth: badgeSize - 36,
    baseSize: 26,
    minSize: 18,
    weight: 700,
    fontFamily: FONT_MONO,
    color: "#0A2A1A",
    align: "center",
    baseline: "top",
  });
  ctx.restore();

  const head = drawAdaptiveWrappedText(ctx, {
    text: slide.headline,
    x: SAFE_LEFT,
    y: badgeY + badgeSize + 34,
    maxWidth: SAFE_W,
    maxLines: 2,
    maxHeight: 132,
    baseSize: 50,
    minSize: 34,
    weight: 800,
    color: palette.text,
  });

  const sub = drawAdaptiveWrappedText(ctx, {
    text: slide.subline,
    x: SAFE_LEFT,
    y: head.bottomY + 14,
    maxWidth: SAFE_W,
    maxLines: 2,
    maxHeight: 84,
    baseSize: 29,
    minSize: 21,
    weight: 500,
    color: palette.muted,
  });

  // Action-class timeline ribbon with wrapping legend
  const tlY = sub.bottomY + 26;
  const tlH = 228;
  fillGlassCard(ctx, SAFE_LEFT, tlY, SAFE_W, tlH, palette, 26, false);

  drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.spotlight.timeline"),
    x: SAFE_LEFT + 32,
    y: tlY + 24,
    maxWidth: SAFE_W - 64,
    baseSize: 20,
    minSize: 16,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accentAlt,
    baseline: "top",
  });

  const steps = peak.timelineClasses;
  const lineY = tlY + 96;
  const startX = SAFE_LEFT + 54;
  const endX = SAFE_LEFT + SAFE_W - 54;

  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(startX, lineY);
  ctx.lineTo(endX, lineY);
  ctx.stroke();

  const stepReveal = easeOutCubic(clamp01((localTime - 0.7) / 1.5));
  const count = Math.max(1, steps.length);
  steps.forEach((cls, idx) => {
    const t = idx / Math.max(1, count - 1);
    if (t > stepReveal + 0.05) return;
    const px = startX + (endX - startX) * t;
    ctx.beginPath();
    ctx.arc(px, lineY, 13, 0, Math.PI * 2);
    ctx.fillStyle = TOOL_CLASS_COLORS[cls];
    ctx.fill();
  });

  // Multi-row wrapping legend so items never overflow card right edge
  const uniq = Array.from(new Set(steps)).slice(0, 6);
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  let lx = SAFE_LEFT + 32;
  let ly = tlY + 148;
  const maxLx = SAFE_LEFT + SAFE_W - 32;
  for (const cls of uniq) {
    const localizedClass = i18n.toolClass(cls);
    const itemW = ctx.measureText(localizedClass).width + 44;
    if (lx + itemW > maxLx && lx > SAFE_LEFT + 32) {
      lx = SAFE_LEFT + 32;
      ly += 34;
    }
    if (ly > tlY + tlH - 18) break;
    ctx.beginPath();
    ctx.arc(lx + 7, ly, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = TOOL_CLASS_COLORS[cls];
    ctx.fill();
    ctx.fillStyle = palette.muted;
    ctx.fillText(localizedClass, lx + 20, ly, maxLx - lx - 20);
    lx += itemW;
  }
  ctx.restore();

  // Peak day facts.
  {
    const factsY = tlY + tlH + 22;
    const factsH = Math.min(184, Math.max(148, SAFE_BOTTOM - 16 - factsY));
    fillGlassCard(ctx, SAFE_LEFT, factsY, SAFE_W, factsH, palette, 26, false);

    const factsLbl = drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.spotlight.results"),
      x: SAFE_LEFT + 32,
      y: factsY + 24,
      maxWidth: SAFE_W - 64,
      baseSize: 20,
      minSize: 16,
      weight: 700,
      fontFamily: FONT_MONO,
      color: palette.muted,
      baseline: "top",
    });

    const valY = factsLbl.bottomY + 18;
    const colW = (SAFE_W - 64) / 2 - 20;

    drawTravelingDot(ctx, SAFE_LEFT + 54, valY + 34, 11, palette, 1.0);
    const evDraw = drawFittedSingleLine(ctx, {
      text: i18n.number(peak.events),
      x: SAFE_LEFT + 92,
      y: valY,
      maxWidth: colW - 50,
      baseSize: 44,
      minSize: 28,
      weight: 800,
      color: palette.text,
      baseline: "top",
    });
    drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.spotlight.events"),
      x: SAFE_LEFT + 92,
      y: evDraw.bottomY + 4,
      maxWidth: colW - 50,
      baseSize: 21,
      minSize: 16,
      weight: 500,
      color: palette.muted,
      baseline: "top",
    });

    const col2 = SAFE_LEFT + SAFE_W / 2 + 12;
    const topClsColor = TOOL_CLASS_COLORS[peak.topClass] ?? palette.accentAlt;
    drawTravelingDot(ctx, col2 + 22, valY + 34, 11, { ...palette, accent: topClsColor }, 1.0);
    const clsDraw = drawFittedSingleLine(ctx, {
      text: i18n.toolClass(peak.topClass),
      x: col2 + 60,
      y: valY,
      maxWidth: colW - 50,
      baseSize: 44,
      minSize: 26,
      weight: 800,
      color: palette.text,
      baseline: "top",
    });
    drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.spotlight.topClass"),
      x: col2 + 60,
      y: clsDraw.bottomY + 4,
      maxWidth: colW - 50,
      baseSize: 21,
      minSize: 16,
      weight: 500,
      color: palette.muted,
      baseline: "top",
    });
  }
}

function renderPersonaSlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, payload, slide, palette, localTime, globalTime } = rc;
  const baseAlpha = ctx.globalAlpha;
  const s = payload.stats;

  const eyebrowEnd = drawEyebrowPill(ctx, slide.eyebrow, SAFE_LEFT, SAFE_TOP + 24, palette);

  const cx = CANVAS_W / 2;
  const emblemY = eyebrowEnd + 185;
  drawSeedOrbits(ctx, cx, emblemY, 165, s.seedHash, palette, globalTime);
  drawTravelingDot(ctx, cx, emblemY, 22, palette, 1.3);

  const reveal = easeOutCubic(clamp01((localTime - 0.3) / 0.85));
  ctx.save();
  ctx.globalAlpha = baseAlpha * reveal;

  const personaTitleText = slide.headline || payload.persona.title;
  const titleBlock = drawAdaptiveWrappedText(ctx, {
    text: personaTitleText,
    x: cx,
    y: emblemY + 195,
    maxWidth: SAFE_W,
    maxLines: 3,
    maxHeight: 240,
    baseSize: 70,
    minSize: 42,
    weight: 800,
    color: palette.text,
    align: "center",
  });

  // Proof card (explicit top baseline & dynamic sizing)
  const proofY = titleBlock.bottomY + 34;
  const proofH = 216;
  fillGlassCard(ctx, SAFE_LEFT, proofY, SAFE_W, proofH, palette, 28, true);

  const pLbl = drawFittedSingleLine(ctx, {
    text: i18n.t("canvas.persona.proof"),
    x: SAFE_LEFT + 34,
    y: proofY + 28,
    maxWidth: SAFE_W - 68,
    baseSize: 20,
    minSize: 16,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accent,
    baseline: "top",
  });

  drawAdaptiveWrappedText(ctx, {
    text: slide.subline || payload.persona.proof,
    x: SAFE_LEFT + 34,
    y: pLbl.bottomY + 16,
    maxWidth: SAFE_W - 68,
    maxLines: 3,
    maxHeight: proofH - (pLbl.bottomY - proofY) - 34,
    baseSize: 32,
    minSize: 22,
    weight: 600,
    color: palette.text,
  });

  const legacyText =
    slide.callout ||
    (payload.persona.engineeringTheme
      ? i18n.t("canvas.persona.theme", { theme: payload.persona.engineeringTheme })
      : undefined);
  const focus = legacyText ? null : s.topEngineeringTopicsSummary;
  const showFocusHeading = focus && i18n.hasTranslation("canvas.persona.sessionFocus");
  const extraText = legacyText || (focus && !showFocusHeading ? i18n.t("canvas.persona.theme", { theme: focus }) : focus);

  if (extraText) {
    const themeY = proofY + proofH + 26;
    const themeH = Math.min(168, Math.max(112, SAFE_BOTTOM - 16 - themeY));
    fillGlassCard(ctx, SAFE_LEFT, themeY, SAFE_W, themeH, palette, 26, false);
    let textY = themeY + 30;
    if (showFocusHeading) {
      const heading = drawFittedSingleLine(ctx, {
        text: i18n.t("canvas.persona.sessionFocus"),
        x: SAFE_LEFT + 34,
        y: themeY + 24,
        maxWidth: SAFE_W - 68,
        baseSize: 20,
        minSize: 16,
        weight: 700,
        fontFamily: FONT_MONO,
        color: palette.accent,
        baseline: "top",
      });
      textY = heading.bottomY + 12;
    }
    drawAdaptiveWrappedText(ctx, {
      text: extraText,
      x: SAFE_LEFT + 34,
      y: textY,
      maxWidth: SAFE_W - 68,
      maxLines: 3,
      maxHeight: themeY + themeH - textY - 24,
      baseSize: 28,
      minSize: 20,
      weight: 600,
      color: palette.muted,
    });
  }
  ctx.restore();
}

function renderSummarySlide(rc: SlideRenderContext): void {
  const i18n = getPayloadI18n(rc.payload);
  const { ctx, payload, slide, palette, globalTime } = rc;
  const s = payload.stats;
  const behavior = s.codexBehavior;
  const observed = hasObservedCodexBehavior(behavior) ? behavior : null;

  const cardX = SAFE_LEFT;
  const cardY = SAFE_TOP + 20;
  const cardW = SAFE_W;
  const cardH = SAFE_BOTTOM - SAFE_TOP - 40;

  fillGlassCard(ctx, cardX, cardY, cardW, cardH, palette, 38, true);

  // Top brand row — measure right first so left & right never collide
  const rightBrand = drawFittedSingleLine(ctx, {
    text: payload.period.label,
    x: cardX + cardW - 44,
    y: cardY + 40,
    maxWidth: 430,
    baseSize: 22,
    minSize: 16,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.muted,
    align: "right",
    baseline: "top",
  });
  drawFittedSingleLine(ctx, {
    text: slide.eyebrow || "VIBERECAP",
    x: cardX + 44,
    y: cardY + 40,
    maxWidth: cardW - 88 - rightBrand.width - 20,
    baseSize: 23,
    minSize: 16,
    weight: 700,
    fontFamily: FONT_MONO,
    color: palette.accent,
    baseline: "top",
  });

  const cx = CANVAS_W / 2;
  const ringCy = cardY + 320;
  drawSeedOrbits(ctx, cx, ringCy, 210, s.seedHash, palette, globalTime * 0.4);
  const starts = observed?.hourlyStarts24;
  if (starts?.some((count) => count > 0)) {
    drawHourlyRing24(ctx, {
      i18n,
      cx,
      cy: ringCy,
      innerR: 104,
      maxBarH: 82,
      hourlyStarts24: starts,
      palette,
      revealProgress: 1,
      timeSec: globalTime,
    });
    drawFittedSingleLine(ctx, {
      text: i18n.t("canvas.rhythm.codexStarts"),
      x: cx,
      y: ringCy + 232,
      maxWidth: cardW - 88,
      baseSize: 20,
      minSize: 16,
      weight: 600,
      fontFamily: FONT_MONO,
      color: palette.muted,
      align: "center",
    });
  } else {
    drawTravelingDot(ctx, cx, ringCy, 24, palette, 1.15);
  }

  const titleBlock = drawAdaptiveWrappedText(ctx, {
    text: slide.headline || payload.persona.title,
    x: cx,
    y: ringCy + 274,
    maxWidth: cardW - 88,
    maxLines: 2,
    maxHeight: 155,
    baseSize: 62,
    minSize: 38,
    weight: 800,
    color: palette.text,
    align: "center",
  });

  // 3 key stat tiles — strictly width-fitted values & labels (zero bleed into neighbors!)
  const tilesY = titleBlock.bottomY + 34;
  const tileGap = 18;
  const tileW = (cardW - 88 - tileGap * 2) / 3;
  const tileH = 182;

  const inputCachePct = formatCacheHitRate(s.cacheHitRatePct, s, i18n);
  const tiles = [
    { value: i18n.number(s.activeDays), label: i18n.t("canvas.scale.activeDays"), color: palette.accent },
    {
      value: i18n.compact(s.outputTokens),
      label: i18n.t("canvas.summary.generation"),
      color: TOKEN_COLORS.outputTokens,
      caption: s.breakdownInconsistent ? i18n.t("canvas.summary.conflict") : undefined,
    },
    {
      value: i18n.compact(s.totalTokens),
      label: i18n.t("canvas.summary.total"),
      color: palette.text,
      caption: inputCachePct === null ? undefined : i18n.t("canvas.summary.cacheHit", { share: inputCachePct }),
    },
  ];

  tiles.forEach((tile, idx) => {
    const tx = cardX + 44 + idx * (tileW + tileGap);
    ctx.save();
    drawRoundedRectPath(ctx, tx, tilesY, tileW, tileH, 22);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawFittedSingleLine(ctx, {
      text: tile.value,
      x: tx + tileW / 2,
      y: tilesY + 62,
      maxWidth: tileW - 26,
      baseSize: 52,
      minSize: 22,
      weight: 800,
      color: tile.color,
      align: "center",
      baseline: "middle",
    });

    drawFittedSingleLine(ctx, {
      text: tile.label,
      x: tx + tileW / 2,
      y: tilesY + 122,
      maxWidth: tileW - 24,
      baseSize: 22,
      minSize: 16,
      weight: 600,
      color: palette.muted,
      align: "center",
      baseline: "middle",
    });
    if (tile.caption) {
      drawFittedSingleLine(ctx, {
        text: tile.caption,
        x: tx + tileW / 2,
        y: tilesY + 153,
        maxWidth: tileW - 24,
        baseSize: 18,
        minSize: 14,
        weight: 600,
        color: palette.muted,
        align: "center",
        baseline: "middle",
      });
    }
    ctx.restore();
  });

  // Closing callback line echoing Slide 1
  const closeY = tilesY + tileH + 40;
  drawAdaptiveWrappedText(ctx, {
    text: slide.subline || payload.callback.closingLine,
    x: cx,
    y: closeY,
    maxWidth: cardW - 104,
    maxLines: 3,
    maxHeight: Math.max(60, cardY + cardH - closeY - 32),
    baseSize: 31,
    minSize: 22,
    weight: 600,
    color: palette.muted,
    align: "center",
  });
}

export function renderSlideByType(rc: SlideRenderContext): void {
  const originalDirection = rc.ctx.direction;
  rc.ctx.direction = getPayloadI18n(rc.payload).direction;
  try {
    renderLocalizedSlide(rc);
  } finally {
    rc.ctx.direction = originalDirection;
  }
}

function renderLocalizedSlide(rc: SlideRenderContext): void {
  switch (rc.slide.type) {
    case "hook":
      renderHookSlide(rc);
      break;
    case "scale":
      renderScaleSlide(rc);
      break;
    case "growth":
      renderGrowthSlide(rc);
      break;
    case "models":
      renderModelsSlide(rc);
      break;
    case "rhythm":
      renderRhythmSlide(rc);
      break;
    case "arsenal":
      renderArsenalSlide(rc);
      break;
    case "spotlight":
      renderSpotlightSlide(rc);
      break;
    case "persona":
      renderPersonaSlide(rc);
      break;
    case "summary":
      renderSummarySlide(rc);
      break;
  }
}
