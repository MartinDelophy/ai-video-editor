import assert from "node:assert/strict";
import test from "node:test";
import { createRelightColorPreview, getRelightClipKey } from "./relightColorPreview.js";
import { DEFAULT_RELIGHT, repaintRelightColor, renderRelighting } from "./videoRelighting.js";

function frameClock() {
  const queue = new Map();
  let id = 0;
  return {
    requestAnimationFrame(callback) { queue.set(++id, callback); return id; },
    cancelAnimationFrame(key) { queue.delete(key); },
    tick() {
      const batch = [...queue.values()];
      queue.clear();
      batch.forEach(callback => callback());
      return batch.length;
    },
  };
}

test("an imported overlay can share an ID without sharing the main clip's tint", () => {
  const preview = createRelightColorPreview(frameClock());
  preview.stage(getRelightClipKey("same", true), "#8642ce");
  assert.equal(preview.read(getRelightClipKey("same")), undefined);
  assert.equal(preview.read(getRelightClipKey("same", true)), "#8642ce");
  assert.equal(getRelightClipKey(undefined), null);
});

test("a color drag paints only the newest tint per frame in the owning editor", () => {
  const clock = frameClock();
  const preview = createRelightColorPreview(clock);
  const other = createRelightColorPreview(clock);
  const colors = [];
  const unsubscribe = preview.subscribe(() => colors.push(preview.read("clip")));
  preview.stage("clip", "#135cc9");
  preview.stage("clip", "#8b242a");
  assert.equal(preview.read("overlay"), undefined);
  assert.equal(other.read("clip"), undefined);
  assert.deepEqual(colors, []);
  assert.equal(clock.tick(), 1);
  assert.deepEqual(colors, ["#8b242a"]);
  preview.stage("clip", "#8b242a");
  assert.equal(clock.tick(), 0);
  unsubscribe();
  preview.stage("clip", "#ffffff");
  clock.tick();
  assert.deepEqual(colors, ["#8b242a"]);
});

test("commit cancels queued work and cancellation restores the displayed frame", () => {
  const clock = frameClock();
  const preview = createRelightColorPreview(clock);
  const colors = [];
  preview.subscribe(() => colors.push(preview.read("overlay")));
  preview.stage("overlay", "#abcdef");
  preview.finish("overlay");
  assert.equal(clock.tick(), 0);
  assert.equal(preview.read("overlay"), undefined);
  preview.stage("overlay", "#224466");
  preview.finish("other", true);
  clock.tick();
  preview.stage("overlay", "#789abc");
  preview.finish("overlay", true);
  assert.equal(clock.tick(), 0);
  assert.deepEqual(colors, ["#224466", undefined]);
});

test("tinting reuses the last three textures, never another canvas or the next video frame", t => {
  const calls = { uploads: 0, draws: 0, copies: 0 };
  let lost = false;
  const gl = new Proxy({
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_, name) => name,
    isContextLost: () => lost,
    texImage2D() { calls.uploads++; },
    uniform3f(name, ...rgb) { if (name === "lightColor") calls.rgb = rgb; },
    drawArrays() { calls.draws++; },
  }, { get: (target, key) => target[key] ?? (() => {}) });
  const surface = { getContext: () => gl };
  const prior = globalThis.document;
  globalThis.document = { createElement: () => surface };
  t.after(() => {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  });
  const canvas = { width: 320, height: 180 };
  const context = {
    canvas,
    clearRect() {},
    drawImage(image) { assert.equal(image, surface); calls.copies++; },
  };
  const render = () => renderRelighting(canvas, { ...canvas }, {}, {}, 0.5, DEFAULT_RELIGHT);
  render();
  repaintRelightColor(context, "#ff0080");
  assert.deepEqual(calls, { uploads: 3, draws: 2, copies: 1, rgb: [1, 0, 128 / 255] });
  repaintRelightColor({ ...context, canvas: { ...canvas } }, "#ff0000");
  lost = true;
  repaintRelightColor(context, "#000000");
  lost = false;
  canvas.width = 640;
  repaintRelightColor(context, "#ffffff");
  assert.equal(calls.copies, 1);
  render();
  assert.equal(calls.uploads, 6);
  assert.equal(calls.draws, 3);
});
