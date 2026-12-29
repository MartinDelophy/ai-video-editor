import { createCaptionAudioReader } from "./captionAudioReader.js";
import { isAnnaEdition, transcribeAnnaAudio } from "./annaRuntime.js";
// File-track recognition is a separate capability from microphone dictation.
// Chrome desktop added start(audioTrack) in 135; never fall back to start().
export function supportsFileSpeech(scope = globalThis) {
  if (isAnnaEdition) return Boolean(scope.AudioContext || scope.webkitAudioContext);
  const ua = scope.navigator?.userAgent || "";
  const version = /(?:Chrome|Chromium)\/(\d+)/.exec(ua);
  return Boolean(scope.isSecureContext && version && Number(version[1]) >= 135 && !/Android|Mobile|iPhone|iPad/.test(ua)
    && typeof (scope.SpeechRecognition || scope.webkitSpeechRecognition) === "function"
    && typeof (scope.AudioContext || scope.webkitAudioContext)?.prototype?.createMediaStreamDestination === "function");
}
const fail = code => Object.assign(new Error(code), { code });
const check = signal => { if (signal?.aborted) throw new DOMException("Cancelled", "AbortError"); };

// Bound subtitle ranges with measured silence, never recognition-event timestamps.
export function speechRanges(buffer, gapFrames = 25) {
  const step = Math.max(1, Math.round(buffer.sampleRate * 0.02));
  const energy = [];
  for (let start = 0; start < buffer.length; start += step) {
    let sum = 0, count = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const samples = buffer.getChannelData(c);
      for (let i = start; i < Math.min(buffer.length, start + step); i++) { sum += samples[i] ** 2; count++; }
    }
    energy.push(Math.sqrt(sum / Math.max(1, count)));
  }
  const peak = energy.reduce((maximum, value) => Math.max(maximum, value), 0);
  const threshold = Math.max(0.002, peak * 0.04);
  const runs = []; let first = null, last = 0;
  for (let i = 0; i < energy.length; i++) {
    if (energy[i] >= threshold) { if (first === null) first = i; last = i; }
    if (first !== null && (i - last >= gapFrames || i === energy.length - 1)) {
      runs.push([Math.max(0, first * 0.02 - 0.12), Math.min(buffer.duration, (last + 1) * 0.02 + 0.15)]); first = null;
    }
  }
  return runs.flatMap(([start, end]) => {
    const ranges = []; while (end - start > 10) {
      // Select a low-energy boundary around 7–10 seconds. Timing remains approximate.
      let cut = start + 8, minimum = Infinity;
      for (let i = Math.floor((start + 7) / 0.02); i < Math.min(energy.length, Math.floor((start + 10) / 0.02)); i++) {
        if (energy[i] < minimum) { minimum = energy[i]; cut = i * 0.02; }
      }
      ranges.push({ start, end: cut }); start = cut;
    }
    ranges.push({ start, end }); return ranges;
  });
}

