import test from "node:test";
import assert from "node:assert/strict";
import { APP_LANGUAGES, createTranslator } from "../i18n.js";
import { AVATAR_COPY } from "../i18nAvatar.js";
import { avatarAudioKey } from "./avatarAudio.js";
import { applyAvatar } from "./avatarTimeline.js";
import { avatarModelRetryUrl } from "./modelSources.js";
import { readAvatarModel } from "./avatarModel.js";
import {
  avatarInterpolationTime,
  avatarPauseEnvelope,
  MOTION_WIDTH as width,
  neutralEyeFrame,
  PREVIEW_NEURAL_FPS,
  QUALITY_NEURAL_FPS,
  selectAvatarFrames,
  stabilizeAvatarMotion,
} from "./avatarMotion.js";
import { correctLipOpening, getAvatarCrop, restoreLipEndpoints } from "./avatarPortrait.js";
import { formatAvatarProgress, runAvatarWorkerTask } from "./editorRuntime.js";
import {
  depthGatherIndices,
  optimizePortraitModel,
  packDepthResponses,
} from "./livePortraitConvolution.js";

function motion(count) {
  const values = new Float32Array(count * width);
  for (let i = 0; i < count; i++) {
    const at = i * width;
    values[at + 70] = Math.cos(i * 0.6);
    values[at + 71] = values[at + 72] = i < 6 || i === 54 ? -4 : 1;
    values[at + 34] = i < 6 || i === 54 ? -3 : 0.5;
  }
  return values;
}

test("a blink at the start does not become the neutral eye expression", () => {
  const input = motion(100);
  const processed = stabilizeAvatarMotion(input, 4);
  assert.ok(neutralEyeFrame(input) > 5);
  assert.equal(processed[34], 0.5);
  assert.equal(processed[71], 1);
  assert.ok(processed[54 * width + 71] < -2);
  assert.equal(input[34], -3);
  assert.throws(() => stabilizeAvatarMotion(new Float32Array([NaN, ...input]), 4));
  assert.throws(() => stabilizeAvatarMotion(new Float32Array(), 1));
});

test("motion plan fits the output clip, shares preview timestamps and remains bounded over many windows", () => {
  for (const count of [1, 2, 3, 5, 14, 37, 62, 96, 100, 102, 150, 401, 923]) {
    const source = motion(count);
    const data = stabilizeAvatarMotion(source, count / 25);
    const keys = selectAvatarFrames(data, QUALITY_NEURAL_FPS);
    const preview = selectAvatarFrames(data.subarray(0, 100 * width), PREVIEW_NEURAL_FPS);
    assert.equal(keys[0], 0);
    assert.equal(keys.at(-1), count - 1);
    assert.ok(keys.every((v, i) => i === 0 || v > keys[i - 1]));
    assert.ok(keys.length <= Math.ceil(count / 5) + 2);
    assert.ok(
      preview.every((i) => keys.includes(i)),
      String(count),
    );
    assert.equal(selectAvatarFrames(data, 25).length, count);
  }
});

test("preserve short phoneme closures and follow their actual timing between adjacent frames", () => {
  const values = new Float32Array(26 * width);
  for (let i = 0; i < 26; i++) values[i * width + 70] = Math.min(2, Math.abs(i - 12) * 0.5);
  const frames = selectAvatarFrames(values, 4);
  assert.ok(frames.includes(12));
  const { linear, mouth, eyes } = avatarInterpolationTime(values, 0, 12, 6);
  assert.equal(linear, 0.5);
  assert.ok(mouth < 0 && linear + mouth > 0);
  assert.equal(eyes, 0);
});

test("a new acoustic window eases the pose discontinuity without modifying its rendered prefix", () => {
  const values = motion(200);
  for (let i = 100; i < 200; i++) values[i * width + 68] = 1;
  const preview = stabilizeAvatarMotion(values, 4);
  const full = stabilizeAvatarMotion(values, 8);
  assert.deepEqual(preview, full.subarray(0, preview.length));
  assert.ok(full[100 * width + 68] < 0.1);
  assert.equal(full[112 * width + 68], 1);
  assert.equal(stabilizeAvatarMotion(values, 4.01).length, 101 * width);
});

test("the audio motion cache distinguishes source cuts, speed and curves, not placement", () => {
  const base = { sourceStart: 1, duration: 2, playbackRate: 1, sourceDuration: 2 };
  const key = avatarAudioKey(base);
  assert.equal(key, avatarAudioKey({ ...base, start: 10 }));
  for (const change of [
    { sourceStart: 2 },
    { sourceDuration: 3 },
    { duration: 1 },
    { playbackRate: 1.5 },
    { speedCurve: { enabled: true, points: [1, 2] } },
  ])
    assert.notEqual(key, avatarAudioKey({ ...base, ...change }));
});

