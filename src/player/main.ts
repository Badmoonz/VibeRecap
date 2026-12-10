import { getPayloadI18n, type RecapI18n, type UiLabelKey } from "../shared/i18n.ts";
import { formatPlayerClock } from "../shared/i18n-player.ts";
import type { PublicRecapPayload, ThemePreset } from "../shared/recap-schema.ts";
import {
  AUDIO_SAMPLE_RATE,
  decodeAudioDataUrl,
  decodeAudioFile,
  renderAudioTrack,
  type RenderedAudioTrack,
} from "./audio/engine.ts";
import { renderFrame, type RenderOverrides } from "./canvas/engine.ts";
import { exportAllSlidesZip, exportSingleSlidePng } from "./export/png.ts";
import { exportVideoMediaRecorder } from "./export/video-mediarecorder.ts";
import {
  detectVideoExportCapability,
  exportVideoWebCodecs,
  WebCodecsEncoderError,
  type VideoExportCapability,
} from "./export/video-webcodecs.ts";
import { THEME_PALETTES } from "./themes.ts";
import { buildTimeline, locateSlide } from "./timeline.ts";

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

const themeLabels = {
  "vibe-dark": "player.theme.vibe-dark",
  "cyber-violet": "player.theme.cyber-violet",
  "minimal-mono": "player.theme.minimal-mono",
  "neon-wrapped": "player.theme.neon-wrapped",
} satisfies Record<ThemePreset, UiLabelKey>;

function bundledTrackLabel(track: { id: string; label: string }, i18n: RecapI18n): string {
  switch (track.id) {
    case "vibe-beat-1": return i18n.t("player.audio.vibe-beat-1");
    case "vibe-beat-2": return i18n.t("player.audio.vibe-beat-2");
    case "vibe-beat-3": return i18n.t("player.audio.vibe-beat-3");
    default: return track.label;
  }
}

// Safe DOM status setter — strictly uses textContent & DOM nodes (ZERO innerHTML!)
function setStatusBox(
  box: HTMLElement,
  boldPrefix: string | null,
  body: string,
  codeText?: string,
): void {
  box.textContent = "";
  if (boldPrefix) {
    const strong = document.createElement("strong");
    strong.textContent = boldPrefix;
    box.appendChild(strong);
    box.appendChild(document.createTextNode(" "));
  }
  if (body) {
    box.appendChild(document.createTextNode(body));
  }
  if (codeText) {
    if (body) box.appendChild(document.createTextNode(" "));
    const code = document.createElement("code");
    code.dir = "ltr";
    code.textContent = codeText;
    box.appendChild(code);
  }
}

