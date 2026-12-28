import test from "node:test";
import assert from "node:assert/strict";
import { APP_LANGUAGES } from "../i18n.js";
import { faceEffectCopy } from "../i18nFaceEffects.js";
import { createEffectClip, normalizeEffectClips } from "./timelineEffects.js";
import { isFaceEffect } from "./faceEffectKinds.js";
import { projectButterflyWings } from "./glassButterflyEffect.js";
import { resolveEffectParameters } from "./effectKeyframes.js";

const kind = "glass-butterfly";

test("glass butterflies are editable face clips in every editor language", () => {
  const clip = createEffectClip(kind, 0);
  assert.ok(isFaceEffect(clip));
  assert.equal(clip.intensity, 0.5);
  assert.equal(clip.color, "#44daff");
  for (const { id } of APP_LANGUAGES) {
    const copy = faceEffectCopy(id);
    assert.ok(copy[kind]?.trim() && copy.swapSides?.trim() && copy.waitExport?.trim(), id);
  }
});

test("placement and color animation survive project restore and a left trim", () => {
  const clip = {
    ...createEffectClip(kind, 2),
    swapSides: true,
    parameterKeyframes: [
      { time: 0, values: { color: "#0000ff" } },
      { time: 2, values: { color: "#ff0000" } },
    ],
  };
  const [restored] = normalizeEffectClips(JSON.parse(JSON.stringify([clip])));
  const frame = resolveEffectParameters({ ...restored, start: 2.5, sourceOffset: 0.5 }, 3);
  assert.equal(frame.swapSides, true);
  assert.equal(frame.color, "#800080");
});

test("wings close, open and repeat without accumulating frame state", () => {
  const wings = (phase) => projectButterflyWings(phase, 0, 0.35);
  const open = wings(0);
  const folded = wings(1.6);
  assert.equal(open[0].across, -open[1].across);
  assert.ok(folded[1].across < open[1].across * 0.6);
  assert.ok(folded[1].rise < open[1].rise);
  assert.deepEqual(wings(0), open);
  assert.ok(Math.abs(wings(Math.PI * 2)[1].across - open[1].across) < 1e-10);
});

test("turning the head reverses depth order and mirrors the wing projection", () => {
  const left = projectButterflyWings(0.4, -0.55, 0.2);
  const right = projectButterflyWings(0.4, 0.55, 0.2);
  for (const [i, wing] of left.entries()) {
    assert.equal(wing.side, -right[i].side);
    assert.equal(wing.across, -right[i].across);
    assert.equal(wing.rise, right[i].rise);
    assert.equal(wing.sheen, right[i].sheen);
  }
});
