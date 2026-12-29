import test from "node:test";
import assert from "node:assert/strict";
import { APP_LANGUAGES, createTranslator } from "../i18n.js";
import { SMART_FRAME_COPY } from "../i18nSmartFrame.js";
import { CAMERA_PRESETS, largestCrop } from "./cameraPath.js";
import {
  cameraTrackFromMotion,
  emphasisCues,
  framingLocalTime,
  framingRegionTrack,
} from "./framingTracks.js";
import {
  choosePoseSubject,
  poseSampleTimes,
  poseSubject,
  sampleSourceTimes,
} from "./poseSubjects.js";
import {
  buildSmartFrameRecord,
  cameraReviews,
  editCameraKeyframe,
  normalizeSmartFrame,
  resolveSmartFrameCropAtTime as at,
  smartFrameCropToPixels,
} from "./smartFrame.js";
import { getVisualSourceTime } from "./visualEffects.js";

const sourceSize = { width: 1920, height: 1080 };
const targetSize = { width: 720, height: 1280 };
const base = largestCrop(sourceSize, targetSize);
const segment = {
  type: "video",
  id: "clip",
  sourceStart: 0,
  duration: 4,
  sourceDuration: 4,
  ...sourceSize,
};
const times = sampleSourceTimes(0, 4);
const close = (a, b, tolerance = 0.000001) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
function person(x = 0.55, reach = 0.065) {
  return {
    label: "person",
    score: 0.96,
    pose: true,
    centerX: x,
    box: { xMin: x - reach, xMax: x + reach, yMin: 0.08, yMax: 0.92 },
    face: { xMin: x - 0.04, xMax: x + 0.04, yMin: 0.08, yMax: 0.21 },
  };
}
function path(settings = CAMERA_PRESETS.dance, subject = () => person(), extra = {}) {
  const samples = times.map((time, i) => ({ time, subject: subject(time, i), source: "pose" }));
  return buildSmartFrameRecord({
    samples,
    sourceSize,
    targetSize,
    targetRatio: "9:16",
    segment,
    settings,
    ...extra,
  });
}

test("pose bounds include raised hands, face and toes, ignoring occluded outliers", () => {
  const pose = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.2, visibility: 1 }));
  pose[11].x = 0.42;
  pose[12].x = 0.58;
  pose[11].y = pose[12].y = 0.32;
  pose[19] = { x: 0.12, y: 0.03, visibility: 0.9 };
  pose[20] = { x: 0.83, y: 0.55, visibility: 0.92 };
  pose[32].y = 0.95;
  pose[31] = { x: 5, y: -1, visibility: 0.1 };
  const s = poseSubject(pose, 16 / 9);
  assert.ok(s.box.xMin < 0.12 && s.box.xMax > 0.83 && s.box.xMax < 0.9);
  assert.ok(s.box.yMin < 0.03 && s.box.yMax > 0.95);
  assert.ok(s.face.yMin < 0.2);
  close(s.centerX, 0.5);
  assert.equal(poseSubject(pose.slice(0, 10)), null);
  assert.equal(choosePoseSubject([person(0.84, 0.15), s], person(0.48)), s);
});

test("a fast gesture is anticipated and released gradually, including after save and restore", () => {
  const track = path(CAMERA_PRESETS.dance, (t) => person(0.51, t === 2 ? 0.26 : 0.07));
  const saved = normalizeSmartFrame(JSON.parse(JSON.stringify(track)));
  assert.ok(at(saved, 1.7).height > 1 && at(saved, 2.3).height > 1);
  assert.ok(at(saved, 2).height >= at(saved, 1.7).height);
  assert.equal(saved.stats.poseCount, times.length);
  assert.deepEqual(cameraReviews(saved, 0, 4), []);
  for (const sample of saved.analysisTrack.samples) {
    const c = at(saved, sample.time),
      b = sample.subject.box;
    close(c.width / c.height, base.width);
    assert.ok(
      c.x <= b.xMin && c.x + c.width >= b.xMax && c.y <= b.yMin && c.y + c.height >= b.yMax,
    );
  }
  const source = smartFrameCropToPixels(at(saved, 2), sourceSize);
  const v = source.viewport;
  assert.ok(v.y > 0 && v.height < 1);
  close(source.width / source.height, (v.width * 720) / (v.height * 1280));
  close(source.y, 0);
  close(source.height, 1080);
});

