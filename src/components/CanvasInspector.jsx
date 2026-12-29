import { CursorClick, Keyboard } from "@phosphor-icons/react";
import { RATIO_OPTIONS } from "../config/editor.js";
import { getPrimaryShortcutModifier } from "../lib/editorShortcuts.js";

export function AspectOptions({ label, value, onChange }) {
  return (
    <div className="smart-frame-ratios studio-ratios" role="group" aria-label={label}>
      {RATIO_OPTIONS.map(({ id, width, height, label: name }) => (
        <button
          type="button"
          key={id}
          className={value === id ? "is-active" : ""}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          <i
            aria-hidden="true"
            style={{
              width: (26 * width) / Math.max(width, height),
              height: (26 * height) / Math.max(width, height),
            }}
          />
          <strong>{name}</strong>
        </button>
      ))}
    </div>
  );
}

export function CanvasInspector({ t, ratioId, onChange }) {
  const modifier = getPrimaryShortcutModifier();
  return (
    <div className="canvas-inspector">
      <section>
        <h2>{t("canvasRatio")}</h2>
        <AspectOptions
          value={ratioId}
          label={t("canvasRatio")}
          onChange={(id) => {
            if (id !== ratioId) onChange(id);
          }}
        />
      </section>
      <p>
        <CursorClick size={18} />
        {t("visualSelectClip")}
      </p>
      <section className="studio-shortcuts">
        <h2>
          <Keyboard size={18} />
          {t("keyboardShortcuts")}
        </h2>
        <dl>
          {[
            ["shortcutPlayPause", ["Space"]],
            ["shortcutSplit", [modifier, "B"]],
            ["shortcutDuplicate", [modifier, "D"]],
            ["shortcutFitTimeline", ["Shift", "Z"]],
          ].map(([label, keys]) => (
            <div key={label}>
              <dt>{t(label)}</dt>
              <dd>
                {keys.map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
