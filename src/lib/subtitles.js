import { getCaptionDisplayText } from "./captionDisplayText.js";
import { getCaptionTimeline, makeId } from "./timeline.js";
import { MAX_TIMELINE_MARKER_SECONDS } from "./timelineMarkers.js";

export const MAX_SRT_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_SRT_CAPTIONS = 5000;
export const MAX_CHAPTER_FILE_BYTES = 1024 * 1024;
export const MAX_IMPORTED_CHAPTERS = 1000;

function parseTimestamp(value) {
  // SRT always carries hours; WebVTT allows "MM:SS.mmm" when the hour is zero.
  const match = String(value).trim().match(/^(?:(\d{1,3}):)?(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!match) return null;
  const [, hours = "0", minutes, seconds, fraction] = match;
  if (Number(minutes) > 59 || Number(seconds) > 59) return null;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(fraction.padEnd(3, "0")) / 1000;
}

const VTT_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: "\u00a0", lrm: "\u200e", rlm: "\u200f" };

function decodeVttEntities(text) {
  return text.replace(/&(?:(amp|lt|gt|quot|apos|nbsp|lrm|rlm)|#(\d+)|#[xX]([\da-fA-F]+));/g, (raw, name, decimal, hex) => {
    if (name) return VTT_ENTITIES[name];
    const code = decimal ? parseInt(decimal, 10) : parseInt(hex, 16);
    if (code > 0x10ffff) return raw;
    const char = String.fromCodePoint(code);
    // Control characters and lone surrogates are not caption text.
    return /[\p{Cc}\p{Cs}]/u.test(char) ? raw : char;
  });
}

// A space after a tag name must introduce an attribute, not an expression like a<b && c>d.
const CAPTION_TAG = /<\/?[a-z][\w.:-]*(?:[ \t]+[a-z_:][\w.:-]*[ \t]*=[^<>\r\n]*)?[ \t]*\/?>/gi;
// Only WebVTT cues have free-form class names and voice or language annotations.
const VTT_CUE_TAG = /<(?:[a-z]+\.[^\s<>]+|(?:v|lang)(?:\.[^\s<>]+)?[ \t]+[^<>\r\n]+)>/gi;
const VTT_TIMESTAMP = /<(?:\d{2,}:)?\d{2}:\d{2}\.\d{3}>/g;

function cleanSrtText(lines, isVtt) {
  const text = lines.join("\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(CAPTION_TAG, "")
    .replace(/\{\\[^}]+}/g, "");
  if (!isVtt) return text.trim();
  return decodeVttEntities(text.replace(VTT_CUE_TAG, "").replace(VTT_TIMESTAMP, "")).trim();
}

// WebVTT blocks that carry no cues; they are metadata rather than malformed captions.
const VTT_NON_CUE_BLOCK = /^(?:WEBVTT|NOTE|STYLE|REGION)(?:[ \t\n]|$)/;

export function parseSrt(source, { maxCaptions = MAX_SRT_CAPTIONS } = {}) {
  const normalized = String(source ?? "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
    .replace(/^[ \t]+$/gm, "");
  const isVtt = /^WEBVTT(?:[ \t\n]|$)/.test(normalized);
  const blocks = normalized.split(/\n{2,}/);
  const captions = [];
  let skipped = 0;

  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trimEnd());
    while (lines.length && !lines[0].trim()) lines.shift();
    if (!lines.length) continue;
    if (isVtt && VTT_NON_CUE_BLOCK.test(lines[0])) continue;
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex < 0) { skipped += 1; continue; }
    const timing = lines[timingIndex].split(/\s*-->\s*/);
    const start = parseTimestamp(timing[0]);
    const end = parseTimestamp(timing[1]?.split(/\s+/)[0]);
    const text = cleanSrtText(lines.slice(timingIndex + 1), isVtt);
    if (start === null || end === null || end <= start || !text) { skipped += 1; continue; }
    if (captions.length >= maxCaptions) { skipped += 1; continue; }
    captions.push({ id: makeId("caption"), text, start, end, hidden: false });
  }

  captions.sort((a, b) => a.start - b.start || a.end - b.end);
  return { captions, skipped };
}

