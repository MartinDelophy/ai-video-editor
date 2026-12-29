import assert from "node:assert/strict";
import test from "node:test";
import { createFaceStabilizer } from "./avatarStabilization.js";

function texture(size, dx, dy) {
  const plane = size * size;
  const data = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    const x = ((i % size) * 512) / size - dx,
      y = (Math.floor(i / size) * 512) / size - dy;
    const luma =
      0.47 +
      0.16 * Math.sin(x / 6 + 0.01 * y) +
      0.18 * Math.cos(y / 8) +
      0.05 * Math.cos(y / 2.1 + x / 3) +
      0.016 * Math.sin(0.94 * x);
    data[i] = luma * 0.94;
    data[i + plane] = luma;
    data[i + 2 * plane] = luma * 1.04;
  }
  return data;
}

for (const size of [256, 512])
  test(`stabilize a held frame without changing lips or background at ${size}px`, () => {
    const ex = size === 512 ? 0.5 : 0.44,
      ey = size === 512 ? 0.39 : 0.42;
    const crop = { eyes: [ex, ey], mouth: [ex + 0.01, ey + 0.205] };
    const stabilize = createFaceStabilizer(size, crop);
    const left = texture(size, 0, 0),
      right = texture(size, 4, -6),
      middle = texture(size, 2, -3);
    const output = left.slice(),
      next = right.slice();
    stabilize(output, left, right, 0.5);
    const before = [0, 0, 0],
      after = [0, 0, 0];
    for (let i = 0; i < output.length; i++) {
      const y = Math.floor((i % (size * size)) / size) / size - ey;
      const x = (i % size) / size - ex;
      const region =
        y > 0.39 && y < 0.43 ? 2 : y > 0.07 && y < 0.11 ? 1 : y > -0.078 && y < 0 ? 0 : -1;
      if (Math.abs(x) < 0.05 && region >= 0) {
        before[region] += Math.abs(left[i] - middle[i]);
        after[region] += Math.abs(output[i] - middle[i]);
      }
      if (Math.abs(x) > 0.25 || (y >= 0.165 && y <= 0.32) || y < -0.18)
        assert.equal(output[i], left[i]);
      assert.ok(output[i] >= 0 && output[i] <= 1);
    }
    for (let i = 0; i < 3; i++) assert.ok(after[i] < before[i] * 0.4);
    assert.deepEqual(left, texture(size, 0, 0));
    assert.deepEqual(right, next);
  });

test("invalid geometry, weak matches and real anchor frames are left untouched", () => {
  const size = 256,
    left = texture(size, 0, 0),
    right = texture(size, 4, -6);
  const stabilize = createFaceStabilizer(size, { eyes: [0.5, 0.39], mouth: [0.5, 0.61] });
  for (const [run, frame, t] of [
    [stabilize, left.slice(), 0],
    [stabilize, left.slice(), 1],
    [stabilize, left, 0.5],
    [stabilize, left.map((v) => v * 0.01), 0.5],
    [stabilize, left.map((v) => 1 - v), 0.5],
    [createFaceStabilizer(size, {}), left.slice(), 0.5],
    [createFaceStabilizer(size, { eyes: [NaN, 0.2] }), left.slice(), 0.5],
  ]) {
    const original = frame.slice();
    run(frame, left, right, t);
    assert.deepEqual(frame, original);
  }
});
