import { getSpeechMediaBlob } from "./mediaCompatibility.js";
import { decodeAudioRange } from "./decodeAudioRange.js";

// Only read the original sound immediately to either side. Scheduling both
// buffers on the same audio clock avoids a browser seek gap at the join.
export function sentenceAudioWindows(clip, cut, seconds = 1.5) {
  const rate = Number(clip.playbackRate) || 1;
  const offset = Number(clip.sourceStart) || 0;
  return [
    [Math.max(0, cut.start - seconds), cut.start],
    [cut.end, Math.min(clip.duration, cut.end + seconds)],
  ].filter(([start, end]) => end > start)
    .map(([start, end]) => ({ start: offset + start * rate, duration: (end - start) * rate, rate }));
}

export async function previewSentenceJoin({ clip, cut, original = false, windows: join }, signal) {
  signal.throwIfAborted();
  const context = new (window.AudioContext || window.webkitAudioContext)();
  let input;
  const close = () => {
    input?.dispose();
    input = null;
    if (context.state !== "closed") void context.close();
  };
  signal.addEventListener("abort", close, { once: true });
  try {
    await context.resume();
    const { Input, BlobSource, UrlSource, ALL_FORMATS, AudioBufferSink } = await import("mediabunny");
    signal.throwIfAborted();
    let source;
    const rate = Number(clip.playbackRate) || 1;
    const start = Math.max(0, cut.start - 0.45);
    const windows = original ? [{
      start: (Number(clip.sourceStart) || 0) + start * rate,
      duration: (Math.min(clip.duration, cut.end + 0.45) - start) * rate,
      rate,
    }] : join ?? sentenceAudioWindows(clip, cut);
    const buffers = [];
    for (const { start, duration, clip: piece = clip } of windows) {
      signal.throwIfAborted();
      const media = getSpeechMediaBlob(piece) || piece.src;
      if (!input || source !== media) {
        input?.dispose();
        source = media;
        input = new Input({ source: media instanceof Blob ? new BlobSource(media) : new UrlSource(media), formats: ALL_FORMATS });
      }
      buffers.push(await decodeAudioRange(input, start, duration, signal, AudioBufferSink));
      signal.throwIfAborted();
    }
    if (!buffers.some(Boolean)) throw new Error("No decodable audio");
    await new Promise((resolve) => {
      let time = context.currentTime + 0.03;
      let last;
      buffers.forEach((buffer, index) => {
        const { rate, duration } = windows[index];
        if (buffer) {
          const source = context.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = rate;
          source.connect(context.destination);
          source.start(time);
          last = source;
        }
        time += duration / rate;
      });
      signal.addEventListener("abort", resolve, { once: true });
      last.onended = resolve;
    });
  } finally {
    signal.removeEventListener("abort", close);
    close();
  }
}