test("an arm extension on one side does not jerk the camera toward the wrist", () => {
  const record = path(CAMERA_PRESETS.dance, (t) => {
    const s = person();
    if (t === 1.3 || t === 1.4) s.box.xMin = 0.397;
    return s;
  });
  const xs = times.map((time) => at(record, time).x);
  for (let i = 1; i < xs.length; i++) assert.ok(Math.abs(xs[i] - xs[i - 1]) < 0.012);
  assert.deepEqual(cameraReviews(record, 0, 4), []);
});

test("camera moves are directional, and speech cues return to a wide shot", () => {
  const camera = (action) => path({ mode: "camera", action, strength: 0.8 });
  assert.ok(at(camera("push"), 0).width > at(camera("push"), 4).width);
  assert.ok(at(camera("pull"), 0).width < at(camera("pull"), 4).width);
  assert.ok(at(camera("pan"), 0).x < at(camera("pan"), 4).x);
  const emphasis = path(CAMERA_PRESETS.speech, undefined, { cues: [2] });
  assert.ok(at(emphasis, 2).width < at(emphasis, 0).width * 0.93);
  assert.ok(at(emphasis, 2).width < at(emphasis, 4).width * 0.93);
  const image = path(CAMERA_PRESETS.speech, undefined, {
    segment: { ...segment, type: "image" },
    samples: [{ time: 0, subject: person() }],
  });
  assert.ok(at(image, 0).width > at(image, 4).width);
  assert.equal(image.analysisTrack.samples.length, 1);
});