async function boot(): Promise<void> {
  const payloadEl = document.getElementById("recap-payload");
  if (!payloadEl?.textContent) throw new Error("Missing #recap-payload JSON");
  const payload = JSON.parse(payloadEl.textContent) as PublicRecapPayload;
  const i18n = getPayloadI18n(payload);
  const timeline = buildTimeline(payload.slides);

  const canvas = byId<HTMLCanvasElement>("recap-canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(i18n.t("player.export.canvasUnavailable"));

  const storyBarsEl = byId<HTMLDivElement>("story-bars");
  const btnPrev = byId<HTMLButtonElement>("btn-prev");
  const btnPlay = byId<HTMLButtonElement>("btn-play");
  const btnNext = byId<HTMLButtonElement>("btn-next");
  const btnRestart = byId<HTMLButtonElement>("btn-restart");
  const slideCounterEl = byId<HTMLDivElement>("slide-counter");
  const themePillsEl = byId<HTMLDivElement>("theme-pills");

  const selectAudioTrack = byId<HTMLSelectElement>("select-audio-track");
  const btnMute = byId<HTMLButtonElement>("btn-mute");
  const btnPickAudio = byId<HTMLButtonElement>("btn-pick-audio");
  const inputAudio = byId<HTMLInputElement>("input-audio");
  const audioStartRow = byId<HTMLDivElement>("audio-start-row");
  const inputAudioStart = byId<HTMLInputElement>("input-audio-start");
  const audioStartVal = byId<HTMLSpanElement>("audio-start-val");
  const audioInfo = byId<HTMLDivElement>("audio-info");

  const btnExportVideo = byId<HTMLButtonElement>("btn-export-video");
  const exportCancelRow = byId<HTMLDivElement>("export-cancel-row");
  const btnCancelExport = byId<HTMLButtonElement>("btn-cancel-export");
  const progressTrack = byId<HTMLDivElement>("export-progress-track");
  const progressFill = byId<HTMLDivElement>("export-progress-fill");
  const btnExportPng = byId<HTMLButtonElement>("btn-export-png");
  const btnExportZip = byId<HTMLButtonElement>("btn-export-zip");
  const exportStatus = byId<HTMLDivElement>("export-status");

  // Story progress bars
  const barFills: HTMLDivElement[] = [];
  timeline.segments.forEach(() => {
    const bar = document.createElement("div");
    bar.className = "story-bar";
    const fill = document.createElement("div");
    fill.className = "story-bar-fill";
    bar.appendChild(fill);
    storyBarsEl.appendChild(bar);
    barFills.push(fill);
  });

  let activeTheme: ThemePreset = payload.theme.preset;
  let bgImage: HTMLImageElement | null = null;
  let currentTimeSec = 0;
  let isPlaying = true;
  let lastRafMs = performance.now();
  let needsDraw = true;

  let muted = payload.audio.mode === "mute";
  let audioStartSec = payload.audio.audioStartSec || 0;
  let customAudioBuffer: AudioBuffer | null = null;
  let customAudioLabel: string | undefined = payload.audio.customAudioLabel;
  let customAudioErrorNotice: string | null = null;
  let renderedTrack: RenderedAudioTrack | null = null;

  // Race-safe audio rebuild tracking
  let audioBuildSeq = 0;
  let pendingAudioBuild: Promise<void> = Promise.resolve();

  let liveAudioCtx: AudioContext | null = null;
  let liveSourceNode: AudioBufferSourceNode | null = null;
  let audioPlayStartCtxTime = 0;
  let audioPlayStartOffset = 0;

  const getOverrides = (): RenderOverrides => ({
    themePreset: activeTheme,
    bgImage,
  });

  const drawNow = () => {
    needsDraw = false;
    const frameIdx = Math.min(
      (renderedTrack?.rmsEnvelope30fps.length ?? 1) - 1,
      Math.max(0, Math.floor(currentTimeSec * 30)),
    );
    const energy = renderedTrack?.rmsEnvelope30fps[frameIdx] ?? 0;
    renderFrame(ctx, payload, timeline, currentTimeSec, energy, getOverrides());

    const loc = locateSlide(timeline, currentTimeSec);
    barFills.forEach((fill, idx) => {
      if (idx < loc.segment.index) fill.style.width = "100%";
      else if (idx === loc.segment.index) fill.style.width = `${(loc.progress * 100).toFixed(1)}%`;
      else fill.style.width = "0%";
    });

    slideCounterEl.textContent = i18n.t("player.controls.slideCounter", {
      current: i18n.number(loc.segment.index + 1),
      total: i18n.number(timeline.segments.length),
      elapsed: formatPlayerClock(currentTimeSec, i18n),
      duration: formatPlayerClock(timeline.totalDurationSec, i18n),
    });
  };

  if (payload.theme.backgroundImageDataUrl) {
    bgImage = new Image();
    bgImage.onload = () => {
      needsDraw = true;
      drawNow();
    };
    bgImage.src = payload.theme.backgroundImageDataUrl;
  }

  const renderThemePills = () => {
    themePillsEl.textContent = "";
    (Object.keys(THEME_PALETTES) as ThemePreset[]).forEach((preset) => {
      const btn = document.createElement("button");
      btn.textContent = i18n.t(themeLabels[preset]);
      if (preset === activeTheme) btn.classList.add("active");
      btn.onclick = () => {
        activeTheme = preset;
        renderThemePills();
        drawNow();
      };
      themePillsEl.appendChild(btn);
    });
  };
  renderThemePills();

  const stopLiveAudio = () => {
    if (liveSourceNode) {
      try {
        liveSourceNode.stop();
      } catch {
        // ignore
      }
      liveSourceNode.disconnect();
      liveSourceNode = null;
    }
  };

  const startLiveAudioFrom = (offsetSec: number) => {
    stopLiveAudio();
    if (muted || !renderedTrack) return;
    try {
      if (!liveAudioCtx) {
        liveAudioCtx = new AudioContext({ sampleRate: AUDIO_SAMPLE_RATE });
      }
      const launch = () => {
        if (muted || !isPlaying || !renderedTrack || !liveAudioCtx) return;
        stopLiveAudio();
        const src = liveAudioCtx.createBufferSource();
        src.buffer = renderedTrack.buffer;
        src.connect(liveAudioCtx.destination);
        const clamped = Math.max(0, Math.min(timeline.totalDurationSec - 0.05, currentTimeSec));
        src.start(0, clamped);
        liveSourceNode = src;
        audioPlayStartCtxTime = liveAudioCtx.currentTime;
        audioPlayStartOffset = clamped;
      };
      if (liveAudioCtx.state === "suspended") {
        void liveAudioCtx.resume().then(launch).catch(() => {});
      } else {
        currentTimeSec = Math.max(0, Math.min(timeline.totalDurationSec, offsetSec));
        launch();
      }
    } catch {
      // Autoplay policies may block until first user gesture
    }
  };

  const rebuildAudio = (): Promise<void> => {
    const seq = ++audioBuildSeq;
    const reqMuted = muted;
    const reqStart = audioStartSec;
    const reqBuf = customAudioBuffer;
    const reqLabel = customAudioLabel;

    const job = (async () => {
      const track = await renderAudioTrack({
        payload,
        timeline,
        customSourceBuffer: reqBuf,
        customSourceLabel: reqLabel,
        audioStartSec: reqStart,
        muted: reqMuted,
      });
      // Discard stale out-of-order render!
      if (seq !== audioBuildSeq) return;
      renderedTrack = track;

      const parts: string[] = [track.sourceLabel];
      if (track.notice) parts.push(track.notice);
      if (customAudioErrorNotice) parts.push(`⚠ ${customAudioErrorNotice}`);
      audioInfo.textContent = parts.join(" · ");
      btnMute.textContent = i18n.t(muted ? "player.audio.muteOff" : "player.audio.muteOn");
      btnMute.setAttribute("aria-pressed", String(muted));

      if (isPlaying && !muted) {
        startLiveAudioFrom(currentTimeSec);
      } else {
        stopLiveAudio();
      }
      drawNow();
    })();

    pendingAudioBuild = job;
    return job;
  };

  // Audio track selector + cache for bundled & user tracks
  const bundledTracks = payload.audio.bundledTracks ?? [];
  const decodedCache = new Map<string, AudioBuffer>();
  let uploadedBuffer: AudioBuffer | null = null;
  let uploadedLabel = "";
  let selectedTrackKey = "procedural";

  const renderAudioSelector = () => {
    selectAudioTrack.textContent = "";
    const addOpt = (value: string, label: string) => {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      selectAudioTrack.appendChild(opt);
    };
    for (const tr of bundledTracks) {
      addOpt(`bundled:${tr.id}`, bundledTrackLabel(tr, i18n));
    }
    if (payload.audio.customAudioDataUrl) {
      addOpt("embedded", payload.audio.customAudioLabel || i18n.t("player.audio.embedded"));
    }
    if (uploadedBuffer && uploadedLabel) {
      addOpt("uploaded", uploadedLabel);
    }
    addOpt("procedural", i18n.t("player.audio.procedural"));
    selectAudioTrack.value = selectedTrackKey;
  };

  const syncAudioStartSlider = (buf: AudioBuffer | null, startSec: number) => {
    if (!buf) {
      audioStartRow.style.display = "none";
      return;
    }
    const maxStart = Math.max(0, Math.floor(buf.duration - 1));
    const clamped = Math.max(0, Math.min(maxStart, Math.round(startSec)));
    audioStartSec = clamped;
    audioStartRow.style.display = "flex";
    inputAudioStart.max = String(maxStart);
    inputAudioStart.value = String(clamped);
    audioStartVal.textContent = i18n.t("player.audio.seconds", { count: i18n.number(clamped) });
  };

  const activateTrackByKey = async (key: string, preserveStartSec = false): Promise<void> => {
    selectedTrackKey = key;
    renderAudioSelector();
    customAudioErrorNotice = null;

    if (key === "procedural") {
      customAudioBuffer = null;
      customAudioLabel = undefined;
      syncAudioStartSlider(null, 0);
      await rebuildAudio();
      return;
    }

    if (key === "uploaded" && uploadedBuffer) {
      customAudioBuffer = uploadedBuffer;
      customAudioLabel = uploadedLabel;
      syncAudioStartSlider(uploadedBuffer, preserveStartSec ? audioStartSec : 0);
      await rebuildAudio();
      return;
    }

    if (key === "embedded" && payload.audio.customAudioDataUrl) {
      try {
        let buf = decodedCache.get("embedded");
        if (!buf) {
          buf = await decodeAudioDataUrl(payload.audio.customAudioDataUrl, i18n);
          decodedCache.set("embedded", buf);
        }
        customAudioBuffer = buf;
        customAudioLabel = payload.audio.customAudioLabel || i18n.t("player.audio.embedded");
        syncAudioStartSlider(buf, preserveStartSec ? audioStartSec : payload.audio.audioStartSec || 0);
      } catch (err) {
        console.warn(err);
        customAudioBuffer = null;
        customAudioErrorNotice = i18n.t("player.audio.embeddedDecodeFailed");
        syncAudioStartSlider(null, 0);
      }
      await rebuildAudio();
      return;
    }

    if (key.startsWith("bundled:")) {
      const id = key.slice("bundled:".length);
      const spec = bundledTracks.find((t) => t.id === id);
      if (spec) {
        const label = bundledTrackLabel(spec, i18n);
        try {
          let buf = decodedCache.get(key);
          if (!buf) {
            audioInfo.textContent = i18n.t("player.audio.loadingTrack", { name: label });
            buf = await decodeAudioDataUrl(spec.dataUrl, i18n);
            decodedCache.set(key, buf);
          }
          customAudioBuffer = buf;
          customAudioLabel = label;
          syncAudioStartSlider(buf, preserveStartSec ? audioStartSec : spec.defaultStartSec);
        } catch (err) {
          console.warn(err);
          customAudioBuffer = null;
          customAudioErrorNotice = i18n.t("player.audio.bundledDecodeFailed", { name: label });
          syncAudioStartSlider(null, 0);
        }
        await rebuildAudio();
        return;
      }
    }

    customAudioBuffer = null;
    customAudioLabel = undefined;
    syncAudioStartSlider(null, 0);
    await rebuildAudio();
  };

  // Keep the configured bundled track selected when the page reopens.
  if (payload.audio.mode === "custom" && payload.audio.customAudioDataUrl) {
    await activateTrackByKey("embedded", false);
  } else if (payload.audio.mode === "custom" && bundledTracks.length > 0) {
    const chosen = bundledTracks.find(({ id }) => id === payload.audio.defaultBundledTrackId) ?? bundledTracks[0]!;
    await activateTrackByKey(`bundled:${chosen.id}`, false);
  } else {
    await activateTrackByKey("procedural", false);
  }

  // Detect browser video export capability upfront (honest MP4 vs WebM button label)
  let capability: VideoExportCapability = await detectVideoExportCapability(false, i18n);
  const applyCapabilityUi = () => {
    btnExportVideo.textContent = capability.buttonLabel;
    btnExportVideo.disabled = capability.mode === "unsupported";
    setStatusBox(exportStatus, i18n.t("player.export.status"), capability.detail);
  };
  applyCapabilityUi();

  const seekTo = (sec: number) => {
    currentTimeSec = Math.max(0, Math.min(timeline.totalDurationSec, sec));
    if (isPlaying && !muted) startLiveAudioFrom(currentTimeSec);
    drawNow();
  };

  const jumpSlide = (delta: number) => {
    const loc = locateSlide(timeline, currentTimeSec);
    const nextIdx = Math.max(0, Math.min(timeline.segments.length - 1, loc.segment.index + delta));
    seekTo(timeline.segments[nextIdx]!.startSec + 0.01);
  };

  const setPlaying = (play: boolean) => {
    isPlaying = play;
    btnPlay.textContent = i18n.t(isPlaying ? "player.controls.pause" : "player.controls.play");
    lastRafMs = performance.now();
    if (isPlaying) {
      if (currentTimeSec >= timeline.totalDurationSec - 0.05) {
        currentTimeSec = 0;
      }
      if (!muted) startLiveAudioFrom(currentTimeSec);
    } else {
      stopLiveAudio();
      drawNow();
    }
  };

  // Resume suspended AudioContext & sync on first user gesture
  const unlockAudio = () => {
    if (muted || !isPlaying) return;
    if (liveAudioCtx && liveAudioCtx.state === "suspended") {
      startLiveAudioFrom(currentTimeSec);
    } else if (!liveSourceNode) {
      startLiveAudioFrom(currentTimeSec);
    }
  };
  window.addEventListener("pointerdown", unlockAudio, { passive: true });

  canvas.addEventListener("click", (ev) => {
    const rect = canvas.getBoundingClientRect();
    const relX = (ev.clientX - rect.left) / rect.width;
    const chronologicalX = i18n.direction === "rtl" ? 1 - relX : relX;
    if (chronologicalX < 0.32) jumpSlide(-1);
    else if (chronologicalX > 0.68) jumpSlide(1);
    else setPlaying(!isPlaying);
  });

  btnPrev.onclick = () => jumpSlide(-1);
  btnNext.onclick = () => jumpSlide(1);
  btnPlay.onclick = () => setPlaying(!isPlaying);
  btnRestart.onclick = () => {
    seekTo(0);
    setPlaying(true);
  };

  selectAudioTrack.onchange = () => {
    const nextKey = selectAudioTrack.value;
    muted = false;
    pendingAudioBuild = activateTrackByKey(nextKey, false);
  };

  btnMute.onclick = () => {
    muted = !muted;
    void rebuildAudio();
  };

  btnPickAudio.onclick = () => inputAudio.click();
  inputAudio.onchange = () => {
    const file = inputAudio.files?.[0];
    if (!file) return;
    setStatusBox(exportStatus, i18n.t("player.audio.status"), i18n.t("player.audio.loadingTrack", { name: file.name }));
    const decodeAndRebuild = (async () => {
      try {
        const decoded = await decodeAudioFile(file, i18n);
        uploadedBuffer = decoded;
        uploadedLabel = i18n.t("player.audio.uploaded", { name: file.name });
        muted = false;
        await activateTrackByKey("uploaded", false);
        setStatusBox(
          exportStatus,
          i18n.t("player.audio.connected"),
          i18n.t("player.audio.connectedFile", { name: file.name, duration: i18n.number(Math.round(decoded.duration)) }),
        );
      } catch (err) {
        setStatusBox(
          exportStatus,
          i18n.t("player.audio.error"),
          err instanceof Error ? err.message : String(err),
        );
      }
    })();
    pendingAudioBuild = decodeAndRebuild;
  };

  inputAudioStart.oninput = () => {
    audioStartVal.textContent = i18n.t("player.audio.seconds", { count: i18n.number(Number(inputAudioStart.value)) });
  };
  inputAudioStart.onchange = () => {
    audioStartSec = Number(inputAudioStart.value) || 0;
    void rebuildAudio();
  };

  window.addEventListener("keydown", (ev) => {
    if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) return;
    if (ev.code === "Space") {
      ev.preventDefault();
      setPlaying(!isPlaying);
    } else if (ev.code === "ArrowRight") {
      jumpSlide(i18n.direction === "rtl" ? -1 : 1);
    } else if (ev.code === "ArrowLeft") {
      jumpSlide(i18n.direction === "rtl" ? 1 : -1);
    }
  });

  // Export actions with synchronous re-entrancy lock, cancellation & encoder-only fallback
  let activeAbort: AbortController | null = null;
  let exportInFlight = false;

  const setExportProgress = (pct: number) => {
    progressFill.style.width = `${pct}%`;
    progressTrack.setAttribute("aria-valuenow", String(pct));
  };

  const setExportBusy = (busy: boolean) => {
    btnExportVideo.disabled = busy || capability.mode === "unsupported";
    btnExportPng.disabled = busy;
    btnExportZip.disabled = busy;
    selectAudioTrack.disabled = busy;
    btnMute.disabled = busy;
    btnPickAudio.disabled = busy;
    inputAudioStart.disabled = busy;
    exportCancelRow.style.display = busy ? "flex" : "none";
    progressTrack.classList.toggle("visible", busy);
    if (!busy) setExportProgress(0);
  };

  btnCancelExport.onclick = () => {
    activeAbort?.abort();
  };

  const waitForLatestAudio = async (): Promise<RenderedAudioTrack | null> => {
    let prev: Promise<void> | null = null;
    while (prev !== pendingAudioBuild) {
      prev = pendingAudioBuild;
      await prev;
    }
    return renderedTrack;
  };

  const runVideoExport = async (overrideCap?: VideoExportCapability) => {
    if (exportInFlight) return;
    exportInFlight = true;
    const wasPlaying = isPlaying;
    setPlaying(false);
    setExportBusy(true);
    activeAbort = new AbortController();

    try {
      const trackSnapshot = await waitForLatestAudio();
      const cap = overrideCap ?? capability;
      if (cap.mode === "unsupported" || !trackSnapshot || activeAbort.signal.aborted) return;
      const overridesSnapshot = getOverrides();

      const onProgress = (pct: number, label: string) => {
        setExportProgress(pct);
        exportStatus.textContent = label;
      };
      const filename =
        cap.mode === "webcodecs-mp4"
          ? await exportVideoWebCodecs({
              payload,
              timeline,
              audioBuffer: trackSnapshot.buffer,
              rmsEnvelope30fps: trackSnapshot.rmsEnvelope30fps,
              overrides: overridesSnapshot,
              capability: cap,
              signal: activeAbort.signal,
              onProgress,
            })
          : await exportVideoMediaRecorder({
              payload,
              timeline,
              audioBuffer: trackSnapshot.buffer,
              rmsEnvelope30fps: trackSnapshot.rmsEnvelope30fps,
              overrides: overridesSnapshot,
              capability: cap,
              signal: activeAbort.signal,
              onProgress,
            });
      setStatusBox(exportStatus, i18n.t("player.export.done"), i18n.t("player.export.downloaded"), filename);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStatusBox(exportStatus, i18n.t("player.export.cancelled"), i18n.t("player.export.videoCancelled"));
      } else if (err instanceof WebCodecsEncoderError) {
        console.warn("WebCodecs export failed", err, err.cause);
        // If GPU/default WebCodecs failed, try software WebCodecs MP4 first before falling back to MediaRecorder!
        const trySwFirst =
          capability.mode === "webcodecs-mp4" &&
          capability.hardwareAcceleration !== "prefer-software";
        const swCap = trySwFirst
          ? await detectVideoExportCapability({ preferSoftware: true }, i18n)
          : null;
        const fallbackCap =
          swCap && swCap.mode === "webcodecs-mp4"
            ? swCap
            : await detectVideoExportCapability({ forceMediaRecorder: true }, i18n);
        capability = fallbackCap;
        applyCapabilityUi();
        setStatusBox(
          exportStatus,
          i18n.t("player.export.fallback"),
          i18n.t("player.export.fallbackDetails", { detail: fallbackCap.detail, button: fallbackCap.buttonLabel }),
        );
      } else {
        setStatusBox(
          exportStatus,
          i18n.t("player.export.videoError"),
          err instanceof Error ? err.message : String(err),
        );
      }
    } finally {
      activeAbort = null;
      exportInFlight = false;
      setExportBusy(false);
      if (wasPlaying) setPlaying(true);
    }
  };

  btnExportVideo.onclick = () => void runVideoExport();

  btnExportPng.onclick = async () => {
    if (exportInFlight) return;
    const trackSnapshot = await waitForLatestAudio();
    const loc = locateSlide(timeline, currentTimeSec);
    try {
      const filename = await exportSingleSlidePng(
        payload,
        timeline,
        loc.segment,
        getOverrides(),
        trackSnapshot?.rmsEnvelope30fps,
      );
      setStatusBox(exportStatus, i18n.t("player.export.pngSaved"), "", filename);
    } catch (err) {
      setStatusBox(exportStatus, i18n.t("player.export.pngError"), err instanceof Error ? err.message : String(err));
    }
  };

  btnExportZip.onclick = async () => {
    if (exportInFlight) return;
    exportInFlight = true;
    setExportBusy(true);
    activeAbort = new AbortController();
    try {
      const trackSnapshot = await waitForLatestAudio();
      if (activeAbort.signal.aborted) {
        throw new DOMException("Cancelled", "AbortError");
      }
      const filename = await exportAllSlidesZip(payload, timeline, getOverrides(), {
        rmsEnvelope30fps: trackSnapshot?.rmsEnvelope30fps,
        signal: activeAbort.signal,
        onProgress: (done, total) => {
          const pct = Math.round((done / total) * 100);
          setExportProgress(pct);
          exportStatus.textContent = i18n.t("player.export.zipProgress", {
            done: i18n.number(done),
            total: i18n.number(total),
          });
        },
      });
      setStatusBox(exportStatus, i18n.t("player.export.zipSaved"), "", filename);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStatusBox(exportStatus, i18n.t("player.export.cancelled"), i18n.t("player.export.zipCancelled"));
      } else {
        setStatusBox(exportStatus, i18n.t("player.export.zipError"), err instanceof Error ? err.message : String(err));
      }
    } finally {
      activeAbort = null;
      exportInFlight = false;
      setExportBusy(false);
    }
  };

  (window as unknown as Record<string, unknown>).__RECAP_DEBUG__ = {
    getCapability: () => capability,
    forceMediaRecorderTest: async () => {
      const fallbackCap = await detectVideoExportCapability(true, i18n);
      capability = fallbackCap;
      applyCapabilityUi();
      return fallbackCap;
    },
    seekTo,
    getSlideCount: () => timeline.segments.length,
    getTotalDurationSec: () => timeline.totalDurationSec,
  };

  const loop = (nowMs: number) => {
    const dt = Math.min(0.1, (nowMs - lastRafMs) / 1000);
    lastRafMs = nowMs;

    if (isPlaying) {
      if (liveAudioCtx && liveSourceNode && liveAudioCtx.state === "running") {
        currentTimeSec = audioPlayStartOffset + (liveAudioCtx.currentTime - audioPlayStartCtxTime);
      } else {
        currentTimeSec += dt;
      }
      if (currentTimeSec >= timeline.totalDurationSec) {
        currentTimeSec = timeline.totalDurationSec;
        setPlaying(false);
      } else {
        drawNow();
      }
    } else if (needsDraw) {
      drawNow();
    }

    requestAnimationFrame(loop);
  };
  drawNow();
  requestAnimationFrame(loop);
}

void boot();
