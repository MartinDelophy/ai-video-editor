// A recognition job owns one source and one small decoded window at a time.
// Repeated trims of a long movie must not call decodeAudioData(movie) per cut.
const WINDOW = 32;
const EPS = 1e-6;
const failure = code => Object.assign(new Error(code), { code });

async function openSource(blob, context, signal) {
  const { Input, BlobSource, ALL_FORMATS, AudioBufferSink } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw failure("no-audio");
    if (!await track.canDecode()) throw failure("decode");
    const [start, end] = await Promise.all([track.getFirstTimestamp(), track.computeDuration()]);
    if (![start, end].every(Number.isFinite) || end < start) throw failure("decode");
    signal?.throwIfAborted();
    const sink = new AudioBufferSink(track);
    return {
      end,
      dispose: () => input.dispose(),
      async read(from, to) {
        const left = Math.max(from, start);
        if (to <= left) return null;
        let buffer, covered = left, missing = 0;
        const copy = (item) => {
          if (!item) return;
          const { buffer: pcm, timestamp } = item;
          const a = Math.max(left, timestamp, covered);
          const b = Math.min(to, timestamp + pcm.duration);
          if (b <= a) return;
          missing += a - covered;
          covered = b;
          const rate = pcm.sampleRate;
          buffer ??= context.createBuffer(1, Math.ceil((to - from) * rate), rate);
          if (rate !== buffer.sampleRate) throw failure("decode");
          const first = Math.round((a - timestamp) * rate);
          const dest = Math.round((a - from) * rate);
          const count = Math.min(Math.round((b - a) * rate), pcm.length - first, buffer.length - dest);
          const out = buffer.getChannelData(0);
          for (let channel = 0; channel < pcm.numberOfChannels; channel++) {
            const samples = pcm.getChannelData(channel);
            for (let i = 0; i < count; i++) out[dest + i] += samples[first + i] / pcm.numberOfChannels;
          }
        };
        // Include the packet straddling a non-keyframe source trim, only once.
        copy(await sink.getBuffer(left));
        for await (const packet of sink.buffers(left, to)) {
          signal?.throwIfAborted();
          copy(packet);
        }
        if (!buffer || missing + to - covered > 0.1) throw failure("decode");
        return buffer;
      },
    };
  } catch (error) {
    input.dispose();
    signal?.throwIfAborted();
    // Older browsers without WebCodecs may still decode small containers.
    // Never fall back to a second recognition request or decode a huge movie.
    if (error.code === "no-audio" || blob.size > 32 * 1024 ** 2) throw error;
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    return { end: buffer.duration, whole: buffer, dispose() {} };
  }
}

export function createCaptionAudioReader(context, signal, open = openSource) {
  let current, source, window;
  const dispose = () => {
    source?.dispose();
    current = source = window = undefined;
  };
  async function* read(blob, sourceStart, sourceDuration) {
    signal?.throwIfAborted();
    if (current !== blob) {
      dispose();
      source = await open(blob, context, signal);
      current = blob;
      window = source.whole && { from: 0, to: source.end, buffer: source.whole };
    }
    const start = Math.max(0, sourceStart);
    const end = Math.min(source.end, start + (sourceDuration ?? source.end));
    if (end - start > 1800 + EPS) throw failure("too-long");
    for (let from = start; from < end - EPS;) {
      signal?.throwIfAborted();
      // Prefer one fresh window over splitting a sentence at a cache boundary.
      if (!window || window.from > from + EPS || window.to < Math.min(end, from + WINDOW) - EPS) {
        const to = Math.min(source.end, from + WINDOW);
        const buffer = await source.read(from, to);
        window = { from, to, buffer };
      }
      signal?.throwIfAborted();
      const to = Math.min(end, window.to, from + WINDOW);
      const { buffer } = window;
      if (buffer) {
        const first = Math.max(0, Math.round((from - window.from) * buffer.sampleRate));
        const length = Math.min(buffer.length - first, Math.round((to - from) * buffer.sampleRate));
        if (length > 0) {
          const slice = context.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
          for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            slice.copyToChannel(buffer.getChannelData(channel).subarray(first, first + length), channel);
          }
          yield { buffer: slice, offset: from - start, duration: end - start };
        }
      }
      from = to;
    }
  }
  return { read, dispose };
}
