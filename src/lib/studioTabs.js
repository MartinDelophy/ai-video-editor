// Pure position math so keyboard and pointer users see the same selection.
export function nextStudioTab(tabs, current, key, rtl = false) {
  const enabled = tabs.flatMap(([, , disabled], index) => (disabled ? [] : [index]));
  const count = enabled.length;
  if (!count) return -1;
  if (key === "Home") return enabled[0];
  if (key === "End") return enabled[count - 1];
  if (key !== "ArrowLeft" && key !== "ArrowRight") return -1;
  const step = (key === "ArrowRight") !== rtl ? 1 : -1;
  const at = enabled.indexOf(current);
  if (at === -1) return step === 1 ? enabled[0] : enabled[count - 1];
  return enabled[(at + count + step) % count];
}

// Keep the label outside the arrow overlays. A label wider than the available
// space aligns to its start, so repeated selection cannot alternate the offset.
export function studioTabScroll({ left, width, offset, viewport, total, gutter = 36 }) {
  const max = Math.max(0, total - viewport);
  const leading = Math.max(0, left - gutter);
  const trailing = left + width + gutter - viewport;
  const target = Math.min(leading, Math.max(trailing, offset));
  return Math.max(0, Math.min(max, target));
}
