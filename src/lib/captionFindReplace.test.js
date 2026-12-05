import assert from "node:assert/strict";
import test from "node:test";
import { findCaptionTextMatches, replaceCaptionText } from "./captionFindReplace.js";

test("findCaptionTextMatches matches literal text and ignores case unless asked", () => {
  assert.deepEqual(findCaptionTextMatches("Timeline studio, TIMELINE Studio", "timeline studio"), [
    { start: 0, end: 15 },
    { start: 17, end: 32 },
  ]);
  assert.deepEqual(findCaptionTextMatches("Timeline studio, TIMELINE Studio", "Timeline", { matchCase: true }), [{ start: 0, end: 8 }]);
  assert.deepEqual(findCaptionTextMatches("Costs $5.00 (a+b)?", "$5.00 (a+b)?"), [{ start: 6, end: 18 }]);
  assert.deepEqual(findCaptionTextMatches("a.b axb", "a.b"), [{ start: 0, end: 3 }]);
  assert.deepEqual(findCaptionTextMatches("两个  空格", "  "), [{ start: 2, end: 4 }]);
  assert.deepEqual(findCaptionTextMatches("anything", ""), []);
  assert.deepEqual(findCaptionTextMatches(undefined, "a"), []);
});

test("replaceCaptionText replaces every match and keeps unchanged captions as they are", () => {
  const untouched = { id: "c2", text: "No match", start: 2, end: 3 };
  const captions = [
    { id: "c1", text: "Open timeline studo, then timeline studo again", start: 0, end: 2, hidden: true, audioSegmentId: "voice-1" },
    untouched,
  ];
  const result = replaceCaptionText(captions, "Timeline Studo", "Timeline Studio");
  assert.equal(result.matchCount, 2);
  assert.equal(result.captionCount, 1);
  assert.deepEqual(result.captions[0], {
    id: "c1", text: "Open Timeline Studio, then Timeline Studio again", start: 0, end: 2, hidden: true, audioSegmentId: "voice-1",
  });
  assert.equal(result.captions[1], untouched);
  assert.equal(captions[0].text, "Open timeline studo, then timeline studo again");
});

test("replaceCaptionText inserts the replacement literally, in one pass", () => {
  const { captions } = replaceCaptionText([{ text: "price: X" }], "X", "$& $1 $$");
  assert.equal(captions[0].text, "price: $& $1 $$");
  // A replacement that contains the query is not searched again.
  const grown = replaceCaptionText([{ text: "banana" }], "a", "aa");
  assert.equal(grown.captions[0].text, "baanaanaa");
  assert.equal(grown.matchCount, 3);
});

test("replaceCaptionText only counts matches whose text changes", () => {
  const captions = [{ text: "AI" }, { text: "ai and AI" }];
  const result = replaceCaptionText(captions, "ai", "AI");
  assert.deepEqual(result.captions.map((caption) => caption.text), ["AI", "AI and AI"]);
  assert.equal(result.captions[0], captions[0]);
  assert.equal(result.matchCount, 1);
  assert.equal(result.captionCount, 1);

  const unchanged = replaceCaptionText(captions, "AI", "AI", { matchCase: true });
  assert.equal(unchanged.captions, captions);
  assert.equal(unchanged.matchCount, 0);
  assert.equal(unchanged.captionCount, 0);
});

test("replaceCaptionText can delete text and match case", () => {
  const captions = [{ text: "um, so Um, this um" }];
  assert.equal(replaceCaptionText(captions, "um, ", "").captions[0].text, "so this um");
  assert.equal(replaceCaptionText(captions, "Um, ", "", { matchCase: true }).captions[0].text, "um, so this um");
});

test("replaceCaptionText keeps highlights attached to their text", () => {
  // "Try Timeline Studo today with studo": "Timeline Studo" and "today" are highlighted.
  const [caption] = replaceCaptionText([{
    text: "Try Timeline Studo today with studo",
    highlightRanges: [{ start: 4, end: 18 }, { start: 19, end: 24 }],
  }], "studo", "Studio").captions;
  assert.equal(caption.text, "Try Timeline Studio today with Studio");
  assert.deepEqual(caption.highlightRanges, [{ start: 4, end: 19 }, { start: 20, end: 25 }]);
  assert.deepEqual(caption.highlightRanges.map(({ start, end }) => caption.text.slice(start, end)), ["Timeline Studio", "today"]);

  // A highlight that only covers part of a match keeps its unchanged part.
  const [partial] = replaceCaptionText([{ text: "red apple pie", highlightRanges: [{ start: 0, end: 6 }, { start: 8, end: 13 }] }], "apple", "pear").captions;
  assert.equal(partial.text, "red pear pie");
  assert.deepEqual(partial.highlightRanges.map(({ start, end }) => partial.text.slice(start, end)), ["red ", " pie"]);

  // A deleted highlight disappears instead of becoming an empty range.
  const [deleted] = replaceCaptionText([{ text: "a big dog", highlightRanges: [{ start: 2, end: 5 }] }], "big ", "").captions;
  assert.equal(deleted.text, "a dog");
  assert.deepEqual(deleted.highlightRanges, []);

  const [plain] = replaceCaptionText([{ text: "no highlights here" }], "here", "there").captions;
  assert.equal("highlightRanges" in plain, false);
});