test("interviews suppress jitter while sport framing leaves space in the direction of travel", () => {
  const jitter = path(CAMERA_PRESETS.interview, (_, i) => person(0.5 + (i % 2 ? 0.01 : -0.01)));
  const centers = times.map((t) => at(jitter, t).x);
  assert.ok(Math.max(...centers) - Math.min(...centers) < 0.004);
  const run = path(CAMERA_PRESETS.sport, (t) => person(0.2 + t * 0.14));
  const crop = at(run, 2);
  assert.ok(crop.x + crop.width / 2 > 0.48);
});
test("a cut never interpolates between unrelated subjects or exports a continuous privacy track", () => {
  const samples = times.map((time) => ({
    time,
    subject: person(time < 2 ? 0.2 : 0.8),
    source: "pose",
    cut: time === 2,
  }));
  const r = path(CAMERA_PRESETS.dance, undefined, { samples });
  assert.ok(at(r, 1.999).x < 0.2 && at(r, 2).x > 0.6);
  assert.equal(framingRegionTrack({ ...segment, smartFrame: r }), null);
});
test("lost subjects are flagged, fit the full source on prolonged loss and cannot seed redaction", () => {
  const r = path(CAMERA_PRESETS.dance, (t) => (t > 1 && t < 3 ? null : person()));
  assert.equal(cameraReviews(r, 0, 4)[0].reason, "missing");
  close(at(r, 2).width, 1);
  assert.equal(framingRegionTrack({ ...segment, smartFrame: r }), null);
  assert.ok(framingRegionTrack({ ...segment, duration: 0.8, smartFrame: r }));
});
test("reusable tracking takes independent snapshots and preserves gaps", () => {
  const r = path();
  const track = framingRegionTrack({ ...segment, smartFrame: r });
  const reused = cameraTrackFromMotion(segment, track);
  close(reused.samples[0].subject.box.xMin, r.analysisTrack.samples[0].subject.box.xMin);
  track.samples[0].x = 0;
  assert.notEqual(reused.samples[0].subject.box.xMin, 0);
  track.samples.splice(5, 10);
  assert.ok(cameraTrackFromMotion(segment, track).samples.some((s) => s.state === "lost"));
});
test("manual keyframe edits are reversible, survive serialization and warn on clipping", () => {
  const original = path();
  const edited = editCameraKeyframe(original, 1.5, base, { zoom: 1.75, centerX: 0.2 });
  const saved = normalizeSmartFrame(JSON.parse(JSON.stringify(edited)));
  assert.ok(saved.cropKeyframes.some((k) => k.manual));
  close(at(saved, 1.5).width, base.width / 1.75);
  assert.ok(cameraReviews(saved, 0, 4).some((s) => s.reason === "clipped"));
  const removed = editCameraKeyframe(saved, 1.5, base, null);
  assert.deepEqual(removed.cropKeyframes, original.cropKeyframes);
});
test("sampling and cue navigation respect trims, marker time and variable speed", () => {
  const points = sampleSourceTimes(10, 4010, 10, 480);
  assert.equal(points.length, 480);
  close(points.at(-1), 4010);
  close(points[2] - points[1], points.at(-1) - points.at(-2));
  const clip = { ...segment, sourceStart: 2, sourceDuration: 8, playbackRate: 2 };
  assert.deepEqual(
    emphasisCues(
      clip,
      8,
      [{ time: 7 }, { time: 9 }],
      [{ text: "重点" }, { text: "hello" }],
      [{ start: 11 }, { start: 11.9 }],
    ),
    [4, 8],
  );
  for (const speedCurve of [
    null,
    {
      enabled: true,
      points: [
        { progress: 0, rate: 0.55 },
        { progress: 0.4, rate: 1.2 },
        { progress: 1, rate: 2 },
      ],
    },
  ]) {
    const changed = { ...clip, speedCurve };
    for (const t of times) close(framingLocalTime(changed, getVisualSourceTime(changed, t)), t);
  }
});
test("legacy safe contain records retain their presentation and new ratios never distort crops", () => {
  const old = {
    version: 2,
    enabled: true,
    presentation: "safe-contain",
    cropKeyframes: [{ time: 0, x: 0, y: 0, width: 1, height: 1 }],
  };
  assert.equal(at(old, 1).presentation, "safe-contain");
  assert.equal(at({ ...old, version: 1 }, 1).presentation, "crop");
  const rect = smartFrameCropToPixels(at(path(), 1), sourceSize, sourceSize);
  close(rect.width / rect.height, 16 / 9);
});
test("every language exposes the full framing inspector", () => {
  for (const { id } of APP_LANGUAGES) {
    const t = createTranslator(id);
    for (const key of Object.keys(SMART_FRAME_COPY.en)) {
      const value = SMART_FRAME_COPY[id][key];
      assert.ok(value?.trim(), id + "." + key);
      assert.equal(t(key), value);
    }
  }
});

