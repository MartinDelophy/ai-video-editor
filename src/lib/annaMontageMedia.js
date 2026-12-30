const assetId = asset => asset.assetId || asset.id;
const roundTime = value => Number(value.toFixed(3));

function checkCancelled(signal) {
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
}

// Keep measured onset times separate from the approximate tempo. Only measured
// times can be used to align an edit to the supplied music.
export function measureRhythm(samples, sampleRate, duration) {
  const width = Math.max(1, Math.round(sampleRate * 0.02));
  const energy = [];
  for (let start = 0; start < samples.length; start += width) {
    const stop = Math.min(start + width, samples.length);
    let sum = 0;
    for (let index = start; index < stop; index++) sum += samples[index] ** 2;
    energy.push(Math.sqrt(sum / (stop - start)));
  }
  const peak = energy.reduce((max, value) => Math.max(max, value), 1e-5);
  const levels = energy.map(value => value / peak);
  const onsets = [];
  const votes = new Map();
  for (let i = 2; i < levels.length - 2; i++) {
    const recent = levels.slice(Math.max(0, i - 20), i);
    const threshold = 1.35 * recent.reduce((a, b) => a + b, 0) / recent.length;
    const time = roundTime(i * width / sampleRate);
    const previous = onsets.at(-1);
    if (levels[i] <= Math.max(0.12, threshold) || levels[i] < levels[i - 1]
      || levels[i] <= levels[i + 1] || (previous && time - previous.time <= 0.18)) continue;
    onsets.push({ time, strength: roundTime(levels[i]) });
    if (previous) {
      let tempo = 60 / (time - previous.time);
      while (tempo < 70) tempo *= 2;
      while (tempo > 180) tempo /= 2;
      const bin = Math.round(tempo / 2) * 2;
      votes.set(bin, (votes.get(bin) || 0) + 1);
    }
  }
  const waveform = Array.from({ length: 320 }, (_, i) => {
    const start = Math.floor(i * levels.length / 320);
    const end = Math.max(start + 1, Math.floor((i + 1) * levels.length / 320));
    return roundTime(Math.max(0, ...levels.slice(start, end)));
  });
  const [estimatedBpm = null, score = 0] = [...votes].sort((a, b) => b[1] - a[1])[0] || [];
  return { duration, waveform, onsets: onsets.slice(0, 1000), estimatedBpm, confidence: onsets.length > 3 ? score / (onsets.length - 1) : 0 };
}

export async function readRhythm(blob, signal) {
  checkCancelled(signal);
  if (!(blob instanceof Blob) || blob.size > 100 * 1024 * 1024) throw new Error("MUSIC_TOO_LARGE");
  const Audio = window.AudioContext || window.webkitAudioContext;
  const audio = new Audio();
  try {
    const bytes = await blob.arrayBuffer();
    checkCancelled(signal);
    const decoded = await audio.decodeAudioData(bytes);
    checkCancelled(signal);
    if (decoded.duration > 600) throw new Error("MUSIC_TOO_LONG");
    return measureRhythm(decoded.getChannelData(0), decoded.sampleRate, decoded.duration);
  } finally {
    await audio.close();
  }
}

export function drawWaveform({ waveform, onsets, duration }) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 180;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#102029";
  ctx.fillRect(0, 0, 960, 180);
  ctx.fillStyle = "#40d8c6";
  waveform.forEach((value, index) => ctx.fillRect(index * 3, 90 - value * 65, 2, value * 130));
  ctx.fillStyle = "#eebc70";
  onsets.forEach(point => ctx.fillRect(point.time / duration * 960, 145, 2, 20));
  ctx.fillStyle = "#c8e2e6";
  ctx.font = "13px sans-serif";
  for (let i = 0; i <= 8; i++) ctx.fillText((duration * i / 8).toFixed(1) + "s", Math.min(910, i * 120), 178);
  return canvas.toDataURL("image/png").split(",")[1];
}

