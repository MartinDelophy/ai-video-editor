import { createFaceStabilizer, stableAvatarExposure } from "./avatarStabilization.js";
import { avatarFlowTime, updateMouthMask } from "./avatarArticulation.js";
import { restoreLipEndpoints } from "./avatarPortrait.js";
import { createAvatarPackets } from "./avatarPackets.js";
import { isAvatarDeviceLoss } from "./avatarRecovery.js";
import * as ort from "onnxruntime-web/webgpu";
import { avatarBlinkWeight, MOTION_FPS, MOTION_WIDTH } from "./avatarMotion.js";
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
export async function createAvatarVideo({
  size,
  duration,
  fps,
  crop,
  motion,
  measure,
  template,
  interpolator,
  store,
  signature,
  resume,
}) {
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("OffscreenCanvas unavailable");
  // One small, replaceable preview for the panel, independent of the encoded frames.
  const thumbnail = new OffscreenCanvas(128, 128).getContext("2d", { willReadFrequently: true });
  const image = context.createImageData(size, size);
  const rgba = image.data;
  const packets = createAvatarPackets({ size, duration, fps, store, signature, resume });
  const plane = size * size;
  const pair = new Float32Array(7 * plane);
  const times = pair.subarray(6 * plane);
  const input = new ort.Tensor("float32", pair, [1, 7, size, size]);
  const mask = faceMasks(size, crop);
  const compensate = createFaceStabilizer(size, crop);
  const total = Math.max(1, Math.ceil(duration * fps - 1e-7));
  const stats = resume?.stats ?? { frames: 0, interpolated: 0, fallback: 0 };
  let previous = resume?.pixels,
    lastFrame = resume?.frame,
    lastMouth = resume?.mouth;
  async function encode(pixels) {
    for (let p = 0; p < plane; p++) {
      rgba[p * 4] = pixels[p] * 255;
      rgba[p * 4 + 1] = pixels[plane + p] * 255;
      rgba[p * 4 + 2] = pixels[2 * plane + p] * 255;
      rgba[p * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    packets.add(canvas, stats.frames);
    stats.frames++;
  }
  async function interpolate(next, frame, position, mouth) {
    const {
      linear,
      mouth: shift,
      eyes: blink,
    } = avatarFlowTime(motion, lastFrame, frame, position);
    if (interpolator) {
      for (let p = 0; p < plane; p++) {
        times[p] = Math.max(
          0.01,
          Math.min(0.99, linear + mask[2 * p] * shift + mask[2 * p + 1] * blink),
        );
      }
      const lip = (at) =>
        motion[at * MOTION_WIDTH + 70] * template.std_lip[0] + template.mean_lip[0];
      let target, sustained;
      if (measure && template && Math.abs(lip(frame) - lip(lastFrame)) > 0.09) {
        const at = Math.floor(position);
        target = lip(at) + (position - at) * (lip(at + 1) - lip(at));
        // Do not amplify an isolated one-frame spike between closures.
        const center = Math.round(position);
        sustained =
          Math.max(lip(Math.max(lastFrame, center - 1)), lip(Math.min(frame, center + 1))) > 0.105;
      }
      let original;
      for (let attempt = 0; attempt < 2; attempt++) {
        let result;
        try {
          result = await interpolator.run({ input });
        } catch (error) {
          // Do not bake a sequence of frozen frames into the checkpoint.
          if (isAvatarDeviceLoss(error)) throw error;
          if (attempt === 0) continue;
          if (signature) throw new Error("Avatar GPU produced invalid frames", { cause: error });
          console.warn("RIFE interpolation unavailable", error);
          interpolator = null;
          break;
        }
        try {
          const values = result.output.data;
          if (
            values.length !== plane * 3 ||
            !evaluateLivePortraitFrameQuality(values, 0, true).accepted ||
            !stableAvatarExposure(values, previous, next)
          )
            continue;
          restoreLipEndpoints(
            values,
            previous,
            next,
            times,
            mask,
            avatarBlinkWeight(motion, lastFrame, frame),
          );
          const observed = target == null ? null : await measure(values);
          // If flow skipped a vowel, sample once nearer the open anchor.
          // Keep the first image unless that actually improves alignment.
          if (
            attempt === 0 &&
            sustained &&
            target > 0.105 &&
            observed?.gap < 0.05 &&
            lastMouth &&
            mouth &&
            Math.max(lastMouth.gap, mouth.gap) > 0.13
          ) {
            original = { pixels: values.slice(), observed };
            const offset = mouth.gap > lastMouth.gap ? 0.18 : -0.18;
            for (let p = 0; p < plane; p++)
              times[p] = Math.max(0.01, Math.min(0.99, times[p] + offset * mask[2 * p]));
            continue;
          }
          if (
            original &&
            !(Math.abs(observed?.gap - target) < Math.abs(original.observed.gap - target))
          )
            break;
          compensate(values, previous, next, linear, observed, target);
          await encode(values);
          stats.interpolated++;
          return;
        } finally {
          result.output.dispose();
        }
      }
      if (original) {
        compensate(original.pixels, previous, next, linear, original.observed, target);
        await encode(original.pixels);
        stats.interpolated++;
        return;
      }
      if (signature) throw new Error("Avatar GPU produced invalid frames");
    }
    stats.fallback++;
    await encode(linear < 0.5 ? previous : next);
  }
  return {
    stats,
    async push(pixels, frame, mouth, state) {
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
        else await interpolate(next, frame, position, mouth);
      }
      previous = next;
      lastFrame = frame;
      lastMouth = mouth;
      return packets.commit(state && { ...state, pixels: next, frame, mouth, stats }, stats.frames);
    },
    previewFrame() {
      if (!thumbnail) return undefined;
      thumbnail.drawImage(canvas, 0, 0, 128, 128);
      return thumbnail.getImageData(0, 0, 128, 128);
    },
    async finish() {
      while (stats.frames < total) await encode(previous);
      return packets.finish(stats.frames);
    },
    async close() {
      packets.close();
      input.dispose();
    },
  };
}
