import { JOYVASA_WEB_MODEL } from "../config/joyVasa.js";

export const MOTION_FPS = JOYVASA_WEB_MODEL.runtime.fps;
export const MOTION_WIDTH = 73;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const PREVIEW_SECONDS =
  JOYVASA_WEB_MODEL.runtime.windowSamples / JOYVASA_WEB_MODEL.runtime.sampleRate;
export const DEFAULT_AVATAR_FPS = 25;
export const PREVIEW_NEURAL_FPS = 2.1;
export const QUALITY_NEURAL_FPS = 3.5;
const eyeOpening = (a, i) => (a[i * MOTION_WIDTH + 71] + a[i * MOTION_WIDTH + 72]) / 2;

// The first JoyVASA sample is often in the middle of a blink. Relative
// eyelid motion from that sample amplifies every subsequent open eye.
// Choose an open, typical gaze as the reference for just the eye region.
export function neutralEyeFrame(values) {
  const frames = Math.min(Math.floor(values.length / MOTION_WIDTH), MOTION_FPS * 4);
  const order = Array.from({ length: frames }, (_, i) => i);
  order.sort((i, j) => eyeOpening(values, i) - eyeOpening(values, j));
  return order[Math.floor(frames * 0.7)] ?? 0;
}

// HuBERT and the denoiser each see four seconds at a time. The first
// prediction after a boundary can contain a small absolute pose offset.
// Decay that offset into the new trajectory without changing any samples
// from the previous preview or delaying the voiced part of the next word.
function joinMotionWindows(values) {
  const window = JOYVASA_WEB_MODEL.runtime.frames * MOTION_WIDTH;
  for (let start = window; start < values.length; start += window) {
    for (let j = 0; j < MOTION_WIDTH; j++) {
      const before = values[start - MOTION_WIDTH + j];
      const delta = values[start + j] - before;
      const pose = j >= 63 && j < 70;
      const speech = (j >= 51 && j <= 62) || j === 70;
      const width = pose ? 10 : speech ? 2 : 5;
      const predicted = before - values[start - 2 * MOTION_WIDTH + j];
      const offset = delta - clamp(predicted, -Math.abs(delta) * 0.5, Math.abs(delta) * 0.5);
      for (let i = 0; i < width && start + i * MOTION_WIDTH < values.length; i++) {
        const t = (i + 1) / (width + 1);
        const weight = (1 - t) * (1 - t) * (1 + 2 * t);
        values[start + MOTION_WIDTH * i + j] -= offset * weight * (speech ? 0.75 : 1);
      }
    }
  }
}

// The denoiser may invent syllables in long gaps. Detect sustained silence
// in the actual, trimmed 16 kHz signal. A relative floor protects quiet
// recordings. Evaluate windows independently so a preview can be extended.
export function avatarPauseEnvelope(samples) {
  const { sampleRate, frames } = JOYVASA_WEB_MODEL.runtime;
  const step = sampleRate / MOTION_FPS;
  const pause = new Float32Array(Math.ceil(samples.length / step));
  for (let first = 0; first < pause.length; first += frames) {
    const end = Math.min(pause.length, first + frames);
    let peak = 0;
    for (let i = first; i < end; i++) {
      const start = i * step;
      const finish = Math.min(start + step, samples.length);
      let power = 0;
      for (let j = start; j < finish; j++) power += samples[j] * samples[j];
      pause[i] = power / (finish - start);
      peak = Math.max(peak, pause[i]);
    }
    const threshold = Math.min(0.002 ** 2, peak * 0.02 ** 2);
    for (let i = first; i < end;) {
      if (pause[i] > threshold) {
        pause[i++] = 0;
        continue;
      }
      let stop = i + 1;
      while (stop < end && pause[stop] <= threshold) stop++;
      for (let j = i; j < stop; j++) {
        // Ignore short consonant closures. Anticipate the next syllable
        // slightly earlier than the sound, with a smooth two-frame release.
        const t = Math.min(1, i === first ? 1 : (j - i + 1) / 2, stop === end ? 1 : (stop - j) / 3);
        pause[j] = stop - i < 5 ? 0 : t * t * (3 - 2 * t);
      }
      i = stop;
    }
  }
  return pause;
}

