// Canvas readers can copy pixels on seeked. Hidden decoders do not reliably
// present a screen frame or fire a video frame callback for every seek.
export function createCanvasScrubber(video, onFrame, onError) {
  let latest = null,
    issued = null,
    timer = 0,
    raf = 0;
  function schedule() {
    if (!raf && !timer) raf = requestAnimationFrame(advance);
  }
  function flush() {
    clearTimeout(timer);
    timer = 0;
    if (latest !== null) schedule();
  }
  function advance() {
    raf = 0;
    if (timer || latest === null || video.seeking || video.readyState < 1) return;
    if (Math.abs(video.currentTime - latest) < 0.0001) {
      decoded();
      return;
    }
    issued = latest;
    video.currentTime = issued;
  }
  function decoded() {
    if (video.seeking || video.readyState < 2) return;
    const settled =
      latest === null || latest === issued || Math.abs(video.currentTime - latest) < 0.0001;
    issued = null;
    if (settled) latest = null;
    // Paint a real intermediate frame, leaving the thumb at the requested
    // time. Only the newest request survives a slow long-GOP decode.
    onFrame(settled);
    if (latest !== null) schedule();
  }
  function clearPending() {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    timer = raf = 0;
    latest = issued = null;
  }
  function failed() {
    clearPending();
    onError?.();
  }
  video.addEventListener("error", failed);
  video.addEventListener("loadeddata", decoded);
  video.addEventListener("seeked", decoded);
  return {
    flush,
    request(time, hasPreview = false) {
      latest = time;
      // Avoid alternating thumbnail and full resolution while dragging.
      if (hasPreview) {
        clearTimeout(timer);
        timer = setTimeout(flush, 72);
      } else flush();
    },
    dispose() {
      clearPending();
      video.removeEventListener("error", failed);
      video.removeEventListener("loadeddata", decoded);
      video.removeEventListener("seeked", decoded);
    },
  };
}
