// Each clip keeps its own hit target and source index for drag, keyboard,
// and range selection. Never let CSS minimum widths or gaps change the clock.
export function visualTrackLayout(ranges, duration, viewport, insertIndex = -1, insertDuration = 0) {
  const scale = duration > 0 ? 100 / duration : 0;
  const content = viewport.contentWidth || 0;
  const measured = content > 0 && viewport.viewportWidth > 0;
  // Mount the next filmstrip just before it scrolls into view.
  const left = viewport.scrollLeft - 240;
  const right = viewport.scrollLeft + viewport.viewportWidth + 240;
  return ranges.map((range, index) => {
    const start = range.start * scale;
    const end = range.end * scale;
    const shift = insertIndex >= 0 && index >= insertIndex ? Math.min(100, insertDuration * scale) : 0;
    const x = (start + shift) / 100 * content;
    const width = Math.max(0, end - start);
    const pixels = width / 100 * content;
    // At overview zoom most of a button would be outside its clip.
    const detail = measured && x + pixels >= left && x <= right && pixels >= 32;
    return { start, width, shift, end: end + shift, detail };
  });
}