function relaxSilentLips(data, pause) {
  if (!pause) return;
  const frames = JOYVASA_WEB_MODEL.runtime.frames;
  const count = Math.min(pause.length, data.length / MOTION_WIDTH);
  for (let first = 0; first < count; first += frames) {
    const end = Math.min(count, first + frames);
    let closed = first * MOTION_WIDTH;
    for (let j = first + 1; j < end; j++)
      if (data[j * MOTION_WIDTH + 70] < data[closed + 70]) closed = j * MOTION_WIDTH;
    // Borrow a real closure from this take. -1.9 corresponds to a small
    // resting gap (~0.012) in the pinned JoyVASA template.
    const rest = data.slice(closed, closed + MOTION_WIDTH);
    for (let frame = first; frame < end; frame++) {
      const weight = pause[frame];
      if (!weight) continue;
      const at = frame * MOTION_WIDTH;
      data[at + 70] += weight * (Math.min(-1.9, data[at + 70]) - data[at + 70]);
      if (rest[70] > -1.2) continue;
      for (const point of [6, 17, 19, 20]) {
        for (let j = point * 3; j < point * 3 + 3; j++) {
          data[at + j] += weight * (rest[j] - data[at + j]);
        }
      }
    }
  }
}

export function stabilizeAvatarMotion(coefficients, duration, pauses) {
  const frames = Math.min(
    Math.floor(coefficients.length / MOTION_WIDTH),
    Math.max(1, Math.ceil(duration * MOTION_FPS)),
  );
  const data = coefficients.slice(0, frames * MOTION_WIDTH);
  if (!frames || !data.every(Number.isFinite)) throw new Error("Invalid JoyVASA motion");
  joinMotionWindows(data);
  relaxSilentLips(data, pauses);
  const reference = neutralEyeFrame(data) * MOTION_WIDTH;
  const result = new Float32Array(data.length);
  for (let i = 0; i < frames; i++) {
    const at = i * MOTION_WIDTH;
    const before = Math.max(0, i - 1) * MOTION_WIDTH,
      after =
        (i === JOYVASA_WEB_MODEL.runtime.frames - 1 ? i : Math.min(frames - 1, i + 1)) *
        MOTION_WIDTH;
    for (let j = 0; j < MOTION_WIDTH; j++) {
      // Suppress isolated pose jitter while retaining short lip closures.
      const weight = j >= 63 && j < 70 ? 0.24 : j >= 51 && j <= 62 ? 0.06 : 0.12;
      let value = data[at + j] + weight * (data[before + j] + data[after + j] - 2 * data[at + j]);
      if ((j >= 30 && j < 51) || j >= 71) {
        // A forced initial blink should not move the gaze or hold the
        // eyelids shut at the start of the shot. Leave later blinks intact.
        const fade = clamp((i - 6) / 4, 0, 1);
        const amount = j < 33 ? 0.38 : j < 51 ? 0.82 : 1;
        value = data[reference + j] + fade * amount * (value - data[reference + j]);
      }
      result[at + j] = value;
    }
  }
  return result;
}

// Use the actual lip and eye ratios (70–72), lower-face displacements,
// pose and translation. The 63 expression components have very different
// training variances, so equal weighting overemphasizes inconspicuous noise.
function visualMotion(data, i) {
  const at = i * MOTION_WIDTH;
  return [
    data[at + 70],
    data[at + 58] * 0.55,
    data[at + 61] * 0.35,
    data[at + 52] * 0.3,
    eyeOpening(data, i) * 0.33,
    data[at + 63] * 9,
    data[at + 64] * 12,
    data[at + 65] * 12,
    data[at + 67] * 6,
    data[at + 68] * 6,
    data[at + 69] * 5,
  ];
}

