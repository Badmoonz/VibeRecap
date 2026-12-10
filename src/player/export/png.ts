import { getPayloadI18n } from "../../shared/i18n.ts";
import type { PublicRecapPayload } from "../../shared/recap-schema.ts";
import { renderFrame, type RenderOverrides } from "../canvas/engine.ts";
import { CANVAS_H, CANVAS_W } from "../themes.ts";
import type { SlideSegment, Timeline } from "../timeline.ts";
import { createZipStore, type ZipEntry } from "./zip-store.ts";

export function safeFileSlug(raw: string, fallback = "item"): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/\.+/g, ".")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 32);
  return cleaned || fallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function renderSlidePosterBlob(
  payload: PublicRecapPayload,
  timeline: Timeline,
  segment: SlideSegment,
  overrides: RenderOverrides,
  rmsEnvelope30fps?: Float32Array,
): Promise<Blob> {
  const i18n = getPayloadI18n(payload);
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(i18n.t("player.export.canvasUnavailable"));

  const frameIdx = Math.min(
    (rmsEnvelope30fps?.length ?? 1) - 1,
    Math.max(0, Math.floor(segment.posterTimeSec * 30)),
  );
  const energy = rmsEnvelope30fps ? (rmsEnvelope30fps[frameIdx] ?? 0) : 0;
  renderFrame(ctx, payload, timeline, segment.posterTimeSec, energy, overrides);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error(i18n.t("player.export.pngEncodingFailed")));
      else resolve(blob);
    }, "image/png");
  });
}

export async function exportSingleSlidePng(
  payload: PublicRecapPayload,
  timeline: Timeline,
  segment: SlideSegment,
  overrides: RenderOverrides,
  rmsEnvelope30fps?: Float32Array,
): Promise<string> {
  const blob = await renderSlidePosterBlob(
    payload,
    timeline,
    segment,
    overrides,
    rmsEnvelope30fps,
  );
  const num = String(segment.index + 1).padStart(2, "0");
  const yearSlug = safeFileSlug(payload.meta.yearLabel, "recap");
  const slideSlug = safeFileSlug(segment.slide.id, `slide-${num}`);
  const filename = `vibe-recap-${yearSlug}-${num}-${slideSlug}.png`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function exportAllSlidesZip(
  payload: PublicRecapPayload,
  timeline: Timeline,
  overrides: RenderOverrides,
  options?: {
    rmsEnvelope30fps?: Float32Array;
    signal?: AbortSignal;
    onProgress?: (done: number, total: number) => void;
  },
): Promise<string> {
  const entries: ZipEntry[] = [];
  const total = timeline.segments.length;

  for (let i = 0; i < total; i++) {
    if (options?.signal?.aborted) {
      throw new DOMException("Cancelled", "AbortError");
    }
    const seg = timeline.segments[i]!;
    const blob = await renderSlidePosterBlob(
      payload,
      timeline,
      seg,
      overrides,
      options?.rmsEnvelope30fps,
    );
    if (options?.signal?.aborted) {
      throw new DOMException("Cancelled", "AbortError");
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const num = String(i + 1).padStart(2, "0");
    const slideSlug = safeFileSlug(seg.slide.id, `slide-${num}`);
    entries.push({
      name: `${num}-${slideSlug}.png`,
      data: bytes,
    });
    options?.onProgress?.(i + 1, total);
  }

  if (options?.signal?.aborted) {
    throw new DOMException("Cancelled", "AbortError");
  }

  const zipBytes = createZipStore(entries);
  const zipBlob = new Blob([zipBytes], { type: "application/zip" });
  const yearSlug = safeFileSlug(payload.meta.yearLabel, "recap");
  const filename = `vibe-recap-${yearSlug}-slides.zip`;
  triggerBlobDownload(zipBlob, filename);
  return filename;
}
