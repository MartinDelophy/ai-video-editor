import {
  ArrowClockwise,
  CaretLeft,
  CaretRight,
  Check,
  Crop,
  Diamond,
  FilmStrip,
  PersonSimpleRun,
  Scan,
  SpinnerGap,
  Trash,
  VideoCamera,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { RATIO_OPTIONS } from "../config/editor.js";
import "./SmartFramePanel.css";

const modes = [
  ["reframe", Crop],
  ["camera", VideoCamera],
  ["protect", PersonSimpleRun],
];
const presets = ["speech", "dance", "interview", "sport"];
const actions = ["follow", "push", "pull", "pan", "emphasis"];
const label = (t, id) => t("sf" + id[0].toUpperCase() + id.slice(1));

function clock(value) {
  const n = Math.round(value * 100);
  return (
    Math.floor(n / 6000) +
    ":" +
    String(Math.floor(n / 100) % 60).padStart(2, "0") +
    "." +
    String(n % 100).padStart(2, "0")
  );
}

function Slider({ title, value, min, max, onChange }) {
  const disabled = max <= min;
  return (
    <label className="sf-slider">
      <span>{title}</span>
      <output>{Math.round(value)}%</output>
      <input
        type="range"
        min={min}
        max={max}
        step="0.1"
        disabled={disabled}
        aria-label={title}
        value={value}
        style={{ "--fill": (disabled ? 0 : ((value - min) / (max - min)) * 100) + "%" }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function CameraKeys({ t, editor }) {
  const {
    segment,
    time,
    keys,
    atKey,
    local,
    localTime,
    crop,
    base,
    jump,
    editKey,
    resetKeys,
    reviews,
  } = editor;
  const previous = keys.findLast((key) => key.time < time - 0.012);
  const next = keys.find((key) => key.time > time + 0.012);
  const remove = Boolean(atKey);
  const action = t(remove ? "sfDropKey" : "sfAddKey");
  const percent = (k) => (localTime(k.time) / segment.duration) * 100 + "%";
  const range = (size) => Math.min(0.5, size / 2) * 100;
  return (
    <>
      <section className="sf-key-editor" aria-label={t("sfKeys")}>
        <div className="smart-frame-section-heading">
          <strong>
            {t("sfKeys")} · {keys.length}
          </strong>
          <span>{clock(local)}</span>
          <button type="button" title={t("reset")} aria-label={t("reset")} onClick={resetKeys}>
            <ArrowClockwise />
          </button>
        </div>
        <div className="sf-key-strip">
          <button
            type="button"
            aria-label={t("sfPrevious")}
            disabled={!previous}
            onClick={() => jump(previous.time)}
          >
            <CaretLeft />
          </button>
          <div className="sf-key-lane">
            <input
              type="range"
              value={local}
              step=".001"
              min={0}
              max={segment.duration}
              aria-label={t("sfKeys")}
              onChange={(event) => editor.seekLocal(Number(event.target.value))}
            />
            {reviews.map((r) => (
              <em
                key={r.time}
                style={{
                  left: percent(r),
                  width:
                    Math.max(0, ((localTime(r.end) - localTime(r.time)) / segment.duration) * 100) +
                    "%",
                }}
              />
            ))}
            {keys.map((k) => (
              <i
                key={k.time}
                style={{ left: percent(k) }}
                className={k.manual ? "is-manual" : ""}
              />
            ))}
            <b style={{ left: (local / segment.duration) * 100 + "%" }} />
          </div>
          <button
            type="button"
            aria-label={t("sfNext")}
            disabled={!next}
            onClick={() => jump(next.time)}
          >
            <CaretRight />
          </button>
          <button
            type="button"
            title={action}
            aria-label={action}
            className={remove ? "is-active" : ""}
            disabled={remove && (keys.length === 1 || atKey.cut)}
            onClick={() => editKey(remove ? null : {})}
          >
            <Diamond weight={remove ? "fill" : "regular"} />
          </button>
        </div>
        <Slider
          title={t("visualScale")}
          min={Math.min(base.width, base.height) * 100}
          max={250}
          value={(base.width / crop.width) * 100}
          onChange={(v) => editKey({ zoom: v / 100 })}
        />
        <div className="sf-axes">
          <Slider
            title="X"
            min={range(crop.width)}
            max={100 - range(crop.width)}
            value={(crop.x + crop.width / 2) * 100}
            onChange={(v) => editKey({ centerX: v / 100 })}
          />
          <Slider
            title="Y"
            min={range(crop.height)}
            max={100 - range(crop.height)}
            value={(crop.y + crop.height / 2) * 100}
            onChange={(v) => editKey({ centerY: v / 100 })}
          />
        </div>
      </section>
      {reviews.length > 0 && (
        <div className="sf-reviews">
          {reviews.map((item) => (
            <button type="button" key={item.time} onClick={() => jump(item.time)}>
              <WarningCircle weight="duotone" />
              <span>{label(t, item.reason)}</span>
              <time>
                {clock(localTime(item.time))}
                {item.end > item.time ? " – " + clock(localTime(item.end)) : ""}
              </time>
              <CaretRight />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function FrameResult({ t, editor }) {
  const { draft, compareMode, setCompareMode, dirty, job, apply, cancel, remove, trackLocked } =
    editor;
  if (!draft) return null;
  return (
    <div className="sf-result">
      <div className="smart-frame-compare" role="group" aria-label={t("preview")}>
        {["original", "after"].map((id) => (
          <button
            type="button"
            key={id}
            className={compareMode === id ? "is-active" : ""}
            aria-pressed={compareMode === id}
            onClick={() => setCompareMode(id)}
          >
            {label(t, id)}
          </button>
        ))}
      </div>
      {draft.presentation !== "safe-contain" && compareMode === "after" && (
        <fieldset disabled={job.running || trackLocked} className="sf-stack">
          <CameraKeys t={t} editor={editor} />
        </fieldset>
      )}
      {dirty ? (
        <div className="smart-frame-actions">
          <button type="button" className="panel-secondary" onClick={cancel} disabled={job.running}>
            <X size={16} />
            {t("cancel")}
          </button>
          <button
            type="button"
            className="panel-primary"
            onClick={apply}
            disabled={job.running || trackLocked}
          >
            <Check size={16} weight="bold" />
            {t("apply")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="smart-frame-remove"
          onClick={remove}
          disabled={job.running || trackLocked}
        >
          <Trash size={15} />
          {t("sfRemove")}
        </button>
      )}
    </div>
  );
}

export function SmartFramePanel({ t, smartFrame: editor }) {
  const { segment, settings, source, job, draft, trackLocked, setSettings } = editor;
  const { mode, motion, action, strength, preset, fullFrame, padding } = settings;
  if (!segment || !["image", "video"].includes(segment.type))
    return (
      <div className="smart-frame-empty">
        <Scan size={26} weight="duotone" />
        <strong>{t("sfSelect")}</strong>
      </div>
    );
  const disabled = trackLocked || segment.preparing;
  return (
    <div className="smart-frame-panel">
      <fieldset className="sf-stack" disabled={job.running || disabled}>
        <div className="sf-modes" role="group" aria-label={t("smartFrame")}>
          {modes.map(([id, Icon]) => (
            <button
              type="button"
              key={id}
              aria-pressed={mode === id && !fullFrame}
              onClick={() =>
                setSettings({
                  mode: id,
                  preset: "",
                  fullFrame: false,
                  ...(id === "camera" && mode !== "camera" ? { action: "push" } : {}),
                })
              }
            >
              <Icon weight="duotone" size={19} />
              {label(t, id)}
            </button>
          ))}
        </div>
        {!fullFrame && (
          <>
            <p className="sf-help">{label(t, mode + "Hint")}</p>
            <div className="sf-presets" role="group" aria-label={t("sfPresets")}>
              {presets.map((id) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={preset === id}
                  onClick={() => editor.setPreset(id)}
                >
                  {label(t, id)}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="smart-frame-section-heading">
          <strong>{t("sfRatio")}</strong>
          <span className="sf-name" title={segment.name}>
            <FilmStrip />
            {segment.name}
          </span>
        </div>
        <div className="smart-frame-ratios" role="group" aria-label={t("sfRatio")}>
          {RATIO_OPTIONS.map((option) => (
            <button
              type="button"
              key={option.id}
              className={editor.targetRatioId === option.id ? "is-active" : ""}
              aria-pressed={editor.targetRatioId === option.id}
              onClick={() => editor.setTargetRatioId(option.id)}
            >
              <i
                aria-hidden="true"
                style={{
                  width: (26 * option.width) / Math.max(option.width, option.height),
                  height: (26 * option.height) / Math.max(option.width, option.height),
                }}
              />
              <strong>{option.label}</strong>
            </button>
          ))}
        </div>
        {!fullFrame && (
          <>
            <label className="sf-choice">
              <span>{t("sfSubject")}</span>
              <select value={source} onChange={(e) => editor.chooseSource(e.target.value)}>
                <option value="pose">{t("sfPose")}</option>
                <option value="object">{t("sfObject")}</option>
                {source.startsWith("track:") &&
                  !segment.motionTracks?.some((track) => "track:" + track.id === source) && (
                    <option value={source}>{t("sfSaved")}</option>
                  )}
                {segment.motionTracks?.map((track, i) => (
                  <option key={track.id} value={"track:" + track.id}>
                    {t("trackingTitle") + " · " + t("trackingRegion").replace("{n}", i + 1)}
                  </option>
                ))}
              </select>
            </label>
            {mode === "camera" && (
              <>
                <label className="sf-choice">
                  <span>{t("sfMove")}</span>
                  <select
                    value={action}
                    onChange={(event) => setSettings({ action: event.target.value, preset: "" })}
                  >
                    {actions.map((id) => (
                      <option key={id} value={id}>
                        {label(t, id)}
                      </option>
                    ))}
                  </select>
                </label>
                {action === "emphasis" && <p className="sf-help">{t("sfCueHint")}</p>}
              </>
            )}
          </>
        )}
      </fieldset>
      {disabled && (
        <p className="sf-help" role="status">
          {t(trackLocked ? "effectClipLocked" : "timelineMediaPreparing")}
        </p>
      )}
      {job.error && (
        <p className="sf-error" role="alert">
          {t(job.error)}
        </p>
      )}
      {!fullFrame && !source.startsWith("track:") && (
        <button
          type="button"
          className={
            (draft && !job.running ? "panel-secondary" : "panel-primary") + " smart-frame-analyze"
          }
          onClick={editor.analyze}
          disabled={disabled && !job.running}
        >
          {job.running ? <SpinnerGap size={17} className="is-spinning" /> : <Scan size={17} />}
          {job.running
            ? t("cancel") + " · " + job.progress + "%"
            : t(draft ? "sfAgain" : "sfAnalyze")}
        </button>
      )}
      <FrameResult t={t} editor={editor} />
      <fieldset className="sf-stack" disabled={job.running || disabled}>
        {!fullFrame && (
          <div className="sf-tuning">
            <div className="smart-frame-section-heading">
              <strong>{t("sfFollow")}</strong>
            </div>
            <div className="sf-motions" role="group" aria-label={t("sfFollow")}>
              {["locked", "smooth", "responsive"].map((id) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={motion === id}
                  onClick={() => setSettings({ motion: id, preset: "" })}
                >
                  {label(t, id)}
                </button>
              ))}
            </div>
            {mode === "camera" && (action !== "follow" || motion === "responsive") && (
              <Slider
                title={t("trackingStrength")}
                min={0}
                max={100}
                value={strength * 100}
                onChange={(n) => setSettings({ strength: n / 100 })}
              />
            )}
            <Slider
              title={t("sfPadding")}
              min={4}
              max={40}
              value={padding * 100}
              onChange={(n) => setSettings({ padding: n / 100 })}
            />
          </div>
        )}
        <label className="smart-frame-full">
          <input
            type="checkbox"
            checked={Boolean(fullFrame)}
            aria-label={t("frameKeepAll")}
            onChange={(e) => setSettings({ fullFrame: e.target.checked })}
          />
          <span>
            <strong>{t("frameKeepAll")}</strong>
            <small>{t("frameKeepHint")}</small>
          </span>
        </label>
      </fieldset>
      <p className="sf-help">{t("sfLocal")}</p>
    </div>
  );
}
