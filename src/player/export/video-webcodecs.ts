import { createI18n, getPayloadI18n } from "../../shared/i18n.ts";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import type { PublicRecapPayload } from "../../shared/recap-schema.ts";
import { AUDIO_SAMPLE_RATE } from "../audio/engine.ts";
import { renderFrame, type RenderOverrides } from "../canvas/engine.ts";
import { CANVAS_H, CANVAS_W } from "../themes.ts";
import type { Timeline } from "../timeline.ts";
import { safeFileSlug, triggerBlobDownload } from "./png.ts";

export class WebCodecsEncoderError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "WebCodecsEncoderError";
  }
}

export interface VideoExportCapability {
  mode: "webcodecs-mp4" | "mediarecorder-mp4" | "mediarecorder-webm" | "unsupported";
  extension: "mp4" | "webm" | null;
  buttonLabel: string;
  detail: string;
  videoCodec?: string;
  muxerVideoCodec?: "avc" | "vp9";
  hardwareAcceleration?: HardwareAcceleration;
  audioCodec?: string;
  muxerAudioCodec?: "aac" | "opus";
  audioChannels?: number;
  mediaRecorderMime?: string;
}

export interface DetectVideoExportOptions {
  forceMediaRecorder?: boolean;
  preferSoftware?: boolean;
}

const WEBCODECS_VIDEO_CANDIDATES: Array<{ codec: string; muxerCodec: "avc" | "vp9"; label: string }> = [
  { codec: "avc1.640028", muxerCodec: "avc", label: "H.264 High" }, // Level 4.0 (1080x1920 @ 30fps)
  { codec: "avc1.4D0028", muxerCodec: "avc", label: "H.264 Main" },
  { codec: "avc1.42E028", muxerCodec: "avc", label: "H.264 Baseline" },
  { codec: "avc1.420028", muxerCodec: "avc", label: "H.264" },
  { codec: "vp09.00.40.08", muxerCodec: "vp9", label: "VP9" }, // Open-source Chromium/Linux fallback inside MP4
  { codec: "vp09.00.41.08", muxerCodec: "vp9", label: "VP9" },
];

const WEBCODECS_AUDIO_CANDIDATES: Array<{ codec: string; muxerCodec: "aac" | "opus"; label: string }> = [
  { codec: "mp4a.40.2", muxerCodec: "aac", label: "AAC" },
  { codec: "opus", muxerCodec: "opus", label: "Opus" }, // Linux / Windows VDI without AAC encoder
];

const MEDIARECORDER_MP4_CANDIDATES = [
  "video/mp4;codecs=avc1.42E028,mp4a.40.2",
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4;codecs=avc1,opus",
  "video/mp4;codecs=vp9,opus",
  "video/mp4",
];

