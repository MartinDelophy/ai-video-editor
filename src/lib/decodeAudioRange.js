export async function decodeAudioRange(input, start, duration, signal, AudioBufferSink) {
  signal?.throwIfAborted();
  const track = await input.getPrimaryAudioTrack();
  if (!track || !(await track.canDecode())) return null;
  const sink = new AudioBufferSink(track);
  const end = start + duration;
  const wrapped = [];
  const first = await sink.getBuffer(start).catch(() => null);
  if (first) wrapped.push(first);
  for await (const item of sink.buffers(start, end)) {
    signal?.throwIfAborted();
    // The sink yields in presentation order and may repeat the first buffer.
    if (!wrapped.length || Math.abs(wrapped.at(-1).timestamp - item.timestamp) >= 1e-7) wrapped.push(item);
  }
  if (!wrapped.length) return null;
  const sampleRate = wrapped[0].buffer.sampleRate;
  const channels = wrapped[0].buffer.numberOfChannels;
  if (wrapped.some(({ buffer }) => buffer.sampleRate !== sampleRate || buffer.numberOfChannels !== channels)) {
    throw new Error("Audio format changed within the selected range.");
  }
  const output = new AudioBuffer({ numberOfChannels: channels, length: Math.max(1, Math.ceil(duration * sampleRate)), sampleRate });
  wrapped.forEach((item) => {
    const itemStart = item.timestamp;
    const itemEnd = item.timestamp + item.buffer.duration;
    const copyStart = Math.max(start, itemStart);
    const copyEnd = Math.min(end, itemEnd);
    if (copyEnd <= copyStart) return;
    const sourceOffset = Math.max(0, Math.round((copyStart - itemStart) * sampleRate));
    const targetOffset = Math.max(0, Math.round((copyStart - start) * sampleRate));
    const frameCount = Math.min(
      Math.round((copyEnd - copyStart) * sampleRate),
      item.buffer.length - sourceOffset,
      output.length - targetOffset,
    );
    if (frameCount <= 0) return;
    for (let channel = 0; channel < channels; channel += 1) {
      output.copyToChannel(item.buffer.getChannelData(channel).subarray(sourceOffset, sourceOffset + frameCount), channel, targetOffset);
    }
  });
  return output;
}
