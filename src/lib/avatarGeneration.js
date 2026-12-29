import { avatarCheckpointKey, openAvatarCheckpoints } from "./avatarCheckpoints.js";
import { runWithAvatarRecovery } from "./avatarRecovery.js";
import { JOYVASA_WEB_MODEL, getJoyVasaProjectModelBaseUrls } from "../config/joyVasa.js";
import { getLivePortraitProjectModelBaseUrls } from "../config/livePortrait.js";
import { getRifeModelUrls } from "./rifeModelSources.js";
import { avatarAudioKey, decodeAvatarAudio16k } from "./avatarAudio.js";
import {
  AVATAR_PAUSE_SECONDS,
  avatarPauseEnvelope,
  DEFAULT_AVATAR_FPS,
  PREVIEW_SECONDS,
} from "./avatarMotion.js";
import { getAvatarCrop } from "./avatarPortrait.js";
import { connectAvatarTracker, detectPortraitFaces } from "./faceAttachmentAnalysis.js";
import { runAvatarWorkerTask } from "./editorRuntime.js";

const createMotionWorker = () =>
  new Worker(new URL("../workers/joyvasa.worker.js", import.meta.url), { type: "module" });
const createRenderWorker = () =>
  new Worker(new URL("../workers/liveportrait.worker.js", import.meta.url), { type: "module" });

export const avatarOutputFps = Math.max(
  1,
  Math.min(30, Number(import.meta.env?.VITE_AVATAR_RENDER_FPS) || DEFAULT_AVATAR_FPS),
);
export function avatarDuration(duration, quality) {
  const test = import.meta.env?.DEV ? Number(import.meta.env.VITE_AVATAR_TEST_DURATION) : 0;
  const seconds = quality === "quality" ? duration : Math.min(duration, PREVIEW_SECONDS);
  return test > 0 ? Math.min(test, seconds) : seconds;
}

export function stopAvatarWorker(ref) {
  ref.current?.terminate();
  ref.current = null;
}

export async function prepareAvatarPortrait(input, signal) {
  const blob =
    input.blob instanceof Blob
      ? input.blob
      : await fetch(input.src, { signal }).then((response) => {
          if (!response.ok) throw new Error("Portrait HTTP " + response.status);
          return response.blob();
        });
  let crop;
  try {
    const { faces, width, height } = await detectPortraitFaces(blob, signal);
    crop = getAvatarCrop(faces, width, height);
  } catch (error) {
    signal.throwIfAborted();
    console.warn("Using center crop for avatar", error);
  }
  return { ...input, blob, crop, key: crypto.randomUUID() };
}

async function getMotion(d, portrait, duration, signal, progress, checkpointKey) {
  const {
    avatarMotionCacheRef: cache,
    avatarRenderWorkerRef: render,
    avatarMotionWorkerRef: worker,
  } = d;
  const key = avatarAudioKey(d.selectedAudioSegment);
  const match = cache.current.audioBlob === d.audioBlob && cache.current.key === key;
  if (match && cache.current.duration >= duration) {
    progress({ progress: 100, phaseKey: "avatarProgressReuseMotion" });
    return { motionBuffer: cache.current.motion.slice(0), pauses: cache.current.pauses };
  }
  // Retain only the CPU preview anchors while the denoiser owns the GPU.
  if (render.current)
    await runAvatarWorkerTask(
      render.current,
      { type: "releaseGpuSessions", retainKey: portrait.key },
      [],
      "gpuReleased",
      null,
      signal,
    );
  // A gap at the preview boundary may continue into the next word.
  // Read that context only for silence detection, never for HuBERT.
  const lookAhead = duration === PREVIEW_SECONDS && d.audioDuration > duration;
  const audio = await decodeAvatarAudio16k(
    d.audioBlob,
    d.selectedAudioSegment,
    lookAhead ? Math.min(d.audioDuration, duration + AVATAR_PAUSE_SECONDS) : duration,
    signal,
  );
  signal.throwIfAborted();
  const pauses = avatarPauseEnvelope(audio);
  const samples = lookAhead ? audio.slice(0, JOYVASA_WEB_MODEL.runtime.windowSamples) : audio;
  const firstWindow =
    match && cache.current.duration === PREVIEW_SECONDS
      ? { motion: cache.current.motion, audio: cache.current.firstAudio }
      : undefined;
  const modelBaseUrl = getJoyVasaProjectModelBaseUrls(d.uiLanguage);
  worker.current = createMotionWorker();
  try {
    const result = await runAvatarWorkerTask(
      worker.current,
      { type: "generate", audioSamples: samples.buffer, modelBaseUrl, firstWindow, checkpointKey },
      [samples.buffer],
      "motion",
      progress,
      signal,
    );
    cache.current = {
      audioBlob: d.audioBlob,
      key,
      duration,
      motion: result.motion,
      firstAudio: result.firstAudio,
      pauses,
    };
    return { motionBuffer: result.motion.slice(0), pauses };
  } finally {
    // Explicitly drop ORT's device, graph and WASM heap before LivePortrait.
    stopAvatarWorker(worker);
  }
}

