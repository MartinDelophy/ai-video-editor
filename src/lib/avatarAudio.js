import { JOYVASA_WEB_MODEL } from "../config/joyVasa.js";
import { getVisualSourceTime, normalizeVisualPlaybackRate } from "./visualEffects.js";
import { createPitchPreservedAudioBuffer } from "./pitchPreservingTimeStretch.js";

const { sampleRate } = JOYVASA_WEB_MODEL.runtime;

// The same blob may be split into several clips with unrelated speech.
// Timeline position is not part of the source. Trims, speed and curves are.
export function avatarAudioKey(segment = {}) {
  return JSON.stringify([
    segment.sourceStart ?? 0,
    segment.sourceDuration ?? 0,
    segment.duration ?? 0,
    normalizeVisualPlaybackRate(segment.playbackRate),
    segment.speedCurve?.enabled ? segment.speedCurve : null,
  ]);
}

export async function decodeAvatarAudio16k(
  blob,
  segment = {},
  duration = segment.duration,
  signal,
) {
  const OfflineContext = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!OfflineContext) throw new Error("OfflineAudioContext unavailable");
  signal?.throwIfAborted();
  const context = new OfflineContext(1, 1, sampleRate);
  const bytes = await blob.arrayBuffer();
  signal?.throwIfAborted();
  // Let the browser's resampler low-pass the waveform before downsampling.
  const decoded = await context.decodeAudioData(bytes);
  signal?.throwIfAborted();
  const playbackRate = normalizeVisualPlaybackRate(segment.playbackRate);
  const sourceStart = Math.max(0, Number(segment.sourceStart) || 0);
  const available = Math.max(0, decoded.duration - sourceStart);
  const clipDuration = Number(segment.duration) || available / playbackRate;
  const seconds = Math.min(clipDuration, Number(duration) || clipDuration);
  const mapping = { ...segment, sourceStart, playbackRate, duration: clipDuration };
  const start = getVisualSourceTime(mapping, 0);
  const end = Math.min(
    decoded.duration,
    sourceStart + (segment.sourceDuration || available),
    getVisualSourceTime(mapping, seconds),
  );
  if (!(end > start && seconds > 0)) throw new Error("Empty voice clip");
  const hasCurve = segment.speedCurve?.enabled === true && Array.isArray(segment.speedCurve.points);
  const stretch = hasCurve || Math.abs(playbackRate - 1) > 0.0001;
  const buffer = stretch
    ? createPitchPreservedAudioBuffer(context, decoded, {
        sourceOffset: start,
        sourceDuration: end - start,
        playbackRate,
        outputDuration: seconds,
        sourceTimeAtOutputTime: hasCurve ? (time) => getVisualSourceTime(mapping, time) : null,
      })
    : decoded;
  const offset = stretch ? 0 : Math.round(start * sampleRate);
  const length = Math.max(1, Math.round(seconds * sampleRate));
  const count = Math.min(
    length,
    buffer.length - offset,
    stretch ? length : Math.round((end - start) * sampleRate),
  );
  const samples = new Float32Array(length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const src = buffer.getChannelData(channel);
    for (let i = 0; i < count; i++) samples[i] += src[offset + i] / buffer.numberOfChannels;
  }
  return samples;
}
