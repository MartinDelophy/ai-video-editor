import { useRef, useState } from "react";
import { ArrowCounterClockwise, Trash } from "@phosphor-icons/react";
import { FallingTitle } from "./FallingTitle.jsx";
import { RippleField } from "./RippleField.jsx";

export function VoiceScriptInput({ value, onChange, t }) {
  const field = useRef(null);
  const titleRef = useRef(null);
  const [cleared, setCleared] = useState(null);
  const canRestore = !value && cleared !== null;

  function handleClear(event) {
    // Scope one-step undo to this edit. Switching caption, moving away or
    // typing replacement text retires it without affecting project history.
    if (canRestore) {
      onChange(cleared.value);
      setCleared(null);
      field.current.focus({ preventScroll: true });
      return;
    }
    event.currentTarget.focus({ preventScroll: true });
    const animate =
      !field.current.scrollTop && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setCleared({ value, animate });
    onChange("");
  }

  return (
    <div
      className="script-box studio-script"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setCleared(null);
      }}
    >
      <div className="studio-script-field">
        {!value && <RippleField splash={canRestore && cleared.animate ? titleRef : null} />}
        <textarea
          id="script-input"
          ref={field}
          value={value}
          maxLength={5000}
          onChange={(event) => {
            setCleared(null);
            onChange(event.target.value);
          }}
        />
        {canRestore && cleared.animate && (
          <div
            className="studio-script-ghost"
            aria-hidden="true"
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) {
                setCleared((text) => text && { ...text, animate: false });
              }
            }}
          >
            <FallingTitle text={cleared.value.slice(0, 160)} titleRef={titleRef} stagger={680} />
          </div>
        )}
      </div>
      <div className="script-meta">
        <button
          type="button"
          disabled={!value && !canRestore}
          className={canRestore ? "is-restore" : ""}
          onClick={handleClear}
        >
          {canRestore ? <ArrowCounterClockwise size={15} /> : <Trash size={15} />}
          {t(canRestore ? "undo" : "clear")}
        </button>
        <span>{value.length} / 5000</span>
      </div>
    </div>
  );
}