test("off-center faces stay within the crop and the largest face takes priority", () => {
  const face = (cx, cy, dist) => ({
    five: [
      { x: cx - dist / 2, y: cy },
      { x: cx + dist / 2, y: cy },
      null,
      { x: cx - 0.03, y: cy + 0.12 },
      { x: cx + 0.03, y: cy + 0.12 },
    ],
  });
  const a = getAvatarCrop([face(0.1, 0.5, 0.02), face(0.81, 0.5, 0.08)], 1200, 600);
  assert.ok(a.x > 700 && a.x + a.size <= 1200 && a.y >= 0 && a.y + a.size <= 600);
  assert.ok(Math.abs(a.eyes[0] - 0.5) < 1e-6);
  assert.ok(a.mouth[1] > a.eyes[1]);
  assert.deepEqual(getAvatarCrop([], 720, 1280), { x: 0, y: 190, size: 720 });
});

test("3D convolution lowering preserves depth order, padding and channel alignment", () => {
  const indices = depthGatherIndices(2, 3, 3, 8);
  assert.deepEqual(
    Array.from(indices),
    [6, 0, 1, 6, 3, 4, 6, 6, 0, 1, 2, 3, 4, 5, 6, 6, 1, 2, 6, 4, 5, 6, 6, 6],
  );
  for (const kernel of [1, 3, 7]) {
    const channels = 5,
      depth = 16,
      aligned = Math.ceil((channels * kernel) / 8) * 8;
    const rows = depthGatherIndices(channels, depth, kernel, aligned);
    const input = Array.from({ length: depth * channels }, (_, i) => Math.sin(i));
    input.push(0);
    for (let z = 0; z < depth; z++) {
      let expected = 0,
        actual = 0;
      for (let c = 0; c < channels; c++)
        for (let k = 0; k < kernel; k++) {
          const iz = z + k - Math.floor(kernel / 2);
          const weight = Math.cos(c * kernel + k);
          if (iz >= 0 && iz < depth) expected += weight * input[c * depth + iz];
          actual += weight * input[rows[z * aligned + c * kernel + k]];
        }
      assert.equal(actual, expected);
    }
  }
  assert.throws(() => optimizePortraitModel(new Uint8Array([58, 0]).buffer, 13), /graph version/);
});

test("a corrupt or short model is rejected before ORT sees it", async () => {
  const urls = () => ["data:application/octet-stream;base64,YWJj"];
  const artifact = {
    bytes: 3,
    sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  };
  const bytes = await readAvatarModel("model", artifact, urls);
  assert.equal(new TextDecoder().decode(bytes), "abc");
  await assert.rejects(readAvatarModel("model", { ...artifact, bytes: 4 }, urls), /Incomplete/);
  await assert.rejects(readAvatarModel("model", { ...artifact, bytes: 2 }, urls), /Oversize/);
  await assert.rejects(
    readAvatarModel("model", { ...artifact, sha256: "wrong" }, urls),
    /integrity/,
  );
});

test("worker cancellation detaches listeners, and completed workers can be reused", async () => {
  const worker = {
    posted: 0,
    postMessage() {
      this.posted++;
    },
  };
  const ctrl = new AbortController();
  const pending = runAvatarWorkerTask(worker, {}, [], "done", null, ctrl.signal);
  ctrl.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(worker.onmessage, null);
  assert.equal(worker.onerror, null);
  await assert.rejects(runAvatarWorkerTask(worker, {}, [], "done", null, ctrl.signal), {
    name: "AbortError",
  });
  assert.equal(worker.posted, 1);
  const progress = [];
  const next = runAvatarWorkerTask(worker, {}, [], "done", (v) => progress.push(v.progress));
  worker.onmessage({ data: { type: "progress", progress: 50 } });
  worker.onmessage({ data: { type: "done", answer: 42 } });
  assert.deepEqual(progress, [50]);
  assert.equal((await next).answer, 42);
  assert.equal(worker.onmessage, null);
});

