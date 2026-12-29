import test from "node:test";
import assert from "node:assert/strict";
import { APP_LANGUAGES } from "../i18n.js";
import { faceEffectCopy } from "../i18nFaceEffects.js";
import { createEffectClip, normalizeEffectClips } from "./timelineEffects.js";
import { resolveEffectParameters } from "./effectKeyframes.js";
import { FACE_EFFECT_IDS, isFaceEffect } from "./faceEffectKinds.js";
import { drawFaceAttachment, resolveFaceAttachmentPose } from "./faceAttachments.js";
import { heartBlushMounts, rabbitEarMounts } from "./faceNoveltyEffects.js";
import { crownMount } from "./moonCrownEffect.js";
import { visorProjection } from "./cyberVisorEffect.js";

test("every face effect and accessory control is named in every editor language", () => {
  for (const { id } of APP_LANGUAGES) {
    const copy = faceEffectCopy(id);
    for (const key of [...FACE_EFFECT_IDS, "showPendants", "darkLens", "swapSides", "waitExport"]) {
      assert.ok(copy[key]?.trim(), id + " " + key);
    }
    assert.equal(new Set(FACE_EFFECT_IDS.map((kind) => copy[kind])).size, FACE_EFFECT_IDS.length);
  }
});

for (const [kind, tint, option, value] of [
  ["moon-crown", "#bc92ff", "showPendants", false],
  ["cyber-visor", "#2cecff", "darkLens", true],
]) {
  test(kind + " retains its style and animated fit through saving and trimming", () => {
    const clip = createEffectClip(kind, 1);
    assert.ok(isFaceEffect(clip));
    assert.equal(clip.color, tint);
    assert.equal(clip.intensity, 0.5);
    clip[option] = value;
    clip.parameterKeyframes = [
      { time: 0, values: { color: "#00ff00", alignmentYaw: -20, intensity: 0.2 } },
      { time: 2, values: { color: "#0000ff", alignmentYaw: 30, intensity: 0.8 } },
    ];
    const [restored] = normalizeEffectClips(JSON.parse(JSON.stringify([clip])));
    const halfway = resolveEffectParameters({ ...restored, start: 1.75, sourceOffset: 0.75 }, 2);
    assert.equal(halfway[option], value);
    assert.equal(halfway.intensity, 0.5);
    assert.equal(halfway.alignmentYaw, 5);
    assert.equal(halfway.color, "#008080");
  });
}

test("crown branches mirror each other and the far branch recedes without flipping", () => {
  for (const yaw of [0, 0.3, 0.8, 1.15]) {
    const near = crownMount(-1, yaw, 0.18);
    const far = crownMount(1, yaw, 0.18);
    const mirror = crownMount(-1, -yaw, 0.18);
    assert.ok(far.width > 0 && far.width <= -near.width);
    assert.equal(far.width, -mirror.width);
    assert.equal(far.drop, mirror.drop);
    assert.equal(far.visibility, mirror.visibility);
    assert.ok(far.visibility >= 0 && far.visibility <= near.visibility);
  }
  assert.ok(crownMount(1, 1, 0).visibility < 0.5);
});

const frontal = {
  x: 240,
  y: 200,
  nose: { x: 240, y: 260 },
  angle: 0,
  scale: 120,
  yawRadians: 0,
  pitchRadians: 0.24,
};

test("visor bridge follows the nose in eye coordinates independently of head roll", () => {
  const flat = visorProjection(frontal).point;
  assert.deepEqual(flat(0, 0), [0, 0]);
  const angle = Math.PI / 6;
  const rolled = visorProjection({
    ...frontal,
    angle,
    nose: {
      x: frontal.x - 60 * Math.sin(angle),
      y: frontal.y + 60 * Math.cos(angle),
    },
  });
  assert.ok(Math.abs(rolled.point(0, 0)[0]) < 1e-10);
  const right = visorProjection({ ...frontal, nose: { x: 276, y: 260 }, yawRadians: 0.5 });
  const left = visorProjection({ ...frontal, nose: { x: 204, y: 260 }, yawRadians: -0.5 });
  assert.ok(right.point(0, 0)[0] > 0);
  for (const u of [-1, -0.5, 0, 0.5, 1]) {
    assert.equal(right.point(u, 0)[0], -left.point(-u, 0)[0]);
  }
});

test("visor lens has no folds at extreme head angles and size keyframes", () => {
  for (const scale of [0.7, 1, 1.3]) {
    for (const yaw of [-45, 0, 45]) {
      for (const pitch of [-30, 30]) {
        const pose = { ...frontal, yawRadians: 1.1, nose: { x: 315, y: 270 } };
        const { point } = visorProjection(pose, { yaw, pitch, scale });
        let prev = -Infinity;
        for (let i = -20; i <= 20; i++) {
          const [x, y] = point(i / 20, -16);
          assert.ok(x > prev);
          assert.ok(y < point(i / 20, 1)[1]);
          prev = x;
        }
      }
    }
  }
});

test("new face effects are tracked, restorable and localized", () => {
  for (const kind of ["rabbit-ears", "angel-halo", "heart-blush"]) {
    const clip = createEffectClip(kind, 1);
    assert.ok(isFaceEffect(clip));
    const [restored] = normalizeEffectClips(JSON.parse(JSON.stringify([clip])));
    assert.equal(restored.effect, kind);
    assert.equal(restored.color, clip.color);
    for (const { id } of APP_LANGUAGES) assert.ok(faceEffectCopy(id)[kind]?.trim(), `${id} ${kind}`);
  }
});

test("rabbit ears and heart blush mirror their mounts and fade the far side", () => {
  const ears = rabbitEarMounts(0, 1);
  assert.equal(ears[0].x, -ears[1].x);
  assert.equal(ears[0].height, ears[1].height);
  assert.equal(ears[0].opacity, ears[1].opacity);
  const turnedEars = rabbitEarMounts(0.8, 1);
  assert.ok(turnedEars[0].opacity < turnedEars[1].opacity);
  const cheeks = heartBlushMounts(-0.8, 1);
  assert.ok(cheeks[1].opacity < cheeks[0].opacity);
  assert.equal(cheeks[0].x, -cheeks[1].x);
});

test("new face effects draw only when a usable face exists", () => {
  for (const kind of ["rabbit-ears", "angel-halo", "heart-blush"]) {
    assert.doesNotThrow(() => drawFaceAttachment(null, null, kind));
  }
  assert.equal(resolveFaceAttachmentPose(null, 640, 480), null);
  assert.equal(
    resolveFaceAttachmentPose({ score: 0.69, five: Array.from({ length: 5 }, () => ({ x: 0.5, y: 0.5 })) }, 640, 480),
    null,
  );
});
