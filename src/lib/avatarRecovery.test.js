import { lipFlowCorrection, stableAvatarExposure } from "./avatarStabilization.js";
import test from "node:test";
import assert from "node:assert/strict";
import { avatarCheckpointKey, avatarDigest, openAvatarCheckpoints } from "./avatarCheckpoints.js";
import { isAvatarDeviceLoss, runWithAvatarRecovery } from "./avatarRecovery.js";
import { createAvatarPackets, readAvatarEndpoint } from "./avatarPackets.js";
import { avatarBlinkWeight, MOTION_WIDTH } from "./avatarMotion.js";
import { avatarFlowTime } from "./avatarArticulation.js";
import { restoreLipEndpoints } from "./avatarPortrait.js";

test("a reimport can resume but other portraits, sound, trims and generation settings cannot", async () => {
  const { signal } = new AbortController();
  const key = (photo = "face", audio = "words", start = 1, fps = 25) =>
    avatarCheckpointKey(new Blob([photo]), new Blob([audio]), { start, fps }, signal);
  assert.equal(await key(), await key());
  assert.equal(
    new Set(
      await Promise.all([
        key(),
        key("other"),
        key("face", "WORDS"),
        key("face", "words", 2),
        key("face", "words", 1, 30),
      ]),
    ).size,
    5,
  );
  await assert.rejects(avatarCheckpointKey(new Blob(["a"]), new Blob(), {}, AbortSignal.abort()), {
    name: "AbortError",
  });
  const disabled = await openAvatarCheckpoints(null);
  assert.equal(disabled.available, false);
  assert.equal(await disabled.commit({}, {}), false);
  assert.equal(await disabled.get("state", 0), undefined);
  disabled.close();
});

test("device loss, planned rotations and repeated losses have independent, bounded recovery", async () => {
  const signal = new AbortController().signal;
  const wait = async () => {};
  let n = 0,
    resets = 0;
  const result = await runWithAvatarRecovery(
    async (advance) => {
      n++;
      if (n === 1) return { rotate: 3 };
      if (n <= 6) {
        advance(n < 5 ? 4 : 5);
        throw Error("Device was lost before MapAsync completed.");
      }
      return { diagnostics: {} };
    },
    () => resets++,
    () => {},
    signal,
    wait,
  );
  assert.deepEqual(result.diagnostics, { rotations: 1, retries: 5 });
  assert.equal(resets, 6);
  assert.equal(isAvatarDeviceLoss(new Error("Model integrity mismatch")), false);
  let calls = 0;
  await assert.rejects(
    runWithAvatarRecovery(
      async (advance) => {
        calls++;
        advance(2);
        throw Error("WebGPU device lost");
      },
      () => {},
      () => {},
      signal,
      wait,
    ),
    /device lost/,
  );
  assert.equal(calls, 4);
  const controller = new AbortController();
  await assert.rejects(
    runWithAvatarRecovery(
      async () => {
        throw Error("Device lost");
      },
      () => {},
      () => controller.abort(),
      controller.signal,
    ),
    { name: "AbortError" },
  );
  await assert.rejects(
    runWithAvatarRecovery(
      async () => {
        throw Error("audio unsupported");
      },
      () => assert.fail(),
      () => {},
      signal,
      wait,
    ),
    /audio unsupported/,
  );
});

test("only an intact endpoint on the same timeline can be used for optical flow", async () => {
  const pixels = new Float32Array(512 * 512 * 3).fill(0.5);
  const record = {
    index: 1,
    frame: 9,
    stats: { frames: 10 },
    signature: "good",
    pixels,
    hash: await avatarDigest(pixels),
    id: "take",
    gain: 1,
    mouth: null,
  };
  const read = (update = {}) =>
    readAvatarEndpoint({ get: async () => ({ ...record, ...update }) }, "good", [0, 9, 14], 25, 15);
  assert.deepEqual(await read(), record);
  for (const update of [
    { signature: "wrong" },
    { frame: 8 },
    { index: 7 },
    { stats: { frames: 12 } },
    { gain: 2 },
    { pixels: new Float32Array(3) },
    { mouth: {} },
  ])
    assert.equal(await read(update), null);
  pixels[8] = 0.7;
  assert.equal(await read(), null);
});

test("missing VP8 prefix or a foreign group never produces a partial success", async () => {
  for (const group of [
    undefined,
    { start: 0, id: "different", packets: [] },
    { start: 0, id: "job", packets: [{ type: "delta" }] },
    { start: 0, id: "job", packets: [null] },
  ]) {
    const packets = createAvatarPackets({
      size: 512,
      fps: 25,
      duration: 1,
      store: { get: async () => group },
      resume: { index: 0, id: "job", stats: { frames: 3 } },
    });
    await assert.rejects(packets.finish(3), /Invalid avatar checkpoint/);
  }
});

