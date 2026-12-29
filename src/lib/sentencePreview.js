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

export async function previewSentenceJoin({ clip, cut }, signal) {
  signal.throwIfAborted();
  const context = new AudioContext();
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
    input = new Input({ source: clip.blob instanceof Blob ? new BlobSource(clip.blob) : new UrlSource(clip.src), formats: ALL_FORMATS });
    const windows = sentenceAudioWindows(clip, cut);
    const buffers = [];
    for (const { start, duration } of windows) {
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
