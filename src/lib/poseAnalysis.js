import { getVisualDimensions, loadImage, loadVideo, seekVideoFrame } from "./media.js";
import { choosePoseSubject, poseSampleTimes } from "./poseSubjects.js";
import { normalizeVisualPlaybackRate } from "./visualEffects.js";
import { createVideoFrameReader } from "./videoFrameReader.js";

async function detect(worker, frame, signal) {
  const bitmap = await createImageBitmap(frame);
  if (signal.aborted) {
    bitmap.close();
    signal.throwIfAborted();
  }
  return new Promise((resolve, reject) => {
    function finish(error, data) {
      worker.onmessage = worker.onerror = worker.onmessageerror = null;
      signal.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve(data);
    }
    const abort = () => finish(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    worker.onerror = worker.onmessageerror = () => finish(new Error("POSE_WORKER_FAILED"));
    worker.onmessage = ({ data }) => finish(data.error ? new Error(data.error) : null, data);
    try {
      worker.postMessage(bitmap, [bitmap]);
    } catch (error) {
      bitmap.close();
      finish(error);
    }
  });
}

// Each job owns one decoder and one worker. Never send video, photos or
// landmark arrays off device. The result can be reused by multiple tools.
export async function analyzePoseClip({ segment, signal, onProgress }) {
  signal.throwIfAborted();
  const worker = new Worker(new URL("../workers/pose.worker.js", import.meta.url), {
    type: "module",
  });
  const url = segment.blob instanceof Blob ? URL.createObjectURL(segment.blob) : "";
  const src = url || segment.src;
  let video, reader;
  try {
    const image = segment.type === "image" ? await loadImage(src) : null;
    if (!image) video = await loadVideo(src, { signal });
    signal.throwIfAborted();
    const sourceSize = getVisualDimensions(image || video);
    const start = image ? 0 : Math.max(0, Number(segment.sourceStart) || 0);
    const duration =
      Number(segment.sourceDuration) ||
      Number(segment.duration) * normalizeVisualPlaybackRate(segment.playbackRate);
    const end = image ? 0 : Math.min(video.duration, start + duration);
    const times = poseSampleTimes(start, end);
    const scale = Math.min(1, 640 / Math.max(sourceSize.width, sourceSize.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(2, Math.round(sourceSize.width * scale));
    canvas.height = Math.max(2, Math.round(sourceSize.height * scale));
    const ctx = canvas.getContext("2d", { alpha: false });
    if (video) {
      const decodeTimes = times.map((t) => Math.max(start, Math.min(video.duration - 0.001, t)));
      reader = await createVideoFrameReader(segment, decodeTimes, sourceSize, signal);
    }
    const samples = [];
    let previous = null,
      lastSeen = -Infinity;
    for (const time of times) {
      signal.throwIfAborted();
      let frame;
      if (reader) {
        try {
          frame = await reader.next();
        } catch {
          signal.throwIfAborted();
          await reader.dispose().catch(() => {});
          reader = null;
        }
      }
      if (!frame) {
        if (video) await seekVideoFrame(video, time, 0.001, signal, { decodedOnly: true });
        ctx.drawImage(image || video, 0, 0, canvas.width, canvas.height);
        frame = canvas;
      }
      const { subjects, cut } = await detect(worker, frame, signal);
      if (cut || time - lastSeen > 0.7) previous = null;
      const subject = choosePoseSubject(subjects, previous, time - lastSeen);
      if (subject) {
        previous = subject;
        lastSeen = time;
      }
      samples.push({
        time,
        subject,
        source: "pose",
        state: subject ? "tracked" : "lost",
        ...(cut ? { cut: true } : {}),
      });
      onProgress?.({ stage: "analysis", progress: (samples.length / times.length) * 100 });
    }
    if (!samples.some((s) => s.subject)) throw new Error("POSE_NOT_FOUND");
    return { samples, sourceSize, modelRevision: "pose-landmarker-lite-1", runtimeBackend: "wasm" };
  } finally {
    worker.terminate();
    await reader?.dispose().catch(() => {});
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    if (url) URL.revokeObjectURL(url);
  }
}
