import { seekVideoFrame } from "./media.js";
import { requestPointFlow } from "./pointFlow.js";
import { motionGapTail, motionSample, normalizeRegion, trackingPlan } from "./motionTracks.js";
import {
  estimateRegion,
  regionBounds,
  regionPoints,
  regionSignature,
  signatureDelta,
} from "./regionFlow.js";

export async function faceRegions(source, signal) {
  const { detectFaceRegions } = await import("./faceAttachmentAnalysis.js");
  return (await detectFaceRegions(source, signal)).map(normalizeRegion).filter(Boolean);
}

// Reverse only small windows of decoded pixels. This avoids a full GOP seek
// for every sample without retaining a clip's worth of video frames.
async function* readFrames(segment, video, times, context, signal) {
  const { width, height } = context.canvas;
  const backwards = times.length > 1 && times[1] < times[0];
  const windowSize = backwards ? 12 : 1;
  const decodeOrder = [];
  for (let i = 0; i < times.length; i += windowSize) {
    for (let j = Math.min(i + windowSize, times.length) - 1; j >= i; j--)
      decodeOrder.push(Math.min(times[j], Math.max(0, video.duration - 0.001)));
  }
  const { createVideoFrameReader } = await import("./videoFrameReader.js");
  let reader = await createVideoFrameReader(segment, decodeOrder, { width, height }, signal);
  try {
    for (let i = 0; i < times.length; i += windowSize) {
      const batch = [];
      for (let j = i; j < Math.min(times.length, i + windowSize); j++) {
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
          await seekVideoFrame(video, decodeOrder[j], 0.001, signal, { decodedOnly: true });
          frame = video;
        }
        context.drawImage(frame, 0, 0, width, height);
        batch.push(context.getImageData(0, 0, width, height));
      }
      while (batch.length) yield batch.pop();
    }
  } finally {
    await reader?.dispose().catch(() => {});
  }
}

// Re-anchor an opt-in face track only when exactly one detection agrees
// with optical flow. Never reassign to the closest stranger after loss.
function matchingFace(faces, box) {
  const matches = faces.filter((face) => {
    const dx = (face.x + face.width / 2 - box.x - box.width / 2) / box.width;
    const dy = (face.y + face.height / 2 - box.y - box.height / 2) / box.height;
    const scale = (face.width * face.height) / (box.width * box.height);
    return Math.hypot(dx, dy) < 0.38 && scale > 0.45 && scale < 2.2;
  });
  if (matches.length !== 1) return null;
  const boxMix = { ...box };
  for (const key of ["x", "y", "width", "height"])
    boxMix[key] = box[key] * 0.45 + matches[0][key] * 0.55;
  return boxMix;
}

export async function trackRegion({
  segment,
  video,
  track,
  region,
  time,
  start,
  end,
  face = false,
  signal,
  onProgress,
}) {
  signal.throwIfAborted();
  const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement("canvas");
  const width = (canvas.width = Math.max(2, Math.round(video.videoWidth * scale)));
  const height = (canvas.height = Math.max(2, Math.round(video.videoHeight * scale)));
  const context = canvas.getContext("2d", { willReadFrequently: true, alpha: false });
  context.drawImage(video, 0, 0, width, height);
  const initial = context.getImageData(0, 0, width, height);
  const reference = regionSignature(initial.data, width, height, region);
  const { keep, backward, forward } = trackingPlan(track, time, start, end);
  const samples = [...keep, motionSample(time, region, 1, true)];
  const session = crypto.randomUUID();
  const total = backward.length + forward.length;
  let count = 0;
  try {
    for (const times of [forward, backward]) {
      if (!times.length) continue;
      let box = region,
        signature = reference,
        missedFaces = 0;
      await requestPointFlow(
        session,
        "init",
        {
          width,
          height,
          rgba: initial.data.slice().buffer,
          points: regionPoints(box, width, height).buffer,
        },
        signal,
      );
      let i = 0;
      for await (const frame of readFrames(segment, video, times, context, signal)) {
        signal.throwIfAborted();
        const points = regionPoints(box, width, height);
        const result = await requestPointFlow(
          session,
          "step",
          {
            rgba: frame.data.slice().buffer,
            points: points.slice().buffer,
          },
          signal,
        );
        let next = estimateRegion(box, width, height, points, result);
        if (face && next && i % 4 === 3) {
          context.putImageData(frame, 0, 0);
          const match = matchingFace(await faceRegions(canvas, signal), next);
          if (match) {
            next = match;
            missedFaces = 0;
          } else if (++missedFaces >= 2) next = null;
        }
        if (next) {
          const current = regionSignature(frame.data, width, height, next);
          if (
            signatureDelta(current, signature) > 0.19 ||
            signatureDelta(current, reference) > 0.31 ||
            next.width * next.height < region.width * region.height * 0.1
          )
            next = null;
          signature = current;
        }
        if (!next) {
          // A zero confidence interval stays explicitly unavailable until a
          // user places another anchor. Never coast through a cut.
          for (const sample of motionGapTail(track, times[i], times.at(-1))) samples.push(sample);
          count += times.length - i;
          onProgress?.(count / total);
          break;
        }
        box = next;
        samples.push(motionSample(times[i++], regionBounds(next, width, height), next.confidence));
        onProgress?.(++count / total);
      }
    }
    signal.throwIfAborted();
    return {
      id: track?.id || crypto.randomUUID(),
      ...(face ? { detector: "face" } : {}),
      samples: samples.sort((a, b) => a.time - b.time),
    };
  } finally {
    if (total) void requestPointFlow(session, "dispose", {}, null).catch(() => {});
    canvas.width = canvas.height = 0;
  }
}
