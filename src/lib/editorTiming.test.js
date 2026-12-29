import test from "node:test";
import assert from "node:assert/strict";
import { splitVisualSegmentState } from "./timelineCutActions.js";
import { getVisualSourceTime, getVisualPlaybackRateAtTime, resolveVisualTransform } from "./visualEffects.js";
import { getVisualSpeedCurveAverageRate, updateVisualSegmentSpeedCurve } from "./visualSpeedCurve.js";
import { mediaIdentity, preparedMediaForRestore } from "./historyMedia.js";

function close(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, String(a) + " differs from " + b);
}

for (const smooth of [false, true]) {
  test("multiple cuts preserve " + (smooth ? "eased" : "linear") + " speed, clip timing and independent source audio", () => {
    const speedCurve = { enabled: true, smooth, points: [
      { progress: 0, rate: 0.4 }, { progress: 0.45, rate: 2.5 }, { progress: 1, rate: 0.6 },
    ] };
    const rate = getVisualSpeedCurveAverageRate(speedCurve);
    const source = {
      type: "video", duration: 12, sourceStart: 17, sourceDuration: 12 * rate, speedCurve, playbackRate: rate,
      sourceAudioTiming: { sourceStart: 5.5, duration: 12, playbackRate: 1.25, sourceDuration: 15 },
    };
    const [a, rest] = splitVisualSegmentState(source, 2.2, 9.8);
    const [b, c] = splitVisualSegmentState(rest, 6.1, 3.7);
    let clock = 0;
    for (const clip of [a, b, c]) {
      close(clip.sourceDuration, clip.duration * getVisualSpeedCurveAverageRate(clip.speedCurve));
      for (let i = 0; i <= 64; i++) {
        const t = clip.duration * i / 64;
        close(getVisualSourceTime(clip, t), getVisualSourceTime(source, t + clock));
        close(getVisualPlaybackRateAtTime(clip, t), getVisualPlaybackRateAtTime(source, t + clock));
        close(getVisualSourceTime(clip.sourceAudioTiming, t), 5.5 + (clock + t) * 1.25);
      }
      clock += clip.duration;
    }
    const edited = updateVisualSegmentSpeedCurve(b, { ...b.speedCurve, points: [{ progress: 0, rate: 1 }, { progress: 1, rate: 1 }] });
    assert.equal(edited.speedCurve.sourceWindow, undefined);
    close(edited.duration, b.sourceDuration);
    assert.equal(source.speedCurve.sourceWindow, undefined);
  });
}

test("motion after a split retains its position and does not start an unrelated animation early", () => {
  const source = {
    type: "image", duration: 10, baseTransform: { opacity: 0.9 },
    keyframes: [{ time: 0, x: 30 }, { time: 6, opacity: 0.5 }, { time: 10, x: 160, opacity: 0.2 }],
  };
  const [first, last] = splitVisualSegmentState(source, 3.5, 6.5);
  for (const t of [0, 0.1, 1, 3.5, 4.4, 5.9, 6, 7, 9.7, 10]) {
    const clip = t < 3.5 ? first : last;
    const actual = resolveVisualTransform(clip.keyframes, t < 3.5 ? t : t - 3.5, clip.baseTransform);
    const expected = resolveVisualTransform(source.keyframes, t, source.baseTransform);
    close(actual.x, expected.x);
    close(actual.opacity, expected.opacity);
  }
});

test("media preparation updates do not become new undo states", () => {
  const saved = { id: "cut", blob: new Blob(), sourceStart: 7, duration: 3, preparing: true, prepareProgress: 0.3 };
  const prepared = { ...saved, preparing: false, prepareProgress: 1, thumbnail: "poster", peaks: [0.9], meta: "ready", trackFrames: ["frame"] };
  assert.deepEqual(mediaIdentity(saved), mediaIdentity(prepared));
  assert.notDeepEqual(mediaIdentity(prepared), mediaIdentity({ ...prepared, sourceStart: 9 }));
  const restored = preparedMediaForRestore({ userAssets: [{ ...prepared, id: "media", sourceStart: 0, duration: 52 }] })(saved);
  assert.equal(restored.preparing, false);
  assert.deepEqual(restored.trackFrames, ["frame"]);
  assert.equal(restored.sourceStart, 7);
  assert.equal(restored.duration, 3);
  assert.equal(saved.preparing, true);
});

test("undo keeps separate peak slices and ignores preparation from replaced media", () => {
  const blob = new Blob();
  const a = { id: "a", blob, duration: 1, sourceStart: 0, peaks: [0.3] };
  const b = { id: "b", blob, duration: 1, sourceStart: 1, peaks: [0.7] };
  const restore = preparedMediaForRestore({ userAssets: [{ id: "raw", blob, peaks: [0.3, 0.7] }], audioSegments: [a, b] });
  assert.deepEqual(restore({ ...b, peaks: [] }).peaks, [0.7]);
  assert.deepEqual(restore({ ...a, peaks: [] }).peaks, [0.3]);
  assert.deepEqual(restore({ ...a, sourceStart: 3, peaks: [0.1] }).peaks, [0.1]);
  assert.deepEqual(restore({ ...a, blob: new Blob(), peaks: [] }).peaks, []);
});
