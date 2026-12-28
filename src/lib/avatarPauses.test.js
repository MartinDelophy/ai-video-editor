import test from "node:test";
import assert from "node:assert/strict";
import {
  AVATAR_PAUSE_SECONDS,
  avatarPauseEnvelope,
  MOTION_FPS,
  MOTION_WIDTH,
  stabilizeAvatarMotion,
} from "./avatarMotion.js";
import { JOYVASA_WEB_MODEL } from "../config/joyVasa.js";

const { sampleRate, frames, windowSamples } = JOYVASA_WEB_MODEL.runtime;
const step = sampleRate / MOTION_FPS;
const lookahead = Math.round(sampleRate * AVATAR_PAUSE_SECONDS);

test("a pause spanning motion windows has one attack and one release", () => {
  // Frame RMS levels from a Mandarin narration, including a split after
  // frame 199. Neither side of this pause qualifies in isolation.
  const samples = new Float32Array(3 * windowSamples).fill(0.15);
  const db = [-44.58, -86.37, -80.96, -84.25, -88.82, -88.61, -80.56, -34.37];
  db.forEach((level, i) => samples.fill(10 ** (level / 20), (195 + i) * step, (196 + i) * step));
  const pause = avatarPauseEnvelope(samples);
  assert.equal(pause[195], 0);
  assert.equal(pause[196], 0.5);
  assert.deepEqual([...pause.slice(197, 200)], [1, 1, 1]);
  assert.ok(pause[200] < 1 && pause[200] > pause[201] && pause[201] > 0);
  assert.equal(pause[202], 0);
});

test("200 ms of lookahead gives a preview the same closing motion as the full take", () => {
  const samples = new Float32Array(2 * windowSamples).fill(0.11);
  samples.fill(0.00008, windowSamples - 2 * step, windowSamples + lookahead);
  const preview = avatarPauseEnvelope(samples.subarray(0, windowSamples + lookahead));
  const full = avatarPauseEnvelope(samples);
  assert.equal(preview[frames - 1], 1);
  assert.deepEqual(preview.subarray(0, frames), full.subarray(0, frames));
  const motion = new Float32Array(2 * frames * MOTION_WIDTH);
  const prefix = stabilizeAvatarMotion(motion, 4, preview);
  const extended = stabilizeAvatarMotion(motion, 8, full);
  assert.deepEqual(prefix, extended.subarray(0, prefix.length));
});

test("a short closure across a window boundary stays voiced even in a very quiet clip", () => {
  const samples = new Float32Array(2 * windowSamples).fill(0.00001);
  samples.fill(0, windowSamples - 2 * step, windowSamples + 2 * step);
  assert.ok(avatarPauseEnvelope(samples).every((value) => value === 0));
});

test("the 200 ms minimum counts real samples, including partial first and last frames", () => {
  assert.equal(lookahead, 3200);
  const partial = new Float32Array(step + 4 * step + 8);
  partial.fill(0.1, 0, step);
  assert.ok(avatarPauseEnvelope(partial).every((value) => value === 0));
  const start = windowSamples - 2 * step + 73;
  const samples = new Float32Array(start + lookahead + step).fill(0.1);
  samples.fill(0, start, start + lookahead);
  assert.equal(avatarPauseEnvelope(samples)[frames], 1);
  assert.equal(avatarPauseEnvelope(samples.subarray(0, start + lookahead))[frames], 1);
  for (const count of [4 * step + 8, lookahead - 1]) {
    const tail = samples.subarray(0, start + count);
    assert.ok(avatarPauseEnvelope(tail).every((value) => value === 0));
  }
  samples[start + lookahead - 1] = 0.1;
  assert.ok(avatarPauseEnvelope(samples).every((value) => value === 0));
});
