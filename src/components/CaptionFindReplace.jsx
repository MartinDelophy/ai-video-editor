import { useRef } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import "./CaptionFindReplace.css";

export function CaptionFindReplace({ t, value, onChange, summary, canReplace, locked, onReplaceAll }) {
  const findRef = useRef(null);
  const searching = Boolean(value.query);
  const clear = () => {
    onChange({ query: "" });
    findRef.current?.focus({ preventScroll: true });
  };

  return (
    <section
      className={`caption-find-replace${searching ? " is-searching" : ""}`}
      aria-label={t("captionFindReplace")}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !searching) return;
        event.preventDefault();
        event.stopPropagation();
        clear();
      }}
    >
      <div className="caption-find-replace-search">
        <MagnifyingGlass size={14} aria-hidden="true" />
        <input
          ref={findRef}
          type="text"
          value={value.query}
          placeholder={t("captionFindLabel")}
          aria-label={t("captionFindLabel")}
          spellCheck={false}
          onChange={(event) => onChange({ query: event.target.value })}
        />
        {searching ? (
          <button type="button" aria-label={t("captionFindClear")} title={t("captionFindClear")} onClick={clear}>
            <X size={12} />
          </button>
        ) : null}
      </div>
      {searching ? (
        <>
          <div className="caption-find-replace-row">
            <input
              type="text"
              value={value.replacement}
              placeholder={t("captionReplaceLabel")}
              aria-label={t("captionReplaceLabel")}
              spellCheck={false}
              onChange={(event) => onChange({ replacement: event.target.value })}
            />
            <button className="caption-find-replace-apply" type="button" disabled={locked || !canReplace} onClick={onReplaceAll}>
              {t("captionReplaceAll")}
            </button>
          </div>
          <div className="caption-find-replace-footer">
            <label>
              <input type="checkbox" checked={value.matchCase} onChange={(event) => onChange({ matchCase: event.target.checked })} />
              <span>{t("captionFindMatchCase")}</span>
            </label>
            <p role="status">
              {summary.matchCount
                ? t("captionFindSummary").replace("{count}", summary.matchCount).replace("{captions}", summary.captionCount)
                : t("captionFindNoMatches")}
            </p>
          </div>
          {locked ? <p className="caption-find-replace-locked">{t("captionReplaceLocked")}</p> : null}
        </>
      ) : null}
    </section>
  );
}

// Caption text with each match wrapped in <mark>; matches are sorted and do not overlap.
export function CaptionMatchText({ text, matches }) {
  const parts = [];
  let cursor = 0;
  for (const { start, end } of matches) {
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(<mark key={start}>{text.slice(start, end)}</mark>);
    cursor = end;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}