// Minimize piecewise interpolation error under a fixed inference budget.
// In particular an open-close-open syllable needs its closing frame, not
// the first high-velocity frame on either side of the closure.
function planWindow(data, first, last, fps, candidates) {
  const n = last - first + 1;
  if (n <= 2 || fps >= MOTION_FPS) return Array.from({ length: n }, (_, k) => first + k);
  // Even a short word can start and end on a closed mouth.
  const segments = Math.max(
    n >= 6 ? 2 : 1,
    Math.min(n - 1, Math.round(((n - 1) * fps) / MOTION_FPS)),
  );
  const allowed = candidates && new Set(candidates);
  const maxSpan = Math.ceil(((allowed ? 1.75 : 1.9) * (n - 1)) / segments);
  const track = Array.from({ length: n }, (_, i) => visualMotion(data, first + i));
  // Near-static pauses do not need a full neural render budget.
  if (track.every((row) => row.every((v, dim) => Math.abs(v - track[0][dim]) < 0.045)))
    return [first, last];
  const cost = new Float64Array(n * n);
  for (let a = 0; a < n - 1; a++) {
    for (let b = a + 1; b <= Math.min(a + maxSpan, n - 1); b++) {
      let error = 0;
      for (let i = a + 1; i < b; i++) {
        const { linear, mouth, eyes } = avatarInterpolationTime(
          data,
          a + first,
          b + first,
          i + first,
        );
        error += 0.07 * (mouth * mouth + eyes * eyes);
        for (let dim = 0; dim < track[i].length; dim++) {
          const mix =
            dim < 4 ? clamp(linear + mouth, 0, 1) : dim === 4 ? clamp(linear + eyes, 0, 1) : linear;
          const residual = track[i][dim] - (track[a][dim] + (track[b][dim] - track[a][dim]) * mix);
          error += residual * residual;
        }
      }
      cost[a * n + b] = error + 0.003 * (b - a) ** 2;
    }
  }
  const back = new Int16Array((segments + 1) * n);
  let best = new Float64Array(n).fill(Infinity);
  best[0] = 0;
  for (let s = 1; s <= segments; s++) {
    const next = new Float64Array(n).fill(Infinity);
    for (let b = s; b < n; b++) {
      if (allowed && !allowed.has(first + b)) continue;
      for (let a = Math.max(s - 1, b - maxSpan); a < b; a++) {
        const value = best[a] + cost[a * n + b];
        if (value < next[b]) {
          next[b] = value;
          back[s * n + b] = a;
        }
      }
    }
    best = next;
  }
  if (!Number.isFinite(best[n - 1])) {
    // Extremely clustered HD anchors can make the preview's span limit
    // infeasible. Keep a subset of them so the HD upgrade can reuse them.
    if (candidates?.length) {
      if (candidates.length <= segments + 1) return candidates;
      return Array.from(
        { length: segments + 1 },
        (_, i) => candidates[Math.round((i * (candidates.length - 1)) / segments)],
      );
    }
    throw new Error("Unable to select portrait frames");
  }
  const indices = [last];
  let j = n - 1;
  for (let s = segments; s > 0; s--) {
    j = back[s * n + j];
    indices.push(first + j);
  }
  return indices.reverse();
}

export function selectAvatarFrames(data, neuralFps, pauses) {
  const frames = Math.floor(data.length / MOTION_WIDTH);
  const selected = frames ? [0] : [];
  const fps = clamp(Number(neuralFps) || PREVIEW_NEURAL_FPS, 1, MOTION_FPS);
  // Plan the first window in isolation, so extending a preview to a full
  // take leaves its frames reusable. The two plans share exact timestamps.
  let first = 0;
  while (first < frames - 1) {
    const last = Math.min(
      frames - 1,
      first + JOYVASA_WEB_MODEL.runtime.frames - (first === 0 ? 1 : 0),
    );
    // Spend fewer inferences in long rests while retaining natural blinks
    // and nods. The same multiplier keeps the two modes' anchors nested.
    let resting = 0;
    if (pauses) for (let i = first; i < last; i++) resting += pauses[i] || 0;
    const factor = resting >= MOTION_FPS / 2 ? 1 - (0.5 * resting) / (last - first) : 1;
    const candidates =
      fps === PREVIEW_NEURAL_FPS
        ? planWindow(data, first, last, QUALITY_NEURAL_FPS * factor)
        : undefined;
    selected.push(...planWindow(data, first, last, fps * factor, candidates).slice(1));
    first = last;
  }
  return selected;
}

// The RIFE graph accepts a per-pixel time map. Use the measured mouth/eye
// trajectory near the face and ordinary time elsewhere. The prior bounds
// small, noisy displacements and prevents reversals on nearly still frames.
export function avatarInterpolationTime(data, left, right, frame) {
  const linear = clamp((frame - left) / (right - left), 0, 1);
  const estimate = (dimensions) => {
    let dot = 0,
      length = 0;
    const sample = Math.floor(frame);
    const ratio = frame - sample;
    for (const [axis, gain] of dimensions) {
      const a = data[left * MOTION_WIDTH + axis],
        b = data[right * MOTION_WIDTH + axis];
      const x = data[sample * MOTION_WIDTH + axis];
      const y = data[Math.min(right, sample + 1) * MOTION_WIDTH + axis];
      const diff = (b - a) * gain;
      dot += (x + (y - x) * ratio - a) * gain * diff;
      length += diff * diff;
    }
    const projection = (dot + 0.22 * linear) / (length + 0.22);
    return clamp(projection - linear, -0.7, 0.7);
  };
  return {
    linear,
    mouth: estimate([
      [70, 1],
      [58, 0.55],
      [61, 0.35],
    ]),
    eyes: estimate([
      [71, 0.5],
      [72, 0.5],
    ]),
  };
}
