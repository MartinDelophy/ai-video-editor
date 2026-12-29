import assert from "node:assert/strict";
import test from "node:test";
import { observePreviewShell } from "../hooks/usePreviewFrameSize.js";

function previewShell(width, height) {
  const view = {
    getComputedStyle: () => ({
      paddingLeft: "6px",
      paddingRight: "6px",
      paddingTop: "8px",
      paddingBottom: "2px",
    }),
    ResizeObserver: class {
      constructor(callback) {
        view.resize = callback;
      }
      observe(target) {
        view.target = target;
      }
      disconnect() {
        view.target = null;
      }
    },
  };
  return {
    ownerDocument: { defaultView: view },
    isConnected: true,
    clientWidth: width,
    clientHeight: height,
  };
}

test("detached or superseded preview shells cannot overwrite the new inline size", () => {
  const sizes = [];
  const onSize = (size) => sizes.push(size);
  const first = previewShell(652, 450);
  const originalView = first.ownerDocument.defaultView;
  const disconnect = observePreviewShell(first, 16 / 9, onSize);
  assert.equal(originalView.target, first);
  first.isConnected = false;
  originalView.resize();
  disconnect();
  assert.equal(originalView.target, null);

  const restored = previewShell(492, 410);
  const stop = observePreviewShell(restored, 16 / 9, onSize);
  first.isConnected = true;
  originalView.resize();
  restored.clientWidth = 300;
  restored.ownerDocument.defaultView.resize();
  assert.deepEqual(sizes, [
    { width: 640, height: 360 },
    { width: 480, height: 270 },
    { width: 288, height: 162 },
  ]);
  stop();
});

test("the resize fallback ignores hidden content and cleans up on exit", () => {
  const shell = previewShell(540, 10);
  const view = shell.ownerDocument.defaultView;
  delete view.ResizeObserver;
  const listeners = new Map();
  view.addEventListener = (name, callback) => listeners.set(name, callback);
  view.removeEventListener = (name, callback) => {
    assert.equal(listeners.get(name), callback);
    listeners.delete(name);
  };
  const sizes = [];
  const stop = observePreviewShell(shell, 9 / 16, (size) => sizes.push(size));
  assert.deepEqual(sizes, []);
  shell.clientHeight = 650;
  listeners.get("resize")();
  assert.deepEqual(sizes, [{ width: 360, height: 640 }]);
  stop();
  assert.equal(listeners.size, 0);
});
