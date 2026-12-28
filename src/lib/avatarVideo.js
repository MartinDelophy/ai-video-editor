import { createFaceStabilizer } from "./avatarStabilization.js";
import { lipTimeOffset, updateMouthMask } from "./avatarArticulation.js";
import { restoreLipEndpoints } from "./avatarPortrait.js";
import { BufferTarget, CanvasSource, Output, WebMOutputFormat } from "mediabunny";
import * as ort from "onnxruntime-web/webgpu";
import { avatarInterpolationTime, MOTION_FPS } from "./avatarMotion.js";
import { evaluateLivePortraitFrameQuality } from "./livePortraitQuality.ts";

// The HD generator is shared by both modes. Low-pass before reducing the
// preview, so hair, eyelashes and teeth don't flicker between frames.
function halfSize(from, size) {
  const result = new Float32Array(3 * size * size);
  const stride = size * 2;
  for (let i = 0; i < result.length; i++) {
    const j = 4 * i - 2 * (i % size);
    result[i] = (from[j] + from[j + 1] + from[j + stride] + from[j + stride + 1]) * 0.25;
  }
  return result;
}

function faceMasks(size, crop) {
  const [eyeX, eyeY] = crop?.eyes ?? [0.5, 0.38];
  const mask = new Float32Array(size * size * 2);
  const falloff = (x, y) => {
    const r = Math.min(1, Math.max(0, 2 * (Math.sqrt(x * x + y * y) - 0.5)));
    return 1 - r * r * (3 - 2 * r);
  };
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / size,
      y = Math.floor(i / size) / size;
    mask[2 * i + 1] = falloff((x - eyeX) / 0.32, (y - eyeY) / 0.105);
  }
  return mask;
}

// Stream each pair straight into WebCodecs in the render worker. No PNG
// serialization, main-thread image decoding or full-sequence bitmap array.
export async function createAvatarVideo({ size, duration, fps, crop, motion, interpolator }) {
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("OffscreenCanvas unavailable");
  // One small, replaceable preview for the panel, independent of the encoded frames.
  const thumbnail = new OffscreenCanvas(128, 128).getContext("2d", { willReadFrequently: true });
  const image = context.createImageData(size, size);
  const rgba = image.data;
  const target = new BufferTarget();
  const output = new Output({ format: new WebMOutputFormat(), target });
  const video = new CanvasSource(canvas, {
    codec: "vp8",
    bitrate: Math.max(1_500_000, Math.round(size * size * fps * 0.7)),
    latencyMode: "quality",
  });
  output.addVideoTrack(video, { frameRate: fps });
  const plane = size * size;
  const pair = new Float32Array(7 * plane);
  const times = pair.subarray(6 * plane);
  const input = new ort.Tensor("float32", pair, [1, 7, size, size]);
  const mask = faceMasks(size, crop);
  const compensate = createFaceStabilizer(size, crop);
  const total = Math.max(1, Math.ceil(duration * fps - 1e-7));
  const stats = { frames: 0, interpolated: 0, fallback: 0 };
  let previous, lastFrame, lastMouth;
  async function encode(pixels) {
    for (let p = 0; p < plane; p++) {
      rgba[p * 4] = pixels[p] * 255;
      rgba[p * 4 + 1] = pixels[plane + p] * 255;
      rgba[p * 4 + 2] = pixels[2 * plane + p] * 255;
      rgba[p * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    const t = stats.frames / fps;
    await video.add(t, Math.min(1 / fps, duration - t), { keyFrame: stats.frames === 0 });
    stats.frames++;
  }
  async function interpolate(next, frame, position) {
    const { linear, mouth, eyes } = avatarInterpolationTime(motion, lastFrame, frame, position);
    if (interpolator) {
      // Keep eyelid retiming local. An unconstrained blink clock can hold
      // the entire brow until the last frame, then move it all at once.
      const blink = Math.max(-0.22, Math.min(0.22, eyes));
      const shift = lipTimeOffset(motion, lastFrame, frame, linear, mouth);
      for (let p = 0; p < plane; p++) {
        times[p] = Math.max(
          0.01,
          Math.min(0.99, linear + mask[2 * p] * shift + mask[2 * p + 1] * blink),
        );
      }
      let result;
      let valid = false;
      try {
        result = await interpolator.run({ input });
        const values = result.output.data;
        valid =
          values.length === plane * 3 && evaluateLivePortraitFrameQuality(values, 0, true).accepted;
      } catch (error) {
        // An interpolation model error must not discard a valid render.
        console.warn("RIFE interpolation unavailable", error);
        interpolator = null;
      }
      try {
        if (valid) {
          restoreLipEndpoints(result.output.data, previous, next, times, mask);
          compensate(result.output.data, previous, next, linear);
          await encode(result.output.data);
          stats.interpolated++;
          return;
        }
      } finally {
        result?.output?.dispose();
      }
    }
    stats.fallback++;
    await encode(linear < 0.5 ? previous : next);
  }
  await output.start();
  return {
    stats,
    async push(pixels, frame, mouth) {
      const next = pixels.length === 3 * plane ? pixels : halfSize(pixels, size);
      if (previous) {
        updateMouthMask(mask, size, crop, lastMouth, mouth);
        pair.set(previous, 0);
        pair.set(next, 3 * plane);
      }
      while (stats.frames < total) {
        const position = (stats.frames * MOTION_FPS) / fps;
        if (position > frame + 1e-6) break;
        if (!previous || position >= frame - 1e-6) await encode(next);
        else await interpolate(next, frame, position);
      }
      previous = next;
      lastFrame = frame;
      lastMouth = mouth;
    },
    previewFrame() {
      if (!thumbnail) return undefined;
      thumbnail.drawImage(canvas, 0, 0, 128, 128);
      return thumbnail.getImageData(0, 0, 128, 128);
    },
    async finish() {
      while (stats.frames < total) await encode(previous);
      await output.finalize();
      if (!target.buffer?.byteLength) throw new Error("Empty avatar video");
      return new Blob([target.buffer], { type: "video/webm" });
    },
    async close() {
      input.dispose();
      if (output.state !== "finalized") await output.cancel().catch(() => {});
    },
  };
}
