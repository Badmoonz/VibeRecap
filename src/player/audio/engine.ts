import { createI18n, getPayloadI18n, type RecapI18n } from "../../shared/i18n.ts";
import { hasObservedCodexBehavior, type PublicRecapPayload } from "../../shared/recap-schema.ts";
import type { ToolClass } from "../../shared/stats-schema.ts";
import type { Timeline } from "../timeline.ts";

export const AUDIO_SAMPLE_RATE = 48000;
export const MAX_CUSTOM_AUDIO_DURATION_SEC = 15 * 60; // 15 minutes
export const MAX_CUSTOM_AUDIO_BYTES = 12 * 1024 * 1024; // 12 MB
const METADATA_PROBE_TIMEOUT_MS = 4000;

export interface RenderedAudioTrack {
  buffer: AudioBuffer;
  rmsEnvelope30fps: Float32Array;
  sourceLabel: string;
  notice?: string;
}

const TOOL_TONES: Record<ToolClass, { freq: number; type: OscillatorType; dur: number }> = {
  поиск: { freq: 880, type: "triangle", dur: 0.09 },
  чтение: { freq: 523.25, type: "sine", dur: 0.22 },
  правка: { freq: 392.0, type: "sawtooth", dur: 0.14 },
  терминал: { freq: 659.25, type: "triangle", dur: 0.24 },
  планирование: { freq: 587.33, type: "sine", dur: 0.18 },
  скиллы: { freq: 783.99, type: "sine", dur: 0.2 },
  MCP: { freq: 739.99, type: "triangle", dur: 0.16 },
  агенты: { freq: 698.46, type: "triangle", dur: 0.18 },
  прочее: { freq: 440, type: "sine", dur: 0.14 },
};

function scheduleToolCue(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  toolClass: ToolClass,
  atSec: number,
  gainPeak = 0.18,
): void {
  const spec = TOOL_TONES[toolClass] ?? TOOL_TONES["чтение"];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = spec.type;
  osc.frequency.setValueAtTime(spec.freq, atSec);
  gain.gain.setValueAtTime(0.0001, atSec);
  gain.gain.exponentialRampToValueAtTime(gainPeak, atSec + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, atSec + spec.dur);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(atSec);
  osc.stop(atSec + spec.dur + 0.02);
}

function scheduleProceduralSoundtrack(
  ctx: OfflineAudioContext,
  masterGain: GainNode,
  totalDurationSec: number,
  timeline: Timeline,
  signaturePair: [ToolClass, ToolClass] | null,
): void {
  const bpm = 112;
  const beatSec = 60 / bpm;
  const totalBeats = Math.ceil(totalDurationSec / beatSec);

  const bassNotes = [110.0, 87.31, 130.81, 98.0];
  const padChords = [
    [220.0, 261.63, 329.63],
    [174.61, 220.0, 261.63],
    [261.63, 329.63, 392.0],
    [196.0, 246.94, 293.66],
  ];

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1400, 0);
  filter.connect(masterGain);

  for (let b = 0; b < totalBeats; b++) {
    const t = b * beatSec;
    if (t >= totalDurationSec) break;
    const bar = Math.floor(b / 4);
    const beatInBar = b % 4;
    const chordIdx = bar % padChords.length;

    if (beatInBar === 0 || beatInBar === 2) {
      const kickOsc = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kickOsc.type = "sine";
      kickOsc.frequency.setValueAtTime(118, t);
      kickOsc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      kickGain.gain.setValueAtTime(0.26, t);
      kickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      kickOsc.connect(kickGain);
      kickGain.connect(masterGain);
      kickOsc.start(t);
      kickOsc.stop(t + 0.2);
    }

    if (beatInBar === 1 || beatInBar === 3) {
      const hatOsc = ctx.createOscillator();
      const hatGain = ctx.createGain();
      hatOsc.type = "triangle";
      hatOsc.frequency.setValueAtTime(4200, t);
      hatGain.gain.setValueAtTime(0.025, t);
      hatGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      hatOsc.connect(hatGain);
      hatGain.connect(masterGain);
      hatOsc.start(t);
      hatOsc.stop(t + 0.05);
    }

    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = "triangle";
    bassOsc.frequency.setValueAtTime(bassNotes[chordIdx]!, t);
    bassGain.gain.setValueAtTime(0.0001, t);
    bassGain.gain.linearRampToValueAtTime(0.11, t + 0.02);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, t + beatSec * 0.85);
    bassOsc.connect(bassGain);
    bassGain.connect(filter);
    bassOsc.start(t);
    bassOsc.stop(t + beatSec);

    if (beatInBar === 0) {
      const barDur = Math.min(beatSec * 4, totalDurationSec - t);
      for (const freq of padChords[chordIdx]!) {
        const padOsc = ctx.createOscillator();
        const padGain = ctx.createGain();
        padOsc.type = "sine";
        padOsc.frequency.setValueAtTime(freq, t);
        padGain.gain.setValueAtTime(0.0001, t);
        padGain.gain.linearRampToValueAtTime(0.032, t + 0.35);
        padGain.gain.setValueAtTime(0.032, t + Math.max(0.36, barDur - 0.3));
        padGain.gain.linearRampToValueAtTime(0.0001, t + barDur);
        padOsc.connect(padGain);
        padGain.connect(filter);
        padOsc.start(t);
        padOsc.stop(t + barDur + 0.05);
      }
    }
  }

  if (signaturePair) {
    const arsenalSeg = timeline.segments.find((s) => s.slide.type === "arsenal");
    if (arsenalSeg) {
      scheduleToolCue(ctx, masterGain, signaturePair[0], arsenalSeg.startSec + 0.9, 0.22);
      scheduleToolCue(ctx, masterGain, signaturePair[1], arsenalSeg.startSec + 1.5, 0.22);
    }
    const summarySeg = timeline.segments.find((s) => s.slide.type === "summary");
    if (summarySeg) {
      scheduleToolCue(ctx, masterGain, signaturePair[0], summarySeg.startSec + 0.45, 0.14);
      scheduleToolCue(ctx, masterGain, signaturePair[1], summarySeg.startSec + 0.85, 0.16);
    }
  }
}

