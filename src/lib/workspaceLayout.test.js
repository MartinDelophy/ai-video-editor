import assert from "node:assert/strict";
import test from "node:test";
import { getWorkspaceLayout, loadWorkspaceLayout, saveWorkspaceLayout } from "./workspaceLayout.js";

const desktop = { width: 1440, height: 812, available: 1318 };
const narrow = { width: 1280, height: 720, available: 1165 };

test("resets use responsive desktop defaults instead of the last dragged values", () => {
  const normal = getWorkspaceLayout(desktop, {});
  assert.equal(normal.media.value, 302.4);
  assert.equal(normal.inspector.value, 360);
  assert.equal(normal.timeline.value, 38);
  const small = getWorkspaceLayout({ ...narrow, height: 600 }, {});
  assert.equal(small.media.value, 272);
  assert.equal(small.inspector.value, 340);
  assert.equal(small.timeline.value, 36);
  const wide = getWorkspaceLayout({ width: 2560, height: 1440, available: 2423 }, {});
  assert.equal(wide.media.value, 400);
  assert.equal(wide.inspector.value, 480);
});

test("resizing one side keeps the opposite side in place and protects the transport", () => {
  const left = getWorkspaceLayout(desktop, { media: 900 });
  assert.equal(left.media.value, left.media.max);
  assert.equal(left.inspector.value, 360);
  assert.equal(desktop.available - left.media.value - left.inspector.value, 408);
  const right = getWorkspaceLayout(narrow, { inspector: 2000 });
  assert.equal(right.media.value, 272);
  assert.equal(right.inspector.value, right.inspector.max);
  assert.equal(narrow.available - right.media.value - right.inspector.value, 408);
});

test("shrinking a window bounds both panels without discarding preferred sizes", () => {
  const saved = Object.freeze({ media: 438, inspector: 444, timeline: 53 });
  const small = getWorkspaceLayout({ ...narrow, height: 480 }, saved);
  assert.ok(small.media.value < saved.media && small.media.value >= small.media.min);
  assert.ok(small.inspector.value < saved.inspector && small.inspector.value >= small.inspector.min);
  assert.equal(small.media.value + small.inspector.value, narrow.available - 408);
  assert.ok(480 * (1 - small.timeline.value / 100) >= 228);
  const restored = getWorkspaceLayout(desktop, saved);
  for (const key of Object.keys(saved)) assert.equal(restored[key].value, saved[key]);
});

test("timeline resizing reserves the header and gutter above the minimum preview height", () => {
  for (const [height, reservedHeight] of [[480, 50], [540, 50], [541, 59], [670, 59], [671, 69], [812, 71]]) {
    const viewport = { ...desktop, height, reservedHeight };
    const { timeline } = getWorkspaceLayout(viewport, { timeline: 54 });
    assert.equal(timeline.value, timeline.max);
    assert.ok(height * (1 - timeline.max / 100) - reservedHeight >= 228);
    assert.equal(getWorkspaceLayout(viewport, {}).timeline.value, height > 670 ? 38 : height > 540 ? 36 : 35);
  }
});

test("limits remain valid across different window sizes and stored extremes", () => {
  for (const available of [1165, 1267.875, 1318, 1800.25, 2423]) {
    for (const media of [undefined, 1, 273, 366.3, 9100]) {
      for (const inspector of [undefined, 1, 401.8, 8200]) {
        const sizes = getWorkspaceLayout({ ...desktop, available }, { media, inspector, timeline: 99 });
        assert.equal(sizes.timeline.value, 54);
        assert.ok(available - sizes.media.value - sizes.inspector.value >= 408 - 1e-6);
        for (const { min, value, max } of Object.values(sizes)) {
          assert.ok(min <= value && value <= max + 1e-6);
        }
      }
    }
  }
  assert.equal(getWorkspaceLayout(desktop, { timeline: 3 }).timeline.value, 25);
});

test("layout storage accepts only valid sizes, clears on reset and tolerates blocked storage", (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "window", original);
    else delete globalThis.window;
  });
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
      removeItem: key => store.delete(key),
    },
  };
  const sizes = { media: 313.5, inspector: 340, timeline: 45 };
  saveWorkspaceLayout(sizes);
  assert.deepEqual(loadWorkspaceLayout(), sizes);
  const [key] = store.keys();
  store.set(key, '{"media":-1,"inspector":317,"timeline":"no","other":41}');
  assert.deepEqual(loadWorkspaceLayout(), { inspector: 317 });
  store.set(key, "{");
  assert.deepEqual(loadWorkspaceLayout(), {});
  saveWorkspaceLayout({});
  assert.equal(store.size, 0);
  globalThis.window = { get localStorage() { throw new Error("blocked"); } };
  assert.doesNotThrow(() => saveWorkspaceLayout(sizes));
  assert.deepEqual(loadWorkspaceLayout(), {});
});
