// Local, short-lived thumbnails for scrubbing. Each frame keeps the decoded
// presentation time: masks must follow the pixels, never the requested thumb.
export async function primeScrubFrames(segment, video, start, end, cache, signal) {
  if (
    typeof VideoDecoder === "undefined" ||
    !(segment.blob instanceof Blob || segment.src?.startsWith("blob:"))
  )
    return;
  const { createVideoFrameReader } = await import("./videoFrameReader.js");
  if (signal.aborted) return;
  // Cap both the decoder work and the memory budget, including on 4K sources.
  const span = Math.min(end - start, 24);
  const width = video.videoWidth,
    height = video.videoHeight;
  if (span <= 0 || !width || !height) return;
  const count = Math.min(96, Math.ceil(span * 9));
  const scale = Math.min(
    1,
    384 / Math.max(width, height),
    Math.sqrt(6000000 / (count * width * height)),
  );
  const size = { width: Math.round(width * scale), height: Math.round(height * scale) };
  const times = Array.from({ length: count }, (_, i) => start + (span * i) / count);
  const reader = await createVideoFrameReader(segment, times, size, signal);
  if (!reader) return;
  try {
    for (const time of times) {
      const frame = await reader.nextFrame();
      if (signal.aborted) return;
      if (
        !frame?.canvas ||
        !Number.isFinite(frame.timestamp) ||
        Math.abs(time - frame.timestamp) > 0.15 ||
        frame.timestamp < start - 0.001
      )
        continue;
      const source = document.createElement("canvas");
      source.width = frame.canvas.width;
      source.height = frame.canvas.height;
      source.getContext("2d").drawImage(frame.canvas, 0, 0);
      cache.push({ source, timestamp: frame.timestamp, proxy: true });
    }
  } finally {
    await reader.dispose();
  }
}

export function closestScrubFrame(cache, time) {
  let best = null,
    error = 0.15;
  for (const frame of cache) {
    const distance = Math.abs(time - frame.timestamp);
    if (distance < error) {
      best = frame;
      error = distance;
    }
  }
  return best;
}