export function appendImportedCaptions(existing, imported) {
  return [...existing, ...imported].sort((a, b) => {
    const aStart = Number.isFinite(a.start) ? a.start : Number.POSITIVE_INFINITY;
    const bStart = Number.isFinite(b.start) ? b.start : Number.POSITIVE_INFINITY;
    return aStart - bStart;
  });
}

function formatTimestamp(seconds, separator) {
  const milliseconds = Math.max(0, Math.round((Number(seconds) || 0) * 1000));
  const hours = Math.floor(milliseconds / 3_600_000);
  const minutes = Math.floor((milliseconds % 3_600_000) / 60_000);
  const secs = Math.floor((milliseconds % 60_000) / 1000);
  const millis = milliseconds % 1000;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}${separator}${String(millis).padStart(3, "0")}`;
}

// Visible captions as cues relative to options.start, in start-time order as
// WebVTT requires. A blank line would end the cue early in both formats, so the
// text keeps its non-empty lines only.
function collectCaptionCues(captions, targetDuration, options) {
  const source = Array.isArray(captions) ? captions : [];
  const timeline = getCaptionTimeline(source, targetDuration);
  const rangeStart = Math.max(0, Number(options.start) || 0);
  const requestedEnd = Number(options.end);
  const rangeEnd = Number.isFinite(requestedEnd) ? Math.max(rangeStart, requestedEnd) : Number.POSITIVE_INFINITY;
  const cues = [];
  source.forEach((caption, index) => {
    const lines = getCaptionDisplayText(caption?.text).split(/\r\n?|\n/)
      .map((line) => line.trim()).filter(Boolean);
    const range = timeline[index];
    if (caption?.hidden || !lines.length || !range) return;
    const start = Math.max(range.start, rangeStart) - rangeStart;
    const end = Math.min(range.end, rangeEnd) - rangeStart;
    // Both formats store milliseconds; a cue that rounds to zero length cannot be read back.
    if (Math.round(end * 1000) <= Math.round(start * 1000)) return;
    cues.push({ start, end, lines });
  });
  return cues.sort((a, b) => a.start - b.start || a.end - b.end);
}

export function serializeSrt(captions, targetDuration = 0, options = {}) {
  const blocks = collectCaptionCues(captions, targetDuration, options).map(({ start, end, lines }, index) => (
    `${index + 1}\r\n${formatTimestamp(start, ",")} --> ${formatTimestamp(end, ",")}\r\n${lines.join("\r\n")}`
  ));
  return blocks.length ? `${blocks.join("\r\n\r\n")}\r\n` : "";
}

function escapeVttText(line) {
  return line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function serializeVtt(captions, targetDuration = 0, options = {}) {
  const blocks = collectCaptionCues(captions, targetDuration, options).map(({ start, end, lines }) => (
    `${formatTimestamp(start, ".")} --> ${formatTimestamp(end, ".")}\n${lines.map(escapeVttText).join("\n")}`
  ));
  return blocks.length ? `WEBVTT\n\n${blocks.join("\n\n")}\n` : "";
}

// Chapter markers split the media into back-to-back sections: each one runs
// until the next chapter starts, and the last one until the media ends. A
// chapter at or after the end has nothing to play, so it is left out. When two
// chapters share a start time, the later one in marker order wins.
function collectChapterSections(markers, mediaDuration, fallbackTitle) {
  const mediaEnd = Math.round(Math.max(0, Number(mediaDuration) || 0) * 1000);
  const chapters = (Array.isArray(markers) ? markers : [])
    .filter((marker) => marker?.type === "chapter" && Number.isFinite(marker.time))
    .map((marker) => ({
      start: Math.round(Math.max(0, marker.time) * 1000),
      title: String(marker.title ?? "").replace(/\s+/g, " ").trim() || fallbackTitle,
    }))
    .filter((chapter) => chapter.start < mediaEnd)
    .sort((a, b) => a.start - b.start);
  return chapters
    .map((chapter, index) => ({ ...chapter, end: chapters[index + 1]?.start ?? mediaEnd }))
    .filter((chapter) => chapter.end > chapter.start)
    .map(({ start, end, title }) => ({ start: start / 1000, end: end / 1000, title }));
}

export function serializeVttChapters(markers, mediaDuration, { fallbackTitle = "Chapter" } = {}) {
  const blocks = collectChapterSections(markers, mediaDuration, fallbackTitle).map(({ start, end, title }) => (
    `${formatTimestamp(start, ".")} --> ${formatTimestamp(end, ".")}\n${escapeVttText(title)}`
  ));
  return blocks.length ? `WEBVTT\n\n${blocks.join("\n\n")}\n` : "";
}

// YouTube reads "MM:SS Title" lines from a video description, with "H:MM:SS"
// past the first hour. Its timestamps only have whole seconds, so of two
// chapters in the same second only the later one is kept, as above.
function formatYouTubeTimestamp(seconds) {
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const clock = `${String(Math.floor(total / 60) % 60).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  return hours ? `${hours}:${clock}` : clock;
}