test("every language distinguishes the preview limit and resolves progress parameters", () => {
  for (const { id } of APP_LANGUAGES) {
    const t = createTranslator(id);
    assert.ok(AVATAR_COPY[id]);
    for (const key of Object.keys(AVATAR_COPY.en))
      assert.ok(AVATAR_COPY[id][key]?.trim(), id + " " + key);
    assert.match(t("avatarPreviewLength"), /4/);
    assert.notEqual(t("avatarPreviewLength"), t("avatarFullLength"));
    for (const phaseKey of [
      "avatarProgressKeyframe",
      "avatarProgressMotionStep",
      "avatarProgressResuming",
      "avatarProgressRecovering",
      "avatarProgressDroppedCorruptFrame",
      "avatarProgressRetryCorruptFrame",
    ]) {
      const text = formatAvatarProgress(t, { phaseKey, phaseParams: { current: 3, total: 14 } });
      assert.match(text, /3\/14/);
      assert.doesNotMatch(text, /[{}]/);
    }
  }
});
test("a truncated model part can switch mirrors without counting it twice", async () => {
  const events = [];
  const bytes = await readAvatarModel(
    ["chunk"],
    { bytes: 3, sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" },
    () => [
      "data:application/octet-stream;base64,eA==",
      "data:application/octet-stream;base64,YWJj",
    ],
    (loaded) => events.push(loaded),
  );
  assert.equal(new TextDecoder().decode(bytes), "abc");
  assert.equal(events.at(-1), 3);
  assert.ok(events.every((n) => n <= 3));
});

test("silent still sections are cheap, even as a short spoken clip keeps its middle opening", () => {
  const silent = new Float32Array(100 * width);
  assert.deepEqual(selectAvatarFrames(silent, QUALITY_NEURAL_FPS), [0, 99]);
  const word = silent.slice(0, 10 * width);
  word[4 * width + 70] = 3;
  assert.ok(selectAvatarFrames(word, PREVIEW_NEURAL_FPS).includes(4));
});

test("lip calibration adds the missing vertical opening without flattening the rest of the expression", () => {
  const points = new Float32Array(63);
  const motion = { scale: { data: [1] }, exp: { data: new Float32Array(63) } };
  const drive = { scale: 1, exp: new Float32Array(63) };
  correctLipOpening(points, motion, drive, drive, 0, 0.3);
  assert.ok(points[58] > 0 && points[61] < 0);
  assert.equal(points.filter((v) => v !== 0).length, 2);
  assert.ok(points[58] - points[61] <= 0.0551);
  points.fill(0);
  drive.exp[58] = 0.09;
  correctLipOpening(points, motion, drive, drive, 0, 0.3);
  assert.ok(points.every((v) => v === 0));
  correctLipOpening(points, motion, drive, drive, 0.22, 0);
  assert.ok(points[58] < 0 && points[61] > 0);
});

test("filmstrip extraction during an upgrade preserves the clip ID, transform and adjacent media", () => {
  const before = {
    id: "image",
    type: "video",
    src: "preview",
    duration: 4,
    baseTransform: { scale: 2 },
  };
  const after = {
    ...before,
    trackFrames: [1, 2],
    trackFrameSampling: "exact",
    trackFrameDuration: 4,
  };
  const neighbor = { id: "neighbor", type: "image", duration: 2 };
  const initial = {
    previewVisualSegment: before,
    previewVisualSegmentIndex: 0,
    previewVisualSrc: before.src,
    selectedAudioSegment: { id: "voice", duration: 4 },
    audioBlob: new Blob(),
    trackLocks: {},
    visualSegments: [before, neighbor],
  };
  let committed;
  const current = {
    ...initial,
    previewVisualSegment: after,
    visualSegments: [after, neighbor],
    commitVisualSegments(segments) {
      committed = segments;
    },
    t: (key) => key,
    setCurrentTime: (t) => assert.equal(t, 0),
  };
  const hd = { type: "video", src: "hd", duration: 4, id: "hd" };
  assert.equal(applyAvatar(initial, current, hd), true);
  assert.equal(committed[0].id, before.id);
  assert.equal(committed[0].src, "hd");
  assert.deepEqual(committed[0].baseTransform, before.baseTransform);
  assert.equal(committed[1], neighbor);
  assert.deepEqual(committed[0].trackFrames, []);
  committed = undefined;
  for (const patch of [
    { trackLocks: { image: true } },
    { visualSegments: [{ ...after, duration: 3 }, neighbor] },
    { visualSegments: [{ ...after, filterId: "warm" }, neighbor] },
    { visualSegments: [after, neighbor, { id: "extra" }] },
    { visualSegments: [neighbor, after] },
    { selectedAudioSegment: { ...current.selectedAudioSegment, start: 1 } },
    { selectedAudioSegment: { ...current.selectedAudioSegment, sourceStart: 1 } },
    { audioBlob: new Blob() },
  ])
    assert.equal(applyAvatar(initial, { ...current, ...patch }, hd), false);
  assert.equal(applyAvatar(initial, current, { ...hd, duration: 6 }), false);
  assert.equal(applyAvatar(initial, current, { ...hd, duration: 0.04 }), false);
  assert.equal(committed, undefined);
});

test("lip interpolation holds the true endpoints and leaves unrelated pixels alone", () => {
  const times = Float32Array.of(0.01, 0.16, 0.5, 0.97, 0.99);
  const mask = Float32Array.of(1, 0, 1, 0, 1, 0, 1, 0, 0, 1);
  const values = new Float32Array(15).fill(0.5);
  restoreLipEndpoints(values, new Float32Array(15), new Float32Array(15).fill(1), times, mask);
  for (const p of [0, 5, 10]) {
    assert.equal(values[p], 0);
    assert.ok(Math.abs(values[p + 1] - 0.25) < 1e-5);
    assert.equal(values[p + 2], 0.5);
    assert.equal(values[p + 3], 1);
    assert.equal(values[p + 4], 0.5);
  }
});

test("wide motion-mask filters keep every depth offset and add zero outside the volume", () => {
  const channels = 3,
    out = 2,
    depth = 8,
    kernel = 7;
  const source = Float32Array.from({ length: channels * out * kernel ** 3 }, (_, i) =>
    Math.sin(i * 0.17),
  );
  const { inputWidth, packed, reordered, indices } = packDepthResponses(
    new Uint8Array(source.buffer),
    channels,
    out,
    depth,
    kernel,
    4,
  );
  const filters = new Float32Array(reordered.buffer);
  assert.equal(inputWidth, 8);
  assert.equal(packed, 32);
  const area = kernel ** 2;
  for (let o = 0; o < out; o++)
    for (let z = 0; z < depth; z++) {
      let expected = 0,
        actual = 0;
      for (let k = 0; k < kernel; k++) {
        const row = indices[(o * depth + z) * kernel + k];
        const plane = z + k - 3;
        if (plane < 0 || plane >= depth) {
          assert.equal(row, packed * depth);
          continue;
        }
        for (let c = 0; c < inputWidth; c++)
          for (let p = 0; p < area; p++) {
            const value = (i) => Math.cos((i * channels + c) * area + p);
            if (c < channels)
              expected += value(plane) * source[((o * channels + c) * kernel + k) * area + p];
            actual +=
              value(Math.floor(row / packed)) *
              filters[((row % packed) * inputWidth + c) * area + p];
          }
      }
      assert.equal(actual, expected);
    }
});

test("sustained pauses relax just the mouth, preserving the first preview and quiet speech", () => {
  const samples = new Float32Array(128000).fill(0.0001);
  samples.fill(0, 3 * 640, 6 * 640);
  samples.fill(0, 25 * 640, 50 * 640);
  samples.fill(0, 88 * 640, 114 * 640);
  const pauses = avatarPauseEnvelope(samples);
  assert.equal(pauses[4], 0);
  assert.equal(pauses[18], 0);
  assert.ok(pauses[25] > 0 && pauses[25] < 1);
  assert.equal(pauses[32], 1);
  assert.equal(pauses[49] < pauses[48], true);
  assert.equal(pauses[50], 0);
  const first = avatarPauseEnvelope(samples.subarray(0, 64000));
  assert.deepEqual(pauses.subarray(0, 100), first);
  const values = motion(200);
  values[10 * width + 70] = -2;
  const original = stabilizeAvatarMotion(values, 8);
  const relaxed = stabilizeAvatarMotion(values, 8, pauses);
  assert.deepEqual(stabilizeAvatarMotion(values, 4, first), relaxed.subarray(0, 100 * width));
  assert.ok(relaxed[35 * width + 70] < -1.8);
  for (let i = 0; i < 200; i++) {
    for (const dim of [3, 25, 33, 42, 63, 67, 68, 71, 72])
      assert.equal(relaxed[i * width + dim], original[i * width + dim]);
  }
  const light = selectAvatarFrames(relaxed, PREVIEW_NEURAL_FPS, pauses);
  const full = selectAvatarFrames(relaxed, QUALITY_NEURAL_FPS, pauses);
  assert.ok(light.every((k) => full.includes(k)));
  assert.ok(full.length < selectAvatarFrames(relaxed, QUALITY_NEURAL_FPS).length);
});
test("an all-silent clip has no phantom speech, including at the end of the recording", () => {
  const pauses = avatarPauseEnvelope(new Float32Array(64000));
  assert.ok(pauses.every((v) => v === 1));
  const stable = stabilizeAvatarMotion(motion(100), 4, pauses);
  for (let i = 0; i < 100; i++) assert.ok(stable[i * width + 70] < -1.8);
});

test("a same-length corrupt response is discarded and the alternate mirror is verified", async () => {
  const bytes = await readAvatarModel(
    "single",
    { bytes: 3, sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" },
    () => [
      "data:application/octet-stream;base64,eHl6",
      "data:application/octet-stream;base64,YWJj",
    ],
  );
  assert.equal(new TextDecoder().decode(bytes), "abc");
});

test("an explicit recovery URL keeps the model revision and an existing version query", () => {
  const url = "https://example.org/resolve/hash/liveportrait-webgpu/part-aa?v=1b4630bf";
  assert.equal(avatarModelRetryUrl(url), url + "&avatar-retry=1");
  assert.equal(avatarModelRetryUrl(avatarModelRetryUrl(url)), avatarModelRetryUrl(url));
});
