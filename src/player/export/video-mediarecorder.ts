import { getPayloadI18n } from "../../shared/i18n.ts";
import type { PublicRecapPayload } from "../../shared/recap-schema.ts";
import { renderFrame, type RenderOverrides } from "../canvas/engine.ts";
import { CANVAS_H, CANVAS_W } from "../themes.ts";
import type { Timeline } from "../timeline.ts";
import { safeFileSlug, triggerBlobDownload } from "./png.ts";
import type { VideoExportCapability } from "./video-webcodecs.ts";

export async function exportVideoMediaRecorder(opts: {
  payload: PublicRecapPayload;
  timeline: Timeline;
  audioBuffer: AudioBuffer;
  rmsEnvelope30fps: Float32Array;
  overrides: RenderOverrides;
  capability: VideoExportCapability;
  signal: AbortSignal;
  onProgress: (pct: number, label: string) => void;
}): Promise<string> {
  if (opts.signal.aborted) {
    throw new DOMException("Cancelled", "AbortError");
  }

  const i18n = getPayloadI18n(opts.payload);
  const mime = opts.capability.mediaRecorderMime ?? "video/webm";
  const ext = opts.capability.extension ?? "webm";
  const totalSec = opts.timeline.totalDurationSec;

  const offscreen = document.createElement("canvas");
  offscreen.width = CANVAS_W;
  offscreen.height = CANVAS_H;
  const ctx = offscreen.getContext("2d");
  if (!ctx) throw new Error(i18n.t("player.export.canvasUnavailable"));

  const audioCtx = new AudioContext({ sampleRate: opts.audioBuffer.sampleRate });
  let combined: MediaStream | null = null;
  let srcNode: AudioBufferSourceNode | null = null;
  let recorder: MediaRecorder | null = null;
  let rafId = 0;

  const cleanupResources = async () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (srcNode) {
      try {
        srcNode.stop();
      } catch {
        // ignore
      }
      srcNode = null;
    }
    if (combined) {
      combined.getTracks().forEach((t) => t.stop());
      combined = null;
    }
    try {
      if (audioCtx.state !== "closed") await audioCtx.close();
    } catch {
      // ignore
    }
  };

  return new Promise<string>((resolve, reject) => {
    let finished = false;
    let hadError = false;

    const settleResolve = (val: string) => {
      if (finished) return;
      finished = true;
      opts.signal.removeEventListener("abort", onAbort);
      resolve(val);
    };

    const settleReject = (err: Error) => {
      if (finished) return;
      finished = true;
      opts.signal.removeEventListener("abort", onAbort);
      reject(err);
    };

    const onAbort = () => {
      hadError = true;
      try {
        if (recorder && recorder.state === "recording") recorder.stop();
      } catch {
        // ignore
      }
      void cleanupResources().finally(() => {
        settleReject(new DOMException("Cancelled", "AbortError"));
      });
    };

    // Register abort BEFORE the very first await (including audioCtx.resume()!)
    opts.signal.addEventListener("abort", onAbort, { once: true });

    const startRecording = async () => {
      try {
        if (audioCtx.state === "suspended") {
          await audioCtx.resume();
        }
        if (opts.signal.aborted || finished) {
          await cleanupResources();
          settleReject(new DOMException("Cancelled", "AbortError"));
          return;
        }

        const dest = audioCtx.createMediaStreamDestination();
        srcNode = audioCtx.createBufferSource();
        srcNode.buffer = opts.audioBuffer;
        srcNode.connect(dest);

        const canvasStream = offscreen.captureStream(30);
        combined = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...dest.stream.getAudioTracks(),
        ]);

        recorder = new MediaRecorder(combined, {
          mimeType: mime,
          videoBitsPerSecond: 6_500_000,
        });
      } catch (err) {
        hadError = true;
        await cleanupResources();
        settleReject(new Error(i18n.t("player.export.mediaRecorderStartFailed", { mime }), { cause: err }));
        return;
      }

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onerror = (ev) => {
        hadError = true;
        try {
          if (recorder && recorder.state === "recording") recorder.stop();
        } catch {
          // ignore
        }
        void cleanupResources().finally(() => {
          settleReject(new Error(i18n.t("player.export.mediaRecorderFailed"), { cause: ev }));
        });
      };

      recorder.onstop = () => {
        void cleanupResources().finally(() => {
          // Strictly forbid download if error or abort already occurred!
          if (hadError || finished || opts.signal.aborted) {
            settleReject(new DOMException("Cancelled", "AbortError"));
            return;
          }
          const blob = new Blob(chunks, { type: mime });
          const yearSlug = safeFileSlug(opts.payload.meta.yearLabel, "recap");
          const filename = `vibe-recap-${yearSlug}.${ext}`;
          triggerBlobDownload(blob, filename);
          opts.onProgress(100, i18n.t("player.export.doneFile", { file: filename }));
          settleResolve(filename);
        });
      };

      renderFrame(ctx, opts.payload, opts.timeline, 0, opts.rmsEnvelope30fps[0] ?? 0, opts.overrides);

      const startCtxTime = audioCtx.currentTime + 0.05;
      srcNode.start(startCtxTime);
      try {
        recorder.start(250);
      } catch (err) {
        hadError = true;
        void cleanupResources().finally(() => {
          settleReject(new Error(i18n.t("player.export.mediaRecorderStartFailed", { mime }), { cause: err }));
        });
        return;
      }

      const tick = () => {
        if (finished || hadError || opts.signal.aborted) return;
        const elapsed = Math.max(0, audioCtx.currentTime - startCtxTime);
        const frameIdx = Math.min(
          opts.rmsEnvelope30fps.length - 1,
          Math.floor(elapsed * 30),
        );
        renderFrame(
          ctx,
          opts.payload,
          opts.timeline,
          Math.min(elapsed, totalSec),
          opts.rmsEnvelope30fps[frameIdx] ?? 0,
          opts.overrides,
        );

        const pct = Math.min(99, Math.round((elapsed / totalSec) * 100));
        opts.onProgress(
          pct,
          i18n.t("player.export.mediaRecorderProgress", {
            format: ext.toUpperCase(),
            elapsed: i18n.number(Math.floor(elapsed)),
            total: i18n.number(Math.ceil(totalSec)),
          }),
        );

        if (elapsed >= totalSec) {
          if (recorder && recorder.state === "recording") recorder.stop();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    void startRecording();
  });
}
