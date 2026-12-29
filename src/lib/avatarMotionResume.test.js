import test from "node:test";
import assert from "node:assert/strict";
import { JOYVASA_WEB_MODEL } from "../config/joyVasa.js";
import { MOTION_WIDTH, stabilizeAvatarMotion } from "./avatarMotion.js";
import { collectAvatarMotion } from "./avatarMotionResume.js";

const { frames, fps } = JOYVASA_WEB_MODEL.runtime;
const width = MOTION_WIDTH * frames;

function cache() {
  const rows = new Map();
  return {
    rows,
    async get(stage, index) {
      assert.equal(stage, "motion");
      return structuredClone(rows.get(index));
    },
    async put(stage, index, record) {
      assert.equal(stage, "motion");
      assert.equal(record.motion.buffer.byteLength, width * 4);
      assert.equal(record.audio.buffer.byteLength, 10 * 256 * 4);
      rows.set(index, structuredClone(record));
      return true;
    },
  };
}

// Make each prediction depend on its absolute index and on all 400 ms of
// preceding motion and acoustic context. Any restart at index zero diverges.
function take(count, store, { stop, firstWindow } = {}) {
  const calls = [];
  const resumes = [];
  const result = collectAvatarMotion({
    count,
    store,
    firstWindow,
    onResume: (n) => resumes.push(n),
    async predict(index, previous) {
      calls.push(index);
      if (index === stop) throw new Error("GPU lost");
      if (index) {
        assert.equal(previous.motion.length, 10 * MOTION_WIDTH);
        assert.equal(previous.audio.length, 10 * 256);
      } else assert.equal(previous, undefined);
      const audio = Float32Array.from({ length: 10 * 256 }, (_, i) => Math.sin(index * 3 + i));
      const motion = Float32Array.from(
        { length: width },
        (_, i) =>
          Math.cos(index * 5 + i) +
          (index
            ? previous.motion[i % previous.motion.length] * 0.2 +
              previous.audio[i % previous.audio.length] * 0.3
            : 0),
      );
      return { motion, audio };
    },
  });
  return { result, calls, resumes };
}

test("JoyVASA resumes at the original window with exact audio, lips and blink motion", async () => {
  const store = cache();
  const count = 5;
  const clean = await take(count).result;
  await assert.rejects(take(count, store, { stop: 3 }).result, /GPU lost/);
  assert.equal(store.rows.size, 3);
  const restored = take(count, store);
  const recovered = await restored.result;
  assert.equal(recovered.resumedWindows, 3);
  assert.deepEqual(restored.resumes, [3]);
  assert.deepEqual(restored.calls, [3, 4]);
  assert.deepEqual(recovered.firstAudio, clean.firstAudio);
  assert.deepEqual(recovered.output, clean.output);
  const duration = (count * frames - 7) / fps;
  assert.deepEqual(
    stabilizeAvatarMotion(recovered.output, duration),
    stabilizeAvatarMotion(clean.output, duration),
  );
  const complete = take(count, store);
  assert.deepEqual((await complete.result).output, clean.output);
  assert.deepEqual(complete.resumes, [count]);
  assert.deepEqual(complete.calls, []);
});

test("a preview seeds the durable prefix and a changed preview invalidates its dependent windows", async () => {
  const store = cache();
  const preview = await take(1, store).result;
  assert.equal(store.rows.size, 0);
  const firstWindow = { motion: preview.output.buffer, audio: preview.firstAudio };
  const upgrade = take(3, store, { firstWindow });
  const hd = await upgrade.result;
  assert.deepEqual(upgrade.calls, [1, 2]);
  assert.deepEqual((await take(3, store).result).output, hd.output);
  preview.firstAudio[43] = 0.5;
  const changed = take(3, store, { firstWindow });
  const expected = await take(3, null, { firstWindow }).result;
  assert.deepEqual((await changed.result).output, expected.output);
  assert.deepEqual(changed.calls, [1, 2]);
});

test("corrupt windows and interrupted repairs cannot splice in a stale suffix", async () => {
  const store = cache();
  const clean = await take(5, store).result;
  store.rows.get(1).motion[70] = Number.NaN;
  const repair = take(5, store, { stop: 2 });
  await assert.rejects(repair.result, /GPU lost/);
  assert.deepEqual(repair.calls, [1, 2]);
  const retry = take(5, store);
  assert.deepEqual((await retry.result).output, clean.output);
  assert.deepEqual(retry.calls, [2, 3, 4]);
  store.rows.get(3).audio = new Float32Array(3);
  const short = take(5, store);
  assert.deepEqual((await short.result).output, clean.output);
  assert.deepEqual(short.calls, [3, 4]);
});

test("storage quota exhaustion keeps rendering and never saves an incomplete window", async () => {
  const store = cache();
  let writes = 0;
  store.put = async () => {
    writes++;
    return false;
  };
  assert.deepEqual((await take(3, store).result).output, (await take(3).result).output);
  assert.equal(writes, 1);
  await assert.rejects(
    collectAvatarMotion({
      count: 2,
      store,
      predict: async () => ({
        motion: new Float32Array(width),
        audio: new Float32Array(10 * 256).fill(NaN),
      }),
    }),
    /Invalid JoyVASA/,
  );
  assert.equal(writes, 1);
});

test("only a successful window commit resets GPU failure backoff", async () => {
  const saved = [];
  const once = cache();
  const put = once.put;
  once.put = (stage, index, value) => (index === 0 ? put(stage, index, value) : false);
  await collectAvatarMotion({
    store: once,
    count: 4,
    onCommit: (n) => saved.push(n),
    predict: async () => ({ motion: new Float32Array(width), audio: new Float32Array(10 * 256) }),
  });
  assert.deepEqual(saved, [1]);
});
