import test from "node:test";
import assert from "node:assert/strict";
import { APP_LANGUAGES } from "../i18n.js";
import { faceEffectCopy } from "../i18nFaceEffects.js";
import { createEffectClip, normalizeEffectClips } from "./timelineEffects.js";
import { resolveEffectParameters } from "./effectKeyframes.js";
import { FACE_EFFECT_COLORS, FACE_EFFECT_IDS, isFaceEffect } from "./faceEffectKinds.js";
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

const noveltyKinds = ["rabbit-ears", "angel-halo", "heart-blush"];

test("new accessories keep their color, alignment and size keyframes after reloading", () => {
  for (const kind of noveltyKinds) {
    const clip = createEffectClip(kind, 1);
    clip.parameterKeyframes = [
      { time: 0, values: { alignmentYaw: -10, intensity: 0.3 } },
      { time: 2, values: { alignmentYaw: 30, intensity: 0.9 } },
    ];
    const [restored] = normalizeEffectClips(JSON.parse(JSON.stringify([clip])));
    assert.ok(isFaceEffect(restored));
    assert.equal(restored.effect, kind);
    assert.equal(restored.color, FACE_EFFECT_COLORS[kind]);
    const halfway = resolveEffectParameters(restored, 2);
    assert.equal(halfway.alignmentYaw, 10);
    assert.ok(Math.abs(halfway.intensity - 0.6) < 1e-8);
  }
});

test("ear and cheek mounts fade the far side smoothly in both directions", () => {
  for (const mounts of [rabbitEarMounts, heartBlushMounts]) {
    const [left, right] = mounts(0);
    assert.equal(left.x, -right.x);
    assert.equal(left.opacity, right.opacity);
    let previous = 1;
    for (let i = 0; i <= 110; i++) {
      const yaw = i / 100;
      const [near, far] = mounts(yaw);
      assert.equal(near.opacity, 1);
      assert.equal(far.opacity, mounts(-yaw)[0].opacity);
      assert.ok(far.opacity > 0 && far.opacity <= previous);
      assert.ok(previous - far.opacity < 0.02);
      previous = far.opacity;
    }
    assert.ok(previous < 0.6);
  }
});

function recordingContext() {
  const translations = [],
    colors = [];
  const gradient = { addColorStop: (_, color) => colors.push(color) };
  return {
    translations,
    colors,
    paints: 0,
    globalAlpha: 1,
    translate(x, y) {
      translations.push({ x, y });
    },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    fill() {
      this.paints++;
    },
    stroke() {
      colors.push(this.strokeStyle);
      this.paints++;
    },
    fillRect() {
      this.paints++;
    },
    save() {},
    restore() {},
    rotate() {},
    scale() {},
    transform() {},
    beginPath() {},
    moveTo() {},
    ellipse() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
  };
}

test("the shared renderer anchors ears and halo at the forehead, blush at the nose", () => {
  const pose = { ...frontal, forehead: { x: 230, y: 110 } };
  for (const kind of noveltyKinds) {
    for (const color of [undefined, "invalid", "#319aff"]) {
      const ctx = recordingContext();
      drawFaceAttachment(ctx, pose, kind, { color });
      assert.ok(ctx.paints > 0, kind);
      assert.deepEqual(ctx.translations[0], kind === "heart-blush" ? pose.nose : pose.forehead);
      if (kind !== "heart-blush") assert.ok(ctx.translations[1].y < 0);
      assert.ok(ctx.colors.includes(color === "#319aff" ? color : FACE_EFFECT_COLORS[kind]), kind);
    }
  }
});

test("missing or rejected landmarks do not paint any face effect", () => {
  const five = Array.from({ length: 5 }, () => ({ x: 0.5, y: 0.5 }));
  for (const face of [null, { score: 0.69, five }, { score: 1, five }]) {
    const pose = resolveFaceAttachmentPose(face, 640, 480);
    assert.equal(pose, null);
    for (const kind of noveltyKinds) {
      const ctx = recordingContext();
      drawFaceAttachment(ctx, pose, kind);
      assert.equal(ctx.paints, 0);
      assert.equal(ctx.translations.length, 0);
    }
  }
});
