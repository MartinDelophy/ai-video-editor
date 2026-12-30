import assert from "node:assert/strict";
import test from "node:test";
import { nextStudioTab, studioTabScroll } from "./studioTabs.js";

const choices = [
  ["a", "A"],
  ["b", "B", true],
  ["c", "C"],
  ["d", "D"],
];

test("tab navigation skips disabled choices, wraps and respects reading direction", () => {
  assert.equal(nextStudioTab(choices, 0, "ArrowRight"), 2);
  assert.equal(nextStudioTab(choices, 0, "ArrowLeft"), 3);
  assert.equal(nextStudioTab(choices, 3, "ArrowRight"), 0);
  assert.equal(nextStudioTab(choices, 0, "ArrowRight", true), 3);
  assert.equal(nextStudioTab(choices, 0, "ArrowLeft", true), 2);
  assert.equal(nextStudioTab(choices, 3, "Home"), 0);
  assert.equal(nextStudioTab(choices, 0, "End"), 3);
  assert.equal(nextStudioTab(choices, 0, "Tab"), -1);
  assert.equal(nextStudioTab([choices[1]], 0, "Home"), -1);
  assert.equal(nextStudioTab([], 0, "End"), -1);
});

test("overflow buttons reveal a selected tab without moving a visible one", () => {
  const view = { viewport: 300, total: 550, offset: 65, width: 70 };
  assert.equal(studioTabScroll({ ...view, left: 120 }), 65);
  assert.equal(studioTabScroll({ ...view, left: 10 }), 0);
  assert.equal(studioTabScroll({ ...view, left: 70 }), 34);
  assert.equal(studioTabScroll({ ...view, left: 300 }), 106);
  assert.equal(studioTabScroll({ ...view, left: 480 }), 250);
  assert.equal(studioTabScroll({ ...view, left: 145, total: 240 }), 0);
  const wide = { ...view, left: 191, width: 267 };
  const offset = studioTabScroll(wide);
  assert.equal(offset, 155);
  assert.equal(studioTabScroll({ ...wide, offset }), offset);
});
