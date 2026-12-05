import { normalizeCaptionHighlightRanges } from "./captionKeywords.js";

// The query is literal text: punctuation is never read as a regular
// expression, and whitespace is kept so double spaces can be cleaned up too.
function createCaptionSearchPattern(query, matchCase) {
  const needle = String(query ?? "");
  if (!needle) return null;
  return new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), matchCase ? "gu" : "giu");
}

export function findCaptionTextMatches(text, query, { matchCase = false } = {}) {
  const pattern = createCaptionSearchPattern(query, matchCase);
  if (!pattern) return [];
  return Array.from(String(text ?? "").matchAll(pattern), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
}

// Each change replaces [start, end) with `replacementLength` characters. A
// highlight that covers a whole match also covers its replacement; a highlight
// that only touches part of a match keeps its unchanged part, as typing does.
function remapHighlightsAfterReplace(ranges, changes, replacementLength, textLength) {
  let remapped = Array.isArray(ranges) ? ranges : [];
  // Right to left, so the positions of earlier changes are still valid.
  for (const { start, end } of [...changes].reverse()) {
    const delta = replacementLength - (end - start);
    remapped = remapped.flatMap((range) => {
      if (range.end <= start) return [range];
      if (range.start >= end) return [{ start: range.start + delta, end: range.end + delta }];
      if (range.start <= start && range.end >= end) return [{ start: range.start, end: range.end + delta }];
      return [
        ...(range.start < start ? [{ start: range.start, end: start }] : []),
        ...(range.end > end ? [{ start: start + replacementLength, end: range.end + delta }] : []),
      ];
    });
  }
  return normalizeCaptionHighlightRanges(remapped, textLength);
}

/**
 * Replaces every match of `query` in caption text. Captions without a change
 * keep their identity. The counts only include matches whose text actually
 * changed, so replacing "ai" with "AI" does not count captions that already
 * read "AI".
 */
export function replaceCaptionText(captions, query, replacement, options = {}) {
  const value = String(replacement ?? "");
  let matchCount = 0;
  let captionCount = 0;
  const source = Array.isArray(captions) ? captions : [];
  const next = source.map((caption) => {
    const text = String(caption?.text ?? "");
    const changes = findCaptionTextMatches(text, query, options)
      .filter(({ start, end }) => text.slice(start, end) !== value);
    if (!changes.length) return caption;
    let replaced = "";
    let cursor = 0;
    for (const { start, end } of changes) {
      replaced += text.slice(cursor, start) + value;
      cursor = end;
    }
    replaced += text.slice(cursor);
    matchCount += changes.length;
    captionCount += 1;
    return {
      ...caption,
      text: replaced,
      ...(caption.highlightRanges ? { highlightRanges: remapHighlightsAfterReplace(caption.highlightRanges, changes, value.length, replaced.length) } : {}),
    };
  });
  return { captions: captionCount ? next : source, matchCount, captionCount };
}
