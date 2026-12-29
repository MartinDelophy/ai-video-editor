import assert from "node:assert/strict";
import test from "node:test";
import { MAX_IMPORTED_CHAPTERS, parseChapters, parseSrt, serializeSrt, serializeVtt, serializeVttChapters, serializeYouTubeChapters } from "./subtitles.js";

const times = (captions) => captions.map(({ start, end }) => [start, end]);

test("parseSrt still reads SRT files", () => {
  const { captions, skipped } = parseSrt("1\r\n00:00:01,000 --> 00:00:02,500\r\nHello <i>there</i>\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nAT &amp; T\r\n");
  assert.equal(skipped, 0);
  assert.deepEqual(times(captions), [[1, 2.5], [3, 4]]);
  assert.deepEqual(captions.map((caption) => caption.text), ["Hello there", "AT &amp; T"]);
});

test("SRT comparisons survive import and export alongside formatting tags", () => {
  const source = "1\n00:00:01,000 --> 00:00:03,000\n2 < 3 and 5 > 4\nx < <b>10</b>\n";
  const { captions } = parseSrt(source);
  const expected = "2 < 3 and 5 > 4\nx < 10";
  assert.equal(captions[0].text, expected);
  assert.deepEqual(parseChapters(source), [{ time: 1, title: "2 < 3 and 5 > 4 x < 10" }]);
  assert.equal(parseSrt(serializeSrt(captions, 4)).captions[0].text, expected);
  const vtt = "WEBVTT\n\n00:01.000 --> 00:03.000\n<c.red>Count</c> <00:01.500>down\n";
  assert.equal(parseSrt(vtt).captions[0].text, "Count down");
});

test("SRT keeps compact comparisons and literal timestamps next to markup", () => {
  const source = '1\n00:00:01,000 --> 00:00:03,000\na<b && c>d\na<b.x&&c>d\n<font color="red">Time</font> <00:00:01.000>\n';
  const expected = "a<b && c>d\na<b.x&&c>d\nTime <00:00:01.000>";
  const { captions } = parseSrt(source);
  assert.equal(captions[0].text, expected);
  assert.equal(parseSrt(serializeSrt(captions, 4)).captions[0].text, expected);
  assert.deepEqual(parseChapters(source), [{ time: 1, title: "a<b && c>d a<b.x&&c>d Time <00:00:01.000>" }]);
});

test("WebVTT removes inline timestamps and voice annotations before decoding text", () => {
  const source = "WEBVTT\n\n00:00.000 --> 00:03.000\n<v.speaker Alex><b>One</b><00:00:01.000> two</v> &lt;00:01.000&gt;\n";
  assert.equal(parseSrt(source).captions[0].text, "One two <00:01.000>");
});

test("WebVTT class names can contain non-ASCII characters", () => {
  const source = "WEBVTT\n\n00:00.000 --> 00:03.000\n<c.红>Hi</c> <c.bleu-foncé>there</c>\n";
  assert.equal(parseSrt(source).captions[0].text, "Hi there");
  assert.deepEqual(parseChapters(source), [{ time: 0, title: "Hi there" }]);
});

test("parseSrt reads WebVTT cues without counting metadata blocks as skipped", () => {
  const vtt = [
    "WEBVTT - demo",
    "Kind: captions",
    "",
    "STYLE",
    "::cue { color: red }",
    "",
    "NOTE a comment",
    "",
    "intro",
    "00:01.000 --> 00:02.500 align:start position:10%",
    "<v Roger>Hello &amp; welcome</v>",
    "",
    "01:00:03.000 --> 01:00:04.000",
    "<c.yellow>Line one</c>",
    "line &lt;two&gt;",
    "",
  ].join("\n");
  const { captions, skipped } = parseSrt(vtt);
  assert.equal(skipped, 0);
  assert.deepEqual(times(captions), [[1, 2.5], [3603, 3604]]);
  assert.deepEqual(captions.map((caption) => caption.text), ["Hello & welcome", "Line one\nline <two>"]);
});

test("parseSrt decodes quotes and numeric character references in WebVTT cues", () => {
  const text = (cue) => parseSrt(`WEBVTT\n\n00:00.000 --> 00:01.000\n${cue}\n`).captions[0].text;
  assert.equal(text("Don&#39;t say &quot;hi&quot;, it&apos;s &#x1F600; &#X2019;"), "Don't say \"hi\", it's \u{1F600} \u2019");
  // An escaped ampersand is decoded once, and numbers that are no character stay as written.
  assert.equal(text("&amp;#39; &#0; &#xD800; &#1114112;"), "&#39; &#0; &#xD800; &#1114112;");
});

