import { memo } from "react";

// Keep words together when wrapping and combining marks attached to their
// graphemes. Assistive tech gets one continuous label on the real button.
export const FallingTitle = memo(function FallingTitle({ text, titleRef, stagger = 193 }) {
  if (typeof Intl.Segmenter !== "function") return <strong aria-hidden="true">{text}</strong>;
  const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const words = new Intl.Segmenter(undefined, { granularity: "word" });
  return (
    <strong ref={titleRef} className="studio-title" aria-hidden="true">
      {[...words.segment(text)].map(({ segment, index }) =>
        /\s/.test(segment) ? (
          segment
        ) : (
          <span key={index}>
            {[...letters.segment(segment)].map((part) => {
              const n = (part.index + index) * 73;
              return (
                <span
                  key={part.index}
                  style={{ "--delay": (n % stagger) + "ms", "--twist": (n % 53) - 26 + "deg" }}
                >
                  {part.segment}
                </span>
              );
            })}
          </span>
        ),
      )}
    </strong>
  );
});