test("blink correction protects closing eyes and leaves a steady gaze alone", () => {
  const motion = new Float32Array(2 * MOTION_WIDTH);
  assert.equal(avatarBlinkWeight(motion, 0, 1), 0);
  motion[MOTION_WIDTH + 71] = motion[MOTION_WIDTH + 72] = -4;
  const strength = avatarBlinkWeight(motion, 0, 1);
  const image = new Float32Array(6).fill(0.6);
  restoreLipEndpoints(
    image,
    new Float32Array(6),
    new Float32Array(6).fill(1),
    [0.98, 0.98],
    [0, 1, 0, 0],
    strength,
  );
  assert.equal(image[0], 1);
  assert.equal(image[1], Math.fround(0.6));
});

test("flow clocks keep true endpoints exact and damp single-frame eye spikes without delaying speech", () => {
  const data = new Float32Array(9 * MOTION_WIDTH);
  for (let i = 0; i < 9; i++) {
    data[i * MOTION_WIDTH + 70] = i / 8;
    data[i * MOTION_WIDTH + 71] = data[i * MOTION_WIDTH + 72] = i === 4 ? 4 : i / 8;
  }
  for (const i of [0, 8])
    assert.deepEqual(avatarFlowTime(data, 0, 8, i), { linear: i / 8, mouth: 0, eyes: 0 });
  const t = avatarFlowTime(data, 0, 8, 4);
  assert.ok(t.eyes > 0 && t.eyes < 0.18);
  assert.ok(Math.abs(t.mouth) < 1e-6);
});

test("detect exposure flashes without suppressing a moving mouth", () => {
  const n = 256 * 256;
  const a = new Float32Array(3 * n).fill(0.45),
    b = new Float32Array(3 * n).fill(0.47);
  const mixed = new Float32Array(3 * n).fill(0.46);
  for (let c = 0; c < 3; c++)
    for (let y = 147; y < 184; y++) mixed.fill(0.1, c * n + y * 256 + 100, c * n + y * 256 + 156);
  assert.equal(stableAvatarExposure(mixed, a, b), true);
  assert.equal(stableAvatarExposure(mixed.fill(0.62), a, b), false);
  assert.equal(stableAvatarExposure(mixed.fill(0.29), a, b), false);
});
test("an interrupted mux can be repeated using only committed packets", async (t) => {
  const before = globalThis.VideoFrame,
    old = globalThis.VideoEncoder;
  t.after(() => {
    if (before) globalThis.VideoFrame = before;
    else delete globalThis.VideoFrame;
    if (old) globalThis.VideoEncoder = old;
    else delete globalThis.VideoEncoder;
  });
  let state;
  const groups = [];
  const store = {
    get: async (kind, index) => (kind === "packets" ? groups[index] : state),
    available: true,
    commit: async (current, group) => {
      groups.push(structuredClone(group));
      state = structuredClone(current);
      return true;
    },
  };
  globalThis.VideoFrame = class {
    constructor(canvas, { timestamp }) {
      this.timestamp = timestamp;
    }
    close() {}
  };
  globalThis.VideoEncoder = class {
    constructor(callbacks) {
      this.output = callbacks.output;
    }
    configure() {}
    encode(frame, { keyFrame }) {
      const data = new Uint8Array([keyFrame ? 16 : 17, 2, 3, 0x9d, 0x01, 0x2a, 0, 2, 0, 2]);
      this.output({
        type: keyFrame ? "key" : "delta",
        byteLength: data.length,
        copyTo: (dest) => dest.set(data),
        timestamp: frame.timestamp,
      });
    }
    async flush() {}
    close() {}
  };
  const options = { size: 512, fps: 25, duration: 0.16, store, signature: "xx" };
  const endpoint = { pixels: new Float32Array(4), gain: null };
  const first = createAvatarPackets(options);
  first.add({}, 0);
  await first.commit({ ...endpoint, stats: { frames: 1 } }, 1);
  first.close();
  const second = createAvatarPackets({ ...options, resume: state });
  for (let i = 1; i < 4; i++) second.add({}, i);
  await second.commit({ ...endpoint, frame: 3, stats: { frames: 4 } }, 4);
  second.close();
  const final = createAvatarPackets({ ...options, resume: state });
  const blob = await final.finish(4);
  assert.ok(blob.size > 0);
  assert.deepEqual(
    groups.map((g) => g.start),
    [0, 1],
  );
  assert.deepEqual(
    groups[1].packets.map((p) => p.timestamp),
    [40000, 80000, 120000],
  );
  groups[1].packets[1].data[2] ^= 2;
  await assert.rejects(
    createAvatarPackets({ ...options, resume: state }).finish(4),
    /Invalid avatar checkpoint/,
  );
});

test("lip flow correction stays local, ignores tiny errors and respects closed lips", () => {
  for (const gap of [0, 0.04, 0.65]) assert.equal(lipFlowCorrection({ gap, width: 0.16 }, 0.38), 0);
  const point = { gap: 0.28, width: 0.16 };
  assert.equal(lipFlowCorrection(point, 0.29), 0);
  assert.equal(lipFlowCorrection(null, 0.35), 0);
  const delta = lipFlowCorrection(point, 0.1);
  assert.ok(delta < 0 && delta >= -0.018);
  assert.ok(lipFlowCorrection(point, 0.37) > 0);
});