test("parseSrt treats whitespace-only lines as cue separators", () => {
  const { captions } = parseSrt("WEBVTT\n\n00:00.000 --> 00:01.000\nA\n  \n00:01.000 --> 00:02.000\nB\n");
  assert.deepEqual(captions.map((caption) => caption.text), ["A", "B"]);
});

test("parseSrt still skips malformed cues", () => {
  const { captions, skipped } = parseSrt("WEBVTT\n\n00:02.000 --> 00:01.000\nbackwards\n\nno timing here\n");
  assert.equal(captions.length, 0);
  assert.equal(skipped, 2);
});

const track = [
  { id: "a", text: "Hello & <welcome>", start: 1, end: 2.5 },
  { id: "b", text: "hidden", start: 3, end: 4, hidden: true },
  { id: "c", text: "Arrow --> here\n\nsecond line", start: 3600, end: 3601.25 },
  { id: "d", text: "   ", start: 5, end: 6 },
];

test("serializeVtt writes a WebVTT file with escaped cue text", () => {
  assert.equal(serializeVtt(track), [
    "WEBVTT",
    "",
    "00:00:01.000 --> 00:00:02.500",
    "Hello &amp; &lt;welcome&gt;",
    "",
    "01:00:00.000 --> 01:00:01.250",
    "Arrow --&gt; here",
    "second line",
    "",
  ].join("\n"));
});

test("serializeSrt keeps a caption with blank lines in one cue", () => {
  assert.equal(
    serializeSrt(track),
    "1\r\n00:00:01,000 --> 00:00:02,500\r\nHello & <welcome>\r\n\r\n2\r\n01:00:00,000 --> 01:00:01,250\r\nArrow --> here\r\nsecond line\r\n",
  );
});

test("exported WebVTT and SRT read back through parseSrt", () => {
  const vtt = parseSrt(serializeVtt(track));
  assert.equal(vtt.skipped, 0);
  assert.deepEqual(times(vtt.captions), [[1, 2.5], [3600, 3601.25]]);
  assert.deepEqual(vtt.captions.map((caption) => caption.text), ["Hello & <welcome>", "Arrow --> here\nsecond line"]);
  const srt = parseSrt(serializeSrt(track));
  assert.equal(srt.skipped, 0);
  assert.deepEqual(times(srt.captions), [[1, 2.5], [3600, 3601.25]]);
});

test("caption serializers clip to a range and skip empty or zero-length cues", () => {
  const captions = [
    { id: "a", text: "Before", start: 0, end: 1 },
    { id: "b", text: "Inside", start: 2, end: 5 },
    { id: "c", text: "Too short", start: 9.9998, end: 10.0001 },
  ];
  assert.equal(serializeVtt(captions, 0, { start: 3, end: 10 }), "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nInside\n");
  assert.equal(serializeVtt([]), "");
  assert.equal(serializeSrt([{ id: "x", text: "hidden", start: 0, end: 1, hidden: true }]), "");
});

test("caption serializers write cues in start-time order", () => {
  const captions = [
    { id: "late", text: "Late", start: 4, end: 5 },
    { id: "early", text: "Early", start: 1, end: 2 },
  ];
  assert.equal(serializeSrt(captions), "1\r\n00:00:01,000 --> 00:00:02,000\r\nEarly\r\n\r\n2\r\n00:00:04,000 --> 00:00:05,000\r\nLate\r\n");
  assert.equal(serializeVtt(captions), "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nEarly\n\n00:00:04.000 --> 00:00:05.000\nLate\n");
});

const markers = [
  { id: "outro", type: "chapter", time: 3725.5, title: "Wrap  up\n& <questions>" },
  { id: "beat", type: "marker", time: 12, title: "Drop" },
  { id: "intro", type: "chapter", time: 0, title: "Intro" },
  { id: "review", type: "range", time: 30, endTime: 40, title: "Review" },
  { id: "demo", type: "chapter", time: 75.25, title: "   " },
];

test("serializeYouTubeChapters lists chapter markers as description timestamps", () => {
  assert.equal(serializeYouTubeChapters(markers, 3800), "00:00 Intro\n01:15 Chapter\n1:02:05 Wrap up & <questions>\n");
  assert.equal(serializeYouTubeChapters(markers, 3800, { fallbackTitle: "章节" }).split("\n")[1], "01:15 章节");
});

test("serializeVttChapters ends each chapter where the next starts and the last at the media end", () => {
  assert.equal(serializeVttChapters(markers, 3800), [
    "WEBVTT",
    "",
    "00:00:00.000 --> 00:01:15.250",
    "Intro",
    "",
    "00:01:15.250 --> 01:02:05.500",
    "Chapter",
    "",
    "01:02:05.500 --> 01:03:20.000",
    "Wrap up &amp; &lt;questions&gt;",
    "",
  ].join("\n"));
  const { captions, skipped } = parseSrt(serializeVttChapters(markers, 3800));
  assert.equal(skipped, 0);
  assert.deepEqual(times(captions), [[0, 75.25], [75.25, 3725.5], [3725.5, 3800]]);
  assert.deepEqual(captions.map((caption) => caption.text), ["Intro", "Chapter", "Wrap up & <questions>"]);
});