export function computeRmsEnvelope30fps(
  buffer: AudioBuffer,
  totalDurationSec: number,
): Float32Array {
  const fps = 30;
  const totalFrames = Math.max(1, Math.ceil(totalDurationSec * fps));
  const out = new Float32Array(totalFrames);
  const ch0 = buffer.getChannelData(0);
  const samplesPerFrame = Math.max(1, Math.floor(buffer.sampleRate / fps));
  let peak = 0.001;

  for (let f = 0; f < totalFrames; f++) {
    const start = f * samplesPerFrame;
    const end = Math.min(ch0.length, start + samplesPerFrame);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const v = ch0[i]!;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    out[f] = rms;
    if (rms > peak) peak = rms;
  }

  let smooth = 0;
  for (let f = 0; f < totalFrames; f++) {
    const norm = Math.min(1, out[f]! / peak);
    smooth = smooth * 0.65 + norm * 0.35;
    out[f] = smooth;
  }
  return out;
}

export async function probeAudioDurationFromBlob(blob: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const el = document.createElement("audio");
    el.preload = "metadata";
    let done = false;
    const finish = (val: number | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      el.onloadedmetadata = null;
      el.onerror = null;
      el.src = "";
      URL.revokeObjectURL(url);
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), METADATA_PROBE_TIMEOUT_MS);
    el.onloadedmetadata = () => {
      const d = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
      finish(d);
    };
    el.onerror = () => finish(null);
    el.src = url;
  });
}

async function decodeValidatedAudioBlob(blob: Blob, i18n: RecapI18n): Promise<AudioBuffer> {
  if (blob.size > MAX_CUSTOM_AUDIO_BYTES) {
    throw new Error(i18n.t("player.audio.fileTooLarge", {
      size: i18n.number(blob.size / (1024 * 1024), { maximumFractionDigits: 1 }),
      limit: i18n.number(MAX_CUSTOM_AUDIO_BYTES / (1024 * 1024)),
    }));
  }
  const dur = await probeAudioDurationFromBlob(blob);
  if (dur === null) {
    throw new Error(i18n.t("player.audio.durationUnknown"));
  }
  if (dur > MAX_CUSTOM_AUDIO_DURATION_SEC) {
    throw new Error(i18n.t("player.audio.durationLimit", {
      duration: i18n.number(Math.round(dur / 60)),
      limit: i18n.number(MAX_CUSTOM_AUDIO_DURATION_SEC / 60),
    }));
  }
  const arrayBuf = await blob.arrayBuffer();
  const ctx = new AudioContext({ sampleRate: AUDIO_SAMPLE_RATE });
  try {
    return await ctx.decodeAudioData(arrayBuf);
  } catch (error) {
    throw new Error(i18n.t("player.audio.decodeFailed"), { cause: error });
  } finally {
    await ctx.close();
  }
}