export async function renderAvatar(
  d,
  portrait,
  quality,
  duration,
  signal,
  onProgress,
  onInterrupted,
  onReady,
) {
  const neuralFps = Number(import.meta.env?.VITE_AVATAR_NEURAL_FPS) || undefined;
  const run = async (key) => {
    signal.throwIfAborted();
    const store = await openAvatarCheckpoints(key);
    let warned = false;
    function warnStorage() {
      if (!warned) d.notify(d.t("avatarStorageUnavailable"));
      warned = true;
    }
    try {
      if (quality === "quality" && !(await store.prepare())) warnStorage();
      const checkpointKey = store.available ? key : undefined;
      const render = d.avatarRenderWorkerRef;
      const reset = () => {
        stopAvatarWorker(render);
        stopAvatarWorker(d.avatarMotionWorkerRef);
      };
      const recovering = (step) => onProgress(step, 1);
      const { motionBuffer, pauses } = await runWithAvatarRecovery(
        (advance) =>
          getMotion(
            d,
            portrait,
            duration,
            signal,
            (step) => {
              if (step.checkpoint) advance(step.checkpoint);
              onProgress(
                step.phaseKey === "avatarProgressDownloadFile"
                  ? { phaseKey: "avatarLoadingModels" }
                  : step,
                1 + step.progress * 0.27,
              );
            },
            checkpointKey,
          ),
        reset,
        recovering,
        signal,
      );
      const result = await runWithAvatarRecovery(
        (advance) => {
          render.current ??= createRenderWorker();
          const tracker = portrait.crop?.mouth ? connectAvatarTracker() : null;
          // Transferring detaches this copy. The original must survive a lost device.
          const buffer = motionBuffer.slice(0);
          return runAvatarWorkerTask(
            render.current,
            {
              type: "generateVideo",
              tracker,
              portraitBlob: portrait.blob,
              portraitKey: portrait.key,
              crop: portrait.crop,
              motionBuffer: buffer,
              pauses,
              quality,
              duration,
              renderFps: avatarOutputFps,
              neuralFps,
              checkpointKey,
              joyVasaModelBaseUrl: getJoyVasaProjectModelBaseUrls(d.uiLanguage),
              webGpuModelBaseUrl: getLivePortraitProjectModelBaseUrls(d.uiLanguage),
              rifeUrls: getRifeModelUrls(d.uiLanguage),
            },
            tracker ? [buffer, tracker] : [buffer],
            "videoFrames",
            (step) => {
              if (step.checkpoint) advance(step.checkpoint);
              if (step.phaseKey === "avatarStorageUnavailable") warnStorage();
              const p = step.progress;
              const phase =
                step.phaseKey === "avatarProgressDownloadModel"
                  ? { phaseKey: "avatarLoadingModels" }
                  : step.phaseKey === "avatarProgressInitModel"
                    ? { phaseKey: "avatarPreparing" }
                    : step;
              onProgress(phase, p < 68 ? 28 + (p / 68) * 15 : 43 + ((p - 68) / 31) * 56);
            },
            signal,
          );
        },
        reset,
        recovering,
        signal,
      );
      signal.throwIfAborted();
      // Hand off the finished asset before removing its last durable copy.
      onReady?.(result);
      await store.clear();
      return result;
    } catch (error) {
      stopAvatarWorker(d.avatarRenderWorkerRef);
      stopAvatarWorker(d.avatarMotionWorkerRef);
      if (error.message === "Invalid avatar checkpoint") await store.clear();
      if (await store.hasProgress()) onInterrupted?.();
      throw error;
    } finally {
      store.close();
    }
  };
  if (quality !== "quality" || !navigator.locks || !globalThis.indexedDB) return run(null);
  const key = await avatarCheckpointKey(
    portrait.blob,
    d.audioBlob,
    {
      audio: avatarAudioKey(d.selectedAudioSegment),
      duration,
      quality,
      crop: portrait.crop,
      fps: avatarOutputFps,
      neuralFps,
    },
    signal,
  );
  // Two tabs cannot append to the same VP8 stream. An independent second
  // render can continue in memory without modifying the first tab's job.
  return navigator.locks.request("avatar:" + key, { ifAvailable: true }, (lock) =>
    run(lock ? key : null),
  );
}
