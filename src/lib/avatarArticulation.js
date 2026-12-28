import { avatarInterpolationTime, MOTION_WIDTH } from "./avatarMotion.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function ramp(value, start, end) {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

// Follow the lips between consecutive generated keyframes rather than
// freezing the source mouth and the tip of the nose on every closure.
export function updateMouthMask(mask, size, crop, left, right) {
  const [x, y] = crop?.mouth ?? [0.5, 0.62];
  const a = left ?? right;
  const b = right ?? left;
  const cx = a ? (a.x + b.x) / 2 : x;
  const cy = a ? (a.y + b.y) / 2 : y + 0.012;
  const scale = a ? clamp((a.width + b.width) / 0.34, 0.8, 1.2) : 1;
  const top = a ? clamp(cy - (a.noseY + b.noseY) / 2 - 0.01, 0.045, 0.072) : 0.068;
  const horizontal = new Float32Array(size);
  for (let i = 0; i < size; i++)
    horizontal[i] = 1 - ramp(Math.abs(i / size - cx), 0.1 * scale, 0.19 * scale);
  for (let j = 0; j < size; j++) {
    const dy = j / size - cy;
    const weight = dy < 0 ? 1 - ramp(-dy, 0.034, top) : 1 - ramp(dy, 0.05, 0.118);
    for (let i = 0; i < size; i++) mask[2 * (j * size + i)] = weight * horizontal[i];
  }
}

// RIFE tends to hold the open endpoint longer during a large closure.
// Remap only the local mouth time. The head and eyes retain their clocks.
export function lipTimeOffset(motion, left, right, linear, mouth) {
  // Convert the standardized channel to fractions of mouth width using
  // std_lip[0] from the bundled JoyVASA motion template.
  const change =
    (motion[right * MOTION_WIDTH + 70] - motion[left * MOTION_WIDTH + 70]) * 0.08875278;
  const strength = ramp(Math.abs(change), 0.1, 0.28);
  if (!strength) return mouth;
  const t = clamp(linear + mouth, 0, 1);
  const bias = change > 0 ? 0.05 + 0.5 * (0.5 - t) : 0.16 + 0.38 * (0.5 - t);
  return clamp(t + strength * 4 * t * (1 - t) * bias, 0, 1) - linear;
}

// Estimate how strongly this face responds, using one moderate opening
// shared by preview and HD. Don't amplify closed mouths or extreme poses.
export function articulationGain(target, observed) {
  if (!(target >= 0.16 && target <= 0.36 && observed >= 0.08 && observed <= 0.42)) return null;
  return clamp(1 + 0.65 * (target / observed - 1), 0.94, 1.22);
}

export function calibratedOpening(target, gain) {
  return target * (1 + (gain - 1) * ramp(target, 0.06, 0.19));
}

// Probe anchors and fast mouth transitions using the same worker. A missing or
// busy face detector must not stop video generation.
export function createMouthTracker(port, crop) {
  return async (pixels) => {
    if (
      !port ||
      !crop?.mouth ||
      typeof ImageData === "undefined" ||
      (pixels.length !== 3 * 512 * 512 && pixels.length !== 3 * 256 * 256)
    )
      return null;
    const channel = port;
    const size = 256,
      plane = 512 * 512;
    const image = new ImageData(size, size);
    if (pixels.length === 3 * size * size) {
      for (let i = 0; i < size * size; i++) {
        for (let c = 0; c < 3; c++) image.data[4 * i + c] = pixels[i + c * size * size] * 255;
        image.data[4 * i + 3] = 255;
      }
    } else
      for (let i = 0; i < size * size; i++) {
        let p = 4 * i - 2 * (i % size);
        for (let c = 0; c < 3; c++, p += plane)
          image.data[4 * i + c] =
            (pixels[p] + pixels[p + 1] + pixels[p + 512] + pixels[p + 513]) * (255 / 4);
        image.data[4 * i + 3] = 255;
      }
    const point = await new Promise((resolve) => {
      function finish(data) {
        clearTimeout(timer);
        channel.onmessage = channel.onmessageerror = null;
        resolve(data);
      }
      function disconnect() {
        finish(null);
        channel.close();
        port = null;
      }
      const timer = setTimeout(disconnect, 1200);
      channel.onmessage = ({ data }) => finish(data);
      channel.onmessageerror = disconnect;
      try {
        channel.postMessage(image, [image.data.buffer]);
      } catch {
        disconnect();
      }
    });
    if (
      !point ||
      ![point.x, point.y, point.noseY, point.width, point.gap].every(Number.isFinite) ||
      Math.hypot(point.x - crop.mouth[0], point.y - crop.mouth[1]) > 0.15
    )
      return null;
    return point;
  };
}

// Smooth the RIFE time map before estimating optical flow. A large jump
// in local time can skip the half-open phase even at a constant output fps.
// Sample symmetrically (no audio delay), anchoring each true neural frame.
export function avatarFlowTime(motion, left, right, position) {
  function sample(at) {
    if (at <= left) return [0, 0];
    if (at >= right) return [1, 1];
    const { linear, mouth, eyes } = avatarInterpolationTime(motion, left, right, at);
    return [
      clamp(linear + lipTimeOffset(motion, left, right, linear, mouth), 0, 1),
      clamp(linear + clamp(eyes, -0.22, 0.22), 0, 1),
    ];
  }
  const linear = clamp((position - left) / (right - left), 0, 1);
  if (linear === 0 || linear === 1) return { linear, mouth: 0, eyes: 0 };
  const before = sample(position - 1),
    center = sample(position),
    after = sample(position + 1);
  const smooth = (channel, weight) =>
    center[channel] + weight * (before[channel] + after[channel] - 2 * center[channel]) - linear;
  // A two-frame seal (p, b, m) is intentional. Averaging it with a
  // neighboring vowel can turn it into a one-frame pop.
  const opening = motion[Math.round(position) * MOTION_WIDTH + 70];
  const speech = ramp(opening, -1.05, -0.2);
  return { linear, mouth: smooth(0, 0.18 * speech), eyes: smooth(1, 0.22) };
}