export async function decodeAudioDataUrl(dataUrl: string, i18n = createI18n()): Promise<AudioBuffer> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return decodeValidatedAudioBlob(blob, i18n);
}

export async function decodeAudioFile(file: File, i18n = createI18n()): Promise<AudioBuffer> {
  return decodeValidatedAudioBlob(file, i18n);
}

export async function renderAudioTrack(opts: {
  payload: PublicRecapPayload;
  timeline: Timeline;
  customSourceBuffer?: AudioBuffer | null;
  customSourceLabel?: string;
  audioStartSec: number;
  muted: boolean;
}): Promise<RenderedAudioTrack> {
  const i18n = getPayloadI18n(opts.payload);
  const totalDurationSec = opts.timeline.totalDurationSec;
  const totalSamples = Math.max(1, Math.ceil(totalDurationSec * AUDIO_SAMPLE_RATE));
  const offline = new OfflineAudioContext(2, totalSamples, AUDIO_SAMPLE_RATE);

  if (opts.muted) {
    const silent = await offline.startRendering();
    return {
      buffer: silent,
      rmsEnvelope30fps: new Float32Array(Math.ceil(totalDurationSec * 30)),
      sourceLabel: i18n.t("player.audio.silent"),
    };
  }

  const master = offline.createGain();
  const fadeIn = Math.min(opts.payload.audio.fadeInSec, totalDurationSec * 0.25);
  const fadeOut = Math.min(opts.payload.audio.fadeOutSec, totalDurationSec * 0.35);

  master.gain.setValueAtTime(fadeIn > 0.01 ? 0.0001 : 0.9, 0);
  if (fadeIn > 0.01) {
    master.gain.linearRampToValueAtTime(0.9, fadeIn);
  }
  master.gain.setValueAtTime(0.9, Math.max(fadeIn, totalDurationSec - fadeOut));
  if (fadeOut > 0.01) {
    master.gain.linearRampToValueAtTime(0.0001, totalDurationSec);
  }
  master.connect(offline.destination);

  const behavior = opts.payload.stats.codexBehavior;
  const signaturePair = hasObservedCodexBehavior(behavior) ? behavior.signaturePair : null;
  let sourceLabel = i18n.t(signaturePair ? "player.audio.proceduralCodex" : "player.audio.procedural");
  let notice: string | undefined;

  if (opts.customSourceBuffer) {
    const srcDur = opts.customSourceBuffer.duration;
    let startSec = Math.max(0, opts.audioStartSec);
    if (startSec >= srcDur) {
      startSec = 0;
      notice = i18n.t("player.audio.offsetReset", { duration: i18n.number(Math.round(srcDur)) });
    }
    const availableSec = Math.max(0, srcDur - startSec);
    const playSec = Math.min(totalDurationSec, availableSec);

    const srcNode = offline.createBufferSource();
    srcNode.buffer = opts.customSourceBuffer;

    const clipGain = offline.createGain();
    clipGain.gain.setValueAtTime(1, 0);
    if (availableSec < totalDurationSec && playSec > 0.2) {
      const clipFade = Math.min(1.5, playSec * 0.3);
      clipGain.gain.setValueAtTime(1, Math.max(0, playSec - clipFade));
      clipGain.gain.linearRampToValueAtTime(0.0001, playSec);
      notice = i18n.t("player.audio.fadesOut", { duration: i18n.number(Math.round(playSec)) });
    }
    srcNode.connect(clipGain);
    clipGain.connect(master);
    srcNode.start(0, startSec, playSec);
    sourceLabel = opts.customSourceLabel || i18n.t("player.audio.custom");
  } else {
    scheduleProceduralSoundtrack(
      offline,
      master,
      totalDurationSec,
      opts.timeline,
      signaturePair,
    );
  }

  const rendered = await offline.startRendering();
  const rmsEnvelope30fps = computeRmsEnvelope30fps(rendered, totalDurationSec);
  return { buffer: rendered, rmsEnvelope30fps, sourceLabel, notice };
}