test("chapter serializers skip chapters at the media end and keep the later of two at one time", () => {
  const crowded = [
    { id: "a", type: "chapter", time: 10.2, title: "Draft" },
    { id: "b", type: "chapter", time: 10.8, title: "Final" },
    { id: "c", type: "chapter", time: 20, title: "Same time, first" },
    { id: "d", type: "chapter", time: 20, title: "Same time, last" },
    { id: "e", type: "chapter", time: 30, title: "At the end" },
  ];
  assert.equal(
    serializeVttChapters(crowded, 30),
    "WEBVTT\n\n00:00:10.200 --> 00:00:10.800\nDraft\n\n00:00:10.800 --> 00:00:20.000\nFinal\n\n00:00:20.000 --> 00:00:30.000\nSame time, last\n",
  );
  assert.equal(serializeYouTubeChapters(crowded, 30), "00:10 Final\n00:20 Same time, last\n");
  assert.equal(serializeVttChapters(markers, 0), "");
  assert.equal(serializeYouTubeChapters([{ id: "x", type: "marker", time: 1, title: "Not a chapter" }], 60), "");
});

test("parseChapters reads timestamp lines from a YouTube description", () => {
  const description = [
    "\uFEFFThanks for watching!",
    "Chapters:",
    "0:00 Intro",
    "1:15 - Setup  and   install",
    "(12:30) Results",
    "• 15:00: Q&A | live",
    "Wrap up 1:02:05",
    "Bonus:1:23",
    "Recorded at 10:30 in the morning.",
    "[2:00:00]",
  ].join("\r\n");
  assert.deepEqual(parseChapters(description), [
    { time: 0, title: "Intro" },
    { time: 75, title: "Setup and install" },
    { time: 83, title: "Bonus" },
    { time: 750, title: "Results" },
    { time: 900, title: "Q&A | live" },
    { time: 3725, title: "Wrap up" },
    { time: 7200, title: "" },
  ]);
});

test("parseChapters skips impossible times and cue timing lines", () => {
  assert.deepEqual(parseChapters([
    "1:75 Too many seconds",
    "1:60:00 Too many minutes",
    "25:00:01 Past 24 hours",
    "12:345 Not a time",
    "00:00:01.000 --> broken cue",
    "0:00 Intro --> basics",
  ].join("\n")), [{ time: 0, title: "Intro --> basics" }]);
  // Cue files keep to the same 24-hour limit, without falling back to reading
  // their text as timestamp lines.
  assert.deepEqual(parseChapters([
    "WEBVTT",
    "",
    "00:00:00.000 --> 00:01:00.000",
    "Intro",
    "",
    "24:00:00.000 --> 24:00:01.000",
    "At the limit",
    "",
    "25:00:00.000 --> 25:10:00.000",
    "Past 24 hours",
  ].join("\n")), [{ time: 0, title: "Intro" }, { time: 86400, title: "At the limit" }]);
  assert.deepEqual(parseChapters("1\n25:00:00,000 --> 25:01:00,000\nWrap up 1:02:05\n"), []);
  assert.deepEqual(parseChapters("No chapters here"), []);
  assert.deepEqual(parseChapters(undefined), []);
  const many = Array.from({ length: MAX_IMPORTED_CHAPTERS + 5 }, (_, index) => `${Math.floor(index / 60)}:${String(index % 60).padStart(2, "0")} Part ${index}`);
  assert.equal(parseChapters(many.join("\n")).length, MAX_IMPORTED_CHAPTERS);
});

test("exported chapter files read back through parseChapters", () => {
  assert.deepEqual(parseChapters(serializeYouTubeChapters(markers, 3800)), [
    { time: 0, title: "Intro" },
    { time: 75, title: "Chapter" },
    { time: 3725, title: "Wrap up & <questions>" },
  ]);
  assert.deepEqual(parseChapters(serializeVttChapters(markers, 3800)), [
    { time: 0, title: "Intro" },
    { time: 75.25, title: "Chapter" },
    { time: 3725.5, title: "Wrap up & <questions>" },
  ]);
  // SRT chapter lists and multi-line cue titles work too.
  assert.deepEqual(parseChapters("2\r\n00:01:00,000 --> 00:02:00,000\r\nPart\r\ntwo\r\n\r\n1\r\n00:00:00,000 --> 00:01:00,000\r\nPart one\r\n"), [
    { time: 0, title: "Part one" },
    { time: 60, title: "Part two" },
  ]);
});