async function recognizeRange(context, buffer, range, language, signal) {
  if (isAnnaEdition) {
    check(signal);
    const first = Math.floor(range.start * buffer.sampleRate);
    const length = Math.min(buffer.length - first, Math.ceil((range.end - range.start) * buffer.sampleRate));
    const chunk = context.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      chunk.copyToChannel(buffer.getChannelData(channel).subarray(first, first + length), channel);
    }
    const { encodeAudioBufferAsWav } = await import("./media.js");
    const text = await transcribeAnnaAudio(encodeAudioBufferAsWav(chunk), language, { signal });
    check(signal);
    // Empty provider text is silence/non-speech, not permission to invent words.
    if (!text) throw fail("empty");
    return text;
  }
  return new Promise((resolve, reject) => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new Recognition(); const destination = context.createMediaStreamDestination();
    const source = context.createBufferSource(); source.buffer = buffer; source.connect(destination);
    let timer, ended = false, played = false; let results = [];
    const finish = error => {
      if (ended) return; ended = true; clearTimeout(timer); signal?.removeEventListener("abort", abort);
      recognition.onend = recognition.onerror = recognition.onresult = recognition.onstart = null;
      source.onended = null;
      try { recognition.abort(); } catch { /* already ended */ }
      try { source.stop(); } catch { /* not started */ }
      source.disconnect(); destination.stream.getTracks().forEach(track => track.stop());
      const text = results.filter(result => result.final).map(result => result.text).join(" ").trim();
      error ? reject(error) : text ? resolve(text) : reject(fail("empty"));
    };
    const abort = () => finish(new DOMException("Cancelled", "AbortError"));
    recognition.lang = language; recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = event => { results = Array.from(event.results, result => ({ final: result.isFinal, text: result[0]?.transcript || "" })); };
    recognition.onerror = event => finish(fail(event.error));
    recognition.onend = () => finish(played ? null : fail("interrupted"));
    recognition.onstart = () => source.start(context.currentTime + 0.3, range.start, range.end - range.start);
    source.onended = () => { played = true; clearTimeout(timer); timer = setTimeout(() => { try { recognition.stop(); } catch { finish(fail("interrupted")); } timer = setTimeout(() => finish(fail("timeout")), 5000); }, 2000); };
    signal?.addEventListener("abort", abort, { once: true });
    timer = setTimeout(() => finish(fail("timeout")), (range.end - range.start + 20) * 1000);
    try { check(signal); recognition.start(destination.stream.getAudioTracks()[0]); } catch (error) { finish(error); }
  });
}

// Keep only completed text responses while the same panel is open. The
// immutable Blob, source samples and language identify the request, so a
// moved/repeated trim can reuse it without reusing its old timeline position.
export function createRecognitionCache() {
  const blobs = new WeakMap();
  let count = 0;
  return {
    get size() { return count; },
    get(blob, key) { return blobs.get(blob)?.get(key); },
    set(blob, key, text) {
      if (!blobs.has(blob)) blobs.set(blob, new Map());
      const entries = blobs.get(blob);
      if (!entries.has(key)) count++;
      entries.set(key, text);
    },
  };
}

// A decoder window is only a memory boundary, not a phrase boundary. If
// speech reaches its edge, keep just the last (<=10s) phrase and detect its
// end with the next PCM window. The same samples are never submitted twice.
async function* phraseWindows(windows, context, signal) {
  let tail = null;
  for await (const window of windows) {
    check(signal);
    let { buffer, offset } = window;
    const { sampleRate: rate, numberOfChannels: channels } = buffer;
    if (tail) {
      if (rate === tail.buffer.sampleRate && channels === tail.buffer.numberOfChannels
        && Math.abs(tail.offset + tail.buffer.duration - offset) <= 1.5 / rate) {
        const joined = context.createBuffer(channels, tail.buffer.length + buffer.length, rate);
        for (let c = 0; c < channels; c++) {
          const samples = joined.getChannelData(c);
          samples.set(tail.buffer.getChannelData(c));
          samples.set(buffer.getChannelData(c), tail.buffer.length);
        }
        buffer = joined;
        offset = tail.offset;
      } else yield { ...tail, ranges: speechRanges(tail.buffer, 16) };
      tail = null;
    }
    const ranges = speechRanges(buffer, 16);
    const last = ranges.at(-1);
    if (last && last.end >= buffer.duration - 1 / rate && offset + buffer.duration < window.duration - 1 / rate) {
      const from = Math.round(last.start * rate);
      const pending = context.createBuffer(channels, buffer.length - from, rate);
      for (let c = 0; c < channels; c++) pending.copyToChannel(buffer.getChannelData(c).subarray(from), c);
      tail = { buffer: pending, offset: offset + from / rate, duration: window.duration };
      ranges.pop();
    }
    yield { buffer, offset, duration: window.duration, ranges };
  }
  if (tail) yield { ...tail, ranges: speechRanges(tail.buffer, 16) };
}