test("rebuilding a trimmed movement uses the new in/out points and keeps original detections", () => {
  const trimmed = { ...segment, sourceStart: 1.05, sourceDuration: 1.9, duration: 1.9 };
  const r = path({ mode: "camera", action: "push", strength: 0.65 }, undefined, {
    segment: trimmed,
  });
  close(r.cropKeyframes[0].time, 1.05);
  close(r.cropKeyframes.at(-1).time, 2.95);
  assert.ok(at(r, 1.05).width > at(r, 2.95).width * 1.15);
  assert.equal(r.analysisTrack.samples.length, times.length);
  assert.deepEqual(cameraReviews(r, 0, 5).at(-1), { time: 4, end: 5, reason: "missing" });
});
test("a crossing bystander cannot steal a short occlusion, but a new shot can change focus", () => {
  const bystander = person(0.85);
  assert.equal(choosePoseSubject([bystander], person(0.22), 0.1), null);
  assert.equal(choosePoseSubject([bystander], null, 0.1), bystander);
});
test("every pose warning is tied to the original or the actual edited canvas", () => {
  const record = path(CAMERA_PRESETS.dance, () => ({ ...person(), edge: true }));
  assert.deepEqual(cameraReviews(record, 0, 4), [{ time: 0, end: 4, reason: "edge" }]);
  const edited = editCameraKeyframe(record, 2, base, { zoom: 2.1 });
  assert.ok(
    cameraReviews(edited, 0, 4).some((w) => w.reason === "clipped" && w.time <= 2 && w.end >= 2),
  );
});
test("a near-edge interval is navigable without reporting a hard crop", () => {
  const samples = times.map((time) => ({ time, subject: person(), source: "pose" }));
  const record = path(CAMERA_PRESETS.dance, undefined, { samples });
  const key = editCameraKeyframe(record, 2, base, {
    centerX: 0.55 - 0.065 - 0.002 + base.width / 2,
  });
  const near = cameraReviews(key, 0, 4);
  assert.equal(near.length, 1);
  assert.equal(near[0].reason, "near");
  assert.ok(near[0].time <= 2 && near[0].end >= 2);
});

test("inferred face edges flag clipping even when the landmarks themselves are inside", () => {
  for (const [x, y] of [
    [0.02, 0.32],
    [0.98, 0.32],
    [0.5, 0.02],
    [0.5, 0.98],
    [0.5, 0.4],
  ]) {
    const points = Array.from({ length: 33 }, (_, i) =>
      i < 11 ? { x, y } : { x: i % 2 ? 0.42 : 0.58, y: 0.65 },
    );
    const result = poseSubject(points);
    assert.equal(result.edge, x !== 0.5 || y !== 0.4);
  }
});

test("virtual camera still pushes, pulls and pans through a lost shot", () => {
  const lost = (action) => path({ ...CAMERA_PRESETS.speech, action }, () => null);
  for (const action of ["emphasis", "push"]) {
    const p = lost(action);
    assert.ok(at(p, 4).width < at(p, 0).width * 0.92);
  }
  const pull = lost("pull");
  assert.ok(at(pull, 0).height < at(pull, 4).height);
  const pan = lost("pan");
  assert.ok(at(pan, 4).x > at(pan, 0).x + 0.025);
  assert.ok(
    at(
      path(CAMERA_PRESETS.dance, () => null),
      2,
    ).width >= 1,
  );
});

test("reframe reviews the face, protect reviews the entire performer", () => {
  const p = path({ mode: "reframe" }, () => person(0.5, 0.35));
  assert.equal(cameraReviews(p, 0, 4).length, 0);
  p.settings.mode = "protect";
  assert.equal(cameraReviews(p, 0, 4)[0].reason, "clipped");
});

test("numeric legacy sample times survive import while invalid values are excluded", () => {
  const p = path();
  p.analysisTrack.samples = ["1.2", null, "", "oops", 0, "2.4"].map((time) => ({
    time,
    subject: person(),
  }));
  assert.deepEqual(
    normalizeSmartFrame(p).analysisTrack.samples.map((s) => s.time),
    [0, 1.2, 2.4],
  );
});

test("source clock and key navigation clamp persisted playback rates identically", () => {
  for (const playbackRate of [0, -1, 0.1, 1.5, 7, Infinity]) {
    const s = { ...segment, sourceStart: 0.75, playbackRate };
    close(framingLocalTime(s, getVisualSourceTime(s, 2.12)), 2.12);
  }
});

test("pose detection budget preserves short gestures and caps multi-minute takes", () => {
  assert.equal(poseSampleTimes(5, 17).length, 121);
  assert.equal(poseSampleTimes(0, 120).length, 601);
  assert.equal(poseSampleTimes(0, 300).length, 1201);
  const long = poseSampleTimes(4, 3604);
  assert.equal(long.length, 1201);
  assert.equal(long[0], 4);
  assert.equal(long.at(-1), 3604);
});