// Avoid decoding the full soundtrack of long source videos into memory.
async function sourceRhythm(asset, signal) {
  const { Input, BlobSource, ALL_FORMATS, AudioBufferSink } = await import("mediabunny");
  checkCancelled(signal);
  const input = new Input({ source: new BlobSource(asset.blob), formats: ALL_FORMATS });
  const dispose = () => input.dispose();
  signal?.addEventListener("abort", dispose, { once: true });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track || !(await track.canDecode())) return null;
    const start = Number(asset.sourceStart) || 0;
    const duration = Math.min(45, asset.duration);
    const peaks = new Float32Array(Math.ceil(duration * 50));
    for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(start, start + duration)) {
      checkCancelled(signal);
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const samples = buffer.getChannelData(channel);
        for (let i = 0; i < samples.length; i += 8) {
          const bin = Math.floor((timestamp + i / buffer.sampleRate - start) * 50);
          if (bin >= 0 && bin < peaks.length) peaks[bin] = Math.max(peaks[bin], Math.abs(samples[i]));
        }
      }
    }
    return peaks.some(value => value > 0.001) ? { ...measureRhythm(peaks, 50, duration), sourceStart: start } : null;
  } finally {
    signal?.removeEventListener("abort", dispose);
    if (!signal?.aborted) dispose();
  }
}

export async function presetSamples({ videos, music, inspectMedia, montage, readSourceRhythm = sourceRhythm, signal }) {
  checkCancelled(signal);
  const sample = async asset => {
    const fractions = videos.length === 1 ? [0.1, 0.35, 0.65, 0.9] : [0.2, 0.72];
    const times = fractions.map(value => (Number(asset.sourceStart) || 0) + asset.duration * value);
    try {
      const { frames } = await inspectMedia({ assetId: assetId(asset), times }, { signal });
      return frames?.length ? { asset, frames } : null;
    } catch {
      checkCancelled(signal);
      return null;
    }
  };
  const audioTask = music ? montage.rhythm({ assetId: assetId(music) }, { signal }).catch(() => null) : null;
  const sampled = [];
  for (let i = 0; i < videos.length; i += 2) {
    checkCancelled(signal);
    const batch = await Promise.all(videos.slice(i, i + 2).map(sample));
    sampled.push(...batch.filter(Boolean));
  }
  const audio = await audioTask;
  checkCancelled(signal);
  if (!sampled.length) throw new Error("MONTAGE_VIDEO_UNAVAILABLE");
  const musicAssetId = audio?.ok && audio.analysis.onsets.some(({ time }) => time >= 0.3 && time <= audio.analysis.duration - 0.3)
    ? audio.assetId : null;
  let sound = audio?.ok ? { ...audio, kind: "music" } : null;
  if (!sound) {
    const { asset } = sampled[0];
    try {
      const analysis = await readSourceRhythm(asset, signal);
      if (analysis) sound = { kind: "source", assetId: assetId(asset), analysis, waveformImage: drawWaveform(analysis) };
    } catch {
      checkCancelled(signal); // A silent video or unsupported audio codec can still be edited.
    }
  }
  checkCancelled(signal);
  const content = sampled.flatMap(({ asset, frames }) => [
    { type: "text", text: JSON.stringify({ videoAssetId: assetId(asset), duration: asset.duration,
      sourceStart: Number(asset.sourceStart) || 0, sourceTimes: frames.map(frame => frame.sourceTime) }) },
    ...frames.map(frame => ({ type: "image", mimeType: "image/jpeg", data: frame.data })),
  ]);
  if (sound) content.push(
    { type: "text", text: JSON.stringify({ audioKind: sound.kind, audioAssetId: sound.assetId, analysis: sound.analysis, musicAssetId }) },
    { type: "image", mimeType: "image/png", data: sound.waveformImage },
  );
  return { videoIds: sampled.map(({ asset }) => assetId(asset)), musicAssetId, content,
    frameCount: sampled.reduce((count, item) => count + item.frames.length, 0) };
}