const MEDIARECORDER_WEBM_CANDIDATES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export async function detectVideoExportCapability(
  options: boolean | DetectVideoExportOptions = false,
  i18n = createI18n(),
): Promise<VideoExportCapability> {
  const opts: DetectVideoExportOptions =
    typeof options === "boolean" ? { forceMediaRecorder: options } : options;
  const forceMediaRecorder = Boolean(opts.forceMediaRecorder);
  const preferSoftware = Boolean(opts.preferSoftware);

  let webcodecsSkipReason = "";

  if (
    !forceMediaRecorder &&
    typeof VideoEncoder !== "undefined" &&
    typeof AudioEncoder !== "undefined" &&
    typeof VideoFrame !== "undefined" &&
    typeof AudioData !== "undefined"
  ) {
    const accelModes: HardwareAcceleration[] = preferSoftware
      ? ["prefer-software"]
      : ["no-preference", "prefer-software"];

    let pickedVideo:
      | { codec: string; muxerCodec: "avc" | "vp9"; label: string; accel: HardwareAcceleration }
      | undefined;

    for (const accel of accelModes) {
      for (const cand of WEBCODECS_VIDEO_CANDIDATES) {
        try {
          const res = await VideoEncoder.isConfigSupported({
            codec: cand.codec,
            width: CANVAS_W,
            height: CANVAS_H,
            bitrate: 8_000_000,
            framerate: 30,
            hardwareAcceleration: accel,
          });
          if (res.supported) {
            pickedVideo = { ...cand, accel };
            break;
          }
        } catch {
          // try next
        }
      }
      if (pickedVideo) break;
    }

    let pickedAudio:
      | { codec: string; muxerCodec: "aac" | "opus"; label: string; channels: number }
      | undefined;

    if (pickedVideo) {
      for (const cand of WEBCODECS_AUDIO_CANDIDATES) {
        for (const ch of [2, 1]) {
          try {
            const res = await AudioEncoder.isConfigSupported({
              codec: cand.codec,
              sampleRate: AUDIO_SAMPLE_RATE,
              numberOfChannels: ch,
              bitrate: 128_000,
            });
            if (res.supported) {
              pickedAudio = { ...cand, channels: ch };
              break;
            }
          } catch {
            // try next
          }
        }
        if (pickedAudio) break;
      }
    }

    if (pickedVideo && pickedAudio) {
      const modeKey = pickedVideo.accel === "prefer-software" ? "player.export.webcodecsSoftwareMp4" : "player.export.webcodecsMp4";
      return {
        mode: "webcodecs-mp4",
        extension: "mp4",
        buttonLabel: i18n.t("player.export.downloadMp4"),
        detail: i18n.t(modeKey, { video: pickedVideo.label, audio: pickedAudio.label }),
        videoCodec: pickedVideo.codec,
        muxerVideoCodec: pickedVideo.muxerCodec,
        hardwareAcceleration: pickedVideo.accel,
        audioCodec: pickedAudio.codec,
        muxerAudioCodec: pickedAudio.muxerCodec,
        audioChannels: pickedAudio.channels,
      };
    }

    webcodecsSkipReason = !pickedVideo
      ? i18n.t("player.export.missingVideoEncoder")
      : i18n.t("player.export.missingAudioEncoder");
  } else if (!forceMediaRecorder) {
    webcodecsSkipReason =
      typeof window !== "undefined" && !window.isSecureContext
        ? i18n.t("player.export.webcodecsInsecure")
        : i18n.t("player.export.webcodecsUnsupported");
  }

  if (typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function") {
    for (const mime of MEDIARECORDER_MP4_CANDIDATES) {
      if (MediaRecorder.isTypeSupported(mime)) {
        return {
          mode: "mediarecorder-mp4",
          extension: "mp4",
          buttonLabel: i18n.t("player.export.downloadMp4"),
          detail: i18n.t("player.export.mediaRecorderMp4", { mime }),
          mediaRecorderMime: mime,
        };
      }
    }
    for (const mime of MEDIARECORDER_WEBM_CANDIDATES) {
      if (MediaRecorder.isTypeSupported(mime)) {
        const method = i18n.t("player.export.mediaRecorderWebm", { mime });
        return {
          mode: "mediarecorder-webm",
          extension: "webm",
          buttonLabel: i18n.t("player.export.downloadWebm"),
          detail: i18n.t("player.export.mediaRecorderFallback", {
            method,
            reason: webcodecsSkipReason || i18n.t("player.export.mp4Unavailable"),
          }),
          mediaRecorderMime: mime,
        };
      }
    }
  }

  return {
    mode: "unsupported",
    extension: null,
    buttonLabel: i18n.t("player.export.videoUnavailable"),
    detail: i18n.t("player.export.videoUnavailableDetails"),
  };
}

function yieldTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function exportVideoWebCodecs(opts: {
  payload: PublicRecapPayload;
  timeline: Timeline;
  audioBuffer: AudioBuffer;
  rmsEnvelope30fps: Float32Array;
  overrides: RenderOverrides;
  capability: VideoExportCapability;
  signal: AbortSignal;
  onProgress: (pct: number, label: string) => void;
}): Promise<string> {
  const i18n = getPayloadI18n(opts.payload);
  const fps = 30;
  const totalFrames = Math.max(1, Math.round(opts.timeline.totalDurationSec * fps));
  const frameDurationUs = Math.round(1_000_000 / fps);
  const channels = opts.capability.audioChannels ?? 2;
  const sampleRate = opts.audioBuffer.sampleRate;

  const muxerVideoCodec = opts.capability.muxerVideoCodec ?? "avc";
  const muxerAudioCodec = opts.capability.muxerAudioCodec ?? "aac";

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: muxerVideoCodec, width: CANVAS_W, height: CANVAS_H },
    audio: { codec: muxerAudioCodec, numberOfChannels: channels, sampleRate },
    fastStart: "in-memory",
    firstTimestampBehavior: "offset",
  });

  let encoderError: WebCodecsEncoderError | null = null;
  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;

  try {
    try {
      videoEncoder = new VideoEncoder({
        output: (chunk, meta) => {
          muxer.addVideoChunk(chunk, meta);
        },
        error: (err) => {
          encoderError = new WebCodecsEncoderError(i18n.t("player.export.encodingFailed"), err);
        },
      });

      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          muxer.addAudioChunk(chunk, meta);
        },
        error: (err) => {
          encoderError = new WebCodecsEncoderError(i18n.t("player.export.encodingFailed"), err);
        },
      });

      videoEncoder.configure({
        codec: opts.capability.videoCodec ?? "avc1.640028",
        width: CANVAS_W,
        height: CANVAS_H,
        bitrate: 8_000_000,
        framerate: fps,
        hardwareAcceleration: opts.capability.hardwareAcceleration ?? "no-preference",
      });

      audioEncoder.configure({
        codec: opts.capability.audioCodec ?? "mp4a.40.2",
        sampleRate,
        numberOfChannels: channels,
        bitrate: 128_000,
      });
    } catch (err) {
      throw new WebCodecsEncoderError(i18n.t("player.export.encodingFailed"), err);
    }

    const offscreen = document.createElement("canvas");
    offscreen.width = CANVAS_W;
    offscreen.height = CANVAS_H;
    const ctx = offscreen.getContext("2d");
    if (!ctx) throw new Error(i18n.t("player.export.canvasUnavailable"));

    // 1. Encode PCM audio from exact sample offset (shared t = 0)
    const totalSamples = Math.min(
      opts.audioBuffer.length,
      Math.round(opts.timeline.totalDurationSec * sampleRate),
    );
    const ch0 = opts.audioBuffer.getChannelData(0);
    const ch1 = opts.audioBuffer.numberOfChannels > 1 ? opts.audioBuffer.getChannelData(1) : ch0;
    const chunkFrames = muxerAudioCodec === "opus" ? 960 : 1024;

    for (let offset = 0; offset < totalSamples; offset += chunkFrames) {
      if (opts.signal.aborted) throw new DOMException("Cancelled", "AbortError");
      if (encoderError) throw encoderError;

      const count = Math.min(chunkFrames, totalSamples - offset);
      const planar = new Float32Array(count * channels);
      planar.set(ch0.subarray(offset, offset + count), 0);
      if (channels === 2) {
        planar.set(ch1.subarray(offset, offset + count), count);
      }

      const audioData = new AudioData({
        format: "f32-planar",
        sampleRate,
        numberOfFrames: count,
        numberOfChannels: channels,
        timestamp: Math.round((offset * 1_000_000) / sampleRate),
        data: planar,
      });

      while (audioEncoder.encodeQueueSize > 8) {
        if (opts.signal.aborted) {
          audioData.close();
          throw new DOMException("Cancelled", "AbortError");
        }
        await yieldTick();
      }
      audioEncoder.encode(audioData);
      audioData.close();
    }

    // 2. Encode exact frame-by-frame video (1080x1920 @ 30fps, shared t = 0)
    for (let f = 0; f < totalFrames; f++) {
      if (opts.signal.aborted) throw new DOMException("Cancelled", "AbortError");
      if (encoderError) throw encoderError;

      const timeSec = f / fps;
      const energy = opts.rmsEnvelope30fps[f] ?? 0;
      renderFrame(ctx, opts.payload, opts.timeline, timeSec, energy, opts.overrides);

      const timestampUs = Math.round((f * 1_000_000) / fps);
      const frame = new VideoFrame(offscreen, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      while (videoEncoder.encodeQueueSize > 5) {
        if (opts.signal.aborted) {
          frame.close();
          throw new DOMException("Cancelled", "AbortError");
        }
        await yieldTick();
      }

      const keyFrame = f % (fps * 2) === 0;
      videoEncoder.encode(frame, { keyFrame });
      frame.close();

      if (f % 15 === 0 || f === totalFrames - 1) {
        const pct = Math.round(((f + 1) / totalFrames) * 95);
        opts.onProgress(pct, i18n.t("player.export.renderProgress", {
          frame: i18n.number(f + 1),
          total: i18n.number(totalFrames),
          percent: i18n.number(pct / 100, { style: "percent" }),
        }));
        await yieldTick();
      }
    }

    if (opts.signal.aborted) throw new DOMException("Cancelled", "AbortError");
    opts.onProgress(97, i18n.t("player.export.finalizingMp4"));
    await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);

    // Re-check abort & error AFTER flush and BEFORE finalize/download!
    if (opts.signal.aborted) throw new DOMException("Cancelled", "AbortError");
    if (encoderError) throw encoderError;

    muxer.finalize();
    if (opts.signal.aborted) throw new DOMException("Cancelled", "AbortError");

    const mp4Blob = new Blob([target.buffer], { type: "video/mp4" });
    const yearSlug = safeFileSlug(opts.payload.meta.yearLabel, "recap");
    const filename = `vibe-recap-${yearSlug}.mp4`;
    triggerBlobDownload(mp4Blob, filename);
    opts.onProgress(100, i18n.t("player.export.doneFile", { file: filename }));
    return filename;
  } finally {
    try {
      if (videoEncoder && videoEncoder.state !== "closed") videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder && audioEncoder.state !== "closed") audioEncoder.close();
    } catch {
      // ignore
    }
  }
}
