import test from "node:test";
import assert from "node:assert/strict";
import {
  articulationGain,
  calibratedOpening,
  createMouthTracker,
  lipTimeOffset,
  updateMouthMask,
} from "./avatarArticulation.js";
import {
  MOTION_WIDTH,
  QUALITY_NEURAL_FPS,
  selectAvatarFrames,
  smoothAvatarPose,
} from "./avatarMotion.js";

const crop = { mouth: [0.5, 0.6] };
const face = { x: 0.5, y: 0.62, width: 0.17, noseY: 0.55, gap: 0.24 };

test("the mask follows the lips, leaves the nose alone and preserves the eye clock", () => {
  const mask = new Float32Array(2 * 100 * 100).fill(0.25);
  const at = (x, y) => mask[2 * (y * 100 + x)];
  updateMouthMask(mask, 100, crop, face, { ...face, x: 0.54, y: 0.64 });
  assert.equal(at(52, 55), 0);
  assert.equal(at(52, 60), 1);
  assert.equal(at(52, 66), 1);
  assert.ok(at(52, 58) > 0 && at(52, 58) < 1);
  assert.equal(at(72, 63), 0);
  updateMouthMask(mask, 100, crop, null, { ...face, x: 0.6 });
  assert.equal(at(40, 63), 0);
  assert.equal(at(68, 63), 1);
  updateMouthMask(mask, 100, crop, null, null);
  assert.equal(at(50, 60), 1);
  assert.ok(mask.every((value, i) => (i % 2 === 1 ? value === 0.25 : value >= 0 && value <= 1)));
});

test("opening and closing time maps are monotone and preserve exact endpoints", () => {
  const data = new Float32Array(2 * MOTION_WIDTH);
  for (const change of [-4, 4]) {
    data[MOTION_WIDTH + 70] = change;
    let previous = 0;
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      const mapped = t + lipTimeOffset(data, 0, 1, t, 0);
      assert.ok(mapped >= previous && mapped <= 1);
      if (i === 0 || i === 100) assert.equal(mapped, t);
      previous = mapped;
    }
  }
  data[MOTION_WIDTH + 70] = 0.8;
  assert.equal(lipTimeOffset(data, 0, 1, 0.3, 0.2), 0.2);
});

test("fast vowels spend an existing keyframe on the half-open mouth in either direction", () => {
  const data = new Float32Array(15 * MOTION_WIDTH);
  for (const direction of [-1, 1]) {
    for (let i = 0; i < 15; i++)
      data[i * MOTION_WIDTH + 70] = direction * Math.max(-2, Math.min(2, i - 4));
    assert.deepEqual(selectAvatarFrames(data, QUALITY_NEURAL_FPS), [0, 4, 14]);
  }
});

test("calibration is bounded and does not amplify closures or learn from a closed lip", () => {
  assert.equal(articulationGain(0.06, 0.2), null);
  assert.equal(articulationGain(0.3, 0.01), null);
  assert.equal(articulationGain(0.3, 0.12), 1.22);
  assert.equal(articulationGain(0.16, 0.39), 0.94);
  assert.equal(articulationGain(0.24, 0.24), 1);
  assert.equal(calibratedOpening(0.05, 1.22), 0.05);
  assert.equal(calibratedOpening(0.3, 1.22), 0.3 * 1.22);
  assert.ok(calibratedOpening(0.1, 1.22) > 0.1 && calibratedOpening(0.1, 1.22) < 0.122);
});

test("tracker sends a small RGB probe and rejects invalid or unrelated landmarks", async (t) => {
  const original = globalThis.ImageData;
  globalThis.ImageData = class {
    constructor(width, height) {
      this.data = new Uint8ClampedArray(4 * width * height);
    }
  };
  t.after(() => {
    if (original) globalThis.ImageData = original;
    else delete globalThis.ImageData;
  });
  const plane = 512 * 512;
  const pixels = new Float32Array(plane * 3);
  pixels[512 + 1] = 1;
  pixels.fill(1, plane, plane * 2);
  pixels[plane * 3 - 1] = 1;
  const channel = new MessageChannel();
  t.after(() => {
    channel.port1.close();
    channel.port2.close();
  });
  let probe,
    answer = face;
  channel.port1.onmessage = ({ data }) => {
    probe = data.data;
    channel.port1.postMessage(answer);
  };
  const measure = createMouthTracker(channel.port2, crop);
  assert.deepEqual(await measure(pixels), face);
  assert.equal(probe.length, 256 * 256 * 4);
  assert.deepEqual([...probe.slice(0, 4)], [64, 255, 0, 255]);
  assert.deepEqual([...probe.slice(-4)], [0, 255, 64, 255]);
  for (answer of [null, { ...face, noseY: NaN }, { ...face, x: 0.8 }])
    assert.equal(await measure(pixels), null);
  answer = face;
  assert.deepEqual(await measure(pixels), face);
  let calls = 0;
  const broken = createMouthTracker(
    {
      postMessage() {
        calls++;
        throw Error("unavailable");
      },
      close() {},
    },
    crop,
  );
  assert.equal(await broken(pixels), null);
  assert.equal(await broken(pixels), null);
  assert.equal(calls, 1);
  assert.equal(await createMouthTracker(null, crop)(pixels), null);
});

test("steady pose removes rapid shaking while retaining a slow nod and every expression sample", () => {
  const n = 180,
    stride = MOTION_WIDTH;
  const raw = new Float32Array(n * stride);
  for (let i = 0; i < n; i++) {
    const offset = i * stride;
    raw[offset + 58] = Math.sin(i);
    raw[offset + 70] = i === 48 ? -1.9 : 1;
    raw[offset + 71] = raw[offset + 72] = i === 54 ? -4 : 0.4;
    for (let j = 63; j <= 69; j++) raw[offset + j] = 0.5 + (i % 2 ? -0.04 : 0.04);
    raw[offset + 67] += 0.1 * Math.sin((2 * Math.PI * i) / 80);
  }
  const copy = raw.slice();
  const filtered = smoothAvatarPose(raw);
  assert.deepEqual(raw, copy);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < stride; k++)
      if (k < 63 || k > 69) assert.equal(filtered[i * stride + k], raw[i * stride + k]);
  assert.ok(filtered[20 * stride + 67] - filtered[60 * stride + 67] > 0.09);
  for (let i = 1; i < n; i++)
    for (let k = 63; k <= 69; k++)
      assert.ok(Math.abs(filtered[i * stride + k] - filtered[(i - 1) * stride + k]) < 0.012);
});

test("steady pose preserves a preview on upgrade and eases in motion past the join", () => {
  const raw = new Float32Array(160 * MOTION_WIDTH);
  for (let i = 100; i < 160; i++) raw[i * MOTION_WIDTH + 68] = 1;
  const preview = smoothAvatarPose(raw.subarray(0, 100 * MOTION_WIDTH));
  const full = smoothAvatarPose(raw);
  assert.deepEqual(preview, full.subarray(0, preview.length));
  assert.ok(full[100 * MOTION_WIDTH + 68] < 0.04);
  assert.ok(full[120 * MOTION_WIDTH + 68] > 0.5);
  assert.deepEqual(smoothAvatarPose(raw.subarray(0, MOTION_WIDTH)), raw.subarray(0, MOTION_WIDTH));
});