// Audio may have been split into hundreds of non-contiguous source trims.
// Only the requested slice reaches Anna. A short pause can isolate a spoken
// filler after the user has already tightened the surrounding long silences.
export async function transcribeAnnaWindows(blob, {
  reader, sourceStart = 0, sourceDuration, context, offset = 0, language, signal, onProgress, cache,
  recognize = recognizeRange, beforeRequest,
}) {
  const segments = [];
  const windows = reader.read(blob, sourceStart, sourceDuration);
  for await (const block of phraseWindows(windows, context, signal)) {
    check(signal);
    for (const range of block.ranges) {
      check(signal);
      onProgress?.((block.offset + range.start) / block.duration);
      try {
        beforeRequest?.();
        const rate = block.buffer.sampleRate;
        const from = Math.round((sourceStart + block.offset) * rate) + Math.floor(range.start * rate);
        const length = Math.ceil((range.end - range.start) * rate);
        const key = [language, rate, from, length].join("/");
        let text = cache?.get(blob, key);
        if (text === undefined) {
          text = await recognize(context, block.buffer, range, language, signal);
          check(signal);
          if (text?.trim()) cache?.set(blob, key, text);
        }
        if (text?.trim()) segments.push({
          id: "browser-caption-" + crypto.randomUUID(),
          start: offset + block.offset + range.start,
          end: offset + block.offset + range.end,
          text: text.trim(), hidden: false,
        });
      } catch (error) {
        if (!["empty", "no-speech"].includes(error.code)) throw error;
      }
      onProgress?.((block.offset + range.end) / block.duration);
    }
  }
  if (!segments.length) throw fail("empty");
  return segments;
}

export async function transcribeBrowserFile(blob, { language = "zh-CN", offset = 0, signal, onProgress, context, sourceStart = 0, sourceDuration, reader, beforeRequest, cache } = {}) {
  if (!supportsFileSpeech()) throw fail("unsupported");
  const ctx = context || new (window.AudioContext || window.webkitAudioContext)();
  try {
    check(signal);
    // File transcription in Anna never plays audio. Waiting for autoplay
    // permission in an embedded window can otherwise stall recognition.
    if (isAnnaEdition) {
      const jobReader = reader || createCaptionAudioReader(ctx, signal);
      try {
        return await transcribeAnnaWindows(blob, {
          reader: jobReader, sourceStart, sourceDuration, context: ctx, offset, language, signal, onProgress, beforeRequest, cache,
        });
      } finally { if (!reader) jobReader.dispose(); }
    }
    await ctx.resume();
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer()); check(signal);
    const start = Math.max(0, Math.min(decoded.duration, sourceStart));
    const duration = Math.min(decoded.duration - start, sourceDuration ?? decoded.duration);
    if (!(duration > 0)) throw fail("empty");
    const first = Math.floor(start * decoded.sampleRate);
    const length = Math.min(decoded.length - first, Math.round(duration * decoded.sampleRate));
    const buffer = start === 0 && length === decoded.length ? decoded : ctx.createBuffer(decoded.numberOfChannels, length, decoded.sampleRate);
    if (buffer !== decoded) for (let channel = 0; channel < decoded.numberOfChannels; channel++) buffer.copyToChannel(decoded.getChannelData(channel).subarray(first, first + length), channel);
    if (buffer.duration > 1800) throw fail("too-long");
    const ranges = speechRanges(buffer); if (!ranges.length) throw fail("empty");
    const segments = [];
    for (let i = 0; i < ranges.length; i++) {
      check(signal); onProgress?.(i / ranges.length);
      try {
        const text = await recognizeRange(ctx, buffer, ranges[i], language, signal);
        segments.push({ id: `browser-caption-${crypto.randomUUID()}`, start: offset + ranges[i].start, end: offset + ranges[i].end, text, hidden: false });
      } catch (error) {
        // Music, silence and non-speech may occupy a detected energy range.
        // Skip only empty recognition; network, permission and cancellation still fail atomically.
        if (!["empty", "no-speech"].includes(error.code)) throw error;
      }
      onProgress?.((i + 1) / ranges.length);
    }
    if (!segments.length) throw fail("empty");
    return segments;
  } finally { if (!context) await ctx.close().catch(() => {}); }
}