export function serializeYouTubeChapters(markers, mediaDuration, { fallbackTitle = "Chapter" } = {}) {
  const lines = collectChapterSections(markers, mediaDuration, fallbackTitle)
    .map(({ start, title }) => ({ timestamp: formatYouTubeTimestamp(start), title }))
    .filter((chapter, index, chapters) => chapter.timestamp !== chapters[index + 1]?.timestamp)
    .map(({ timestamp, title }) => `${timestamp} ${title}`);
  return lines.length ? `${lines.join("\n")}\n` : "";
}

// "1:02:03", "02:03" or "2:03", optionally in brackets. Below an hour the
// minutes may be one or two digits, as in YouTube descriptions.
const CHAPTER_TIMESTAMP = String.raw`[\[(]?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[\])]?`;
// The lookarounds only reject a longer timestamp, so "0:00: Intro" and
// "Intro:1:23" still read as chapters.
const CHAPTER_LINE_START = new RegExp(String.raw`^[-–—•·*]?\s*${CHAPTER_TIMESTAMP}(?!:?\d)(.*)$`);
const CHAPTER_LINE_END = new RegExp(String.raw`^(.*?)(?<!\d:?)${CHAPTER_TIMESTAMP}$`);
const CHAPTER_TITLE_EDGES = /^[\s\-–—:|•·*]+|[\s\-–—:|•·*]+$/g;

function chapterSeconds(hours, minutes, seconds) {
  if (Number(seconds) > 59 || (hours !== undefined && Number(minutes) > 59)) return null;
  const time = Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds);
  return time <= MAX_TIMELINE_MARKER_SECONDS ? time : null;
}

/**
 * Reads chapter start times from a WebVTT (or SRT) chapter file, or from
 * "0:00 Title" lines such as a YouTube description. A timestamp must start or
 * end its line, so times mentioned inside a sentence are not chapters, and
 * lines without a timestamp are ignored. In both forms, chapters that start
 * past the 24-hour marker limit are skipped. Chapters are sorted by time.
 */
export function parseChapters(source) {
  const text = String(source ?? "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const cues = text.includes("-->") ? parseSrt(text, { maxCaptions: MAX_IMPORTED_CHAPTERS }).captions : [];
  if (cues.length) {
    return cues
      .filter((cue) => cue.start <= MAX_TIMELINE_MARKER_SECONDS)
      .map((cue) => ({ time: cue.start, title: cue.text.replace(/\s+/g, " ").trim() }));
  }
  const chapters = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    // A malformed cue timing line is not a chapter, but an arrow in a title is fine.
    if (/^\S+\s*-->/.test(line)) continue;
    const start = line.match(CHAPTER_LINE_START);
    const end = start ? null : line.match(CHAPTER_LINE_END);
    const [, hours, minutes, seconds, rest] = start ?? (end ? [end[0], end[2], end[3], end[4], end[1]] : []);
    const time = start || end ? chapterSeconds(hours, minutes, seconds) : null;
    if (time === null) continue;
    chapters.push({ time, title: rest.replace(CHAPTER_TITLE_EDGES, "").replace(/\s+/g, " ") });
    if (chapters.length >= MAX_IMPORTED_CHAPTERS) break;
  }
  return chapters.sort((a, b) => a.time - b.time);
}
