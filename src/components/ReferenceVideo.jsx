import { useEffect, useRef, useState } from "react";
import { FilmReel, SpinnerGap, UploadSimple, X } from "@phosphor-icons/react";
import {
  EDIT_MODE,
  REFERENCE_MODE,
  referenceDurations,
  referenceModels,
  referenceProblem,
  validReferenceImage,
} from "../plugins/generation/referenceVideo.js";

export function GenerationModes({ copy, plugins, mode, setMode, modes }) {
  const id = plugins.selectedPluginId;
  const editing = id === "puter";
  const items = [...modes];
  if (referenceModels(id, plugins.connections[id]).length) {
    items.push([editing ? EDIT_MODE : REFERENCE_MODE, editing ? copy.ref.edit : copy.ref.mode]);
  }
  return (
    <div className="plugin-field">
      <span>{copy.mode}</span>
      <div className="plugin-mode-tabs" role="group" aria-label={copy.mode}>
        {items.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            disabled={
              plugins.job.providerId === id && ["queued", "running"].includes(plugins.job.state)
            }
            className={mode === value ? "is-active" : ""}
            onClick={() => setMode(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function LocalPreview({ file, setClip, label }) {
  const video = useRef(null);
  useEffect(() => {
    const el = video.current;
    const url = URL.createObjectURL(file);
    const update = (info) =>
      setClip((current) => (current?.source === file ? { ...current, info } : current));
    el.onloadedmetadata = () =>
      update({ duration: el.duration, width: el.videoWidth, height: el.videoHeight });
    el.onerror = () => update({});
    el.src = url;
    return () => {
      el.onloadedmetadata = null;
      el.onerror = null;
      el.removeAttribute("src");
      el.load();
      URL.revokeObjectURL(url);
    };
  }, [file, setClip]);
  return <video ref={video} controls playsInline muted preload="metadata" aria-label={label} />;
}

function limits(model) {
  const formats = model.formats.join(" / ").toUpperCase();
  const time =
    model.maxSeconds &&
    (model.minSeconds ? model.minSeconds + "–" : "≤ ") + model.maxSeconds + " s";
  return [formats, time, "≤ " + model.maxMB + " MB", model.maxPixels && "24–60 fps"]
    .filter(Boolean)
    .join(" · ");
}

export function VideoSource({ copy, plugins, model, clip, setClip, duration, disabled }) {
  const t = copy.ref;
  const [sourceTab, setSourceTab] = useState(model.urlOnly ? "url" : "file");
  const choices = [];
  if (!model.urlOnly) choices.push(["file", t.file], ["assets", t.assets]);
  if (!model.localOnly) choices.push(["url", "HTTPS"]);
  const { source, info } = clip || {};
  const error = source && referenceProblem(model, source, info, duration);
  const setFile = (file) => {
    if (file) setClip({ source: file });
  };
  const assets = plugins.referenceAssets || [];
  const selectAsset = (id) => {
    const asset = assets.find((item) => item.id === id);
    setClip(
      asset
        ? { source: new File([asset.blob], asset.name, { type: asset.blob.type }), assetId: id }
        : null,
    );
  };
  return (
    <fieldset className="plugin-reference" disabled={disabled}>
      <legend>{t.video}</legend>
      {choices.length > 1 && (
        <div className="plugin-reference-tabs">
          {choices.map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-pressed={sourceTab === key}
              onClick={() => {
                if (sourceTab !== key) {
                  setSourceTab(key);
                  setClip(null);
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {sourceTab === "url" ? (
        <label className="plugin-field">
          <span>{model.urlOnly ? t.urlOnly : t.url}</span>
          <input
            type="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://…/video.mp4"
            value={source || ""}
            onChange={(event) => setClip({ source: event.target.value.trim() })}
          />
        </label>
      ) : sourceTab === "assets" ? (
        <label className="plugin-field">
          <span>{t.assets}</span>
          <select value={clip?.assetId || ""} onChange={(event) => selectAsset(event.target.value)}>
            <option value="">{assets.length ? t.selectAsset : t.empty}</option>
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label
          className="plugin-reference-file"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!disabled) setFile(e.dataTransfer.files[0]);
          }}
        >
          <UploadSimple size={16} />
          <span>{source?.name || t.choose}</span>
          <input
            type="file"
            aria-label={t.choose}
            accept={model.formats.map((ext) => "." + ext).join(",")}
            onChange={(event) => {
              setFile(event.target.files[0]);
              event.target.value = "";
            }}
          />
        </label>
      )}
      <small>
        {limits(model)}
        {model.maxCombined && (
          <>
            <br />
            {t.combined} ≤ {model.maxCombined} s
          </>
        )}
        {model.minSide && (
          <>
            <br />
            {model.minSide}–{model.maxSide} px
          </>
        )}
      </small>
      {source instanceof Blob && !referenceProblem(model, source) && (
        <LocalPreview file={source} setClip={setClip} label={t.video} />
      )}
      {source && (
        <div className="plugin-reference-info">
          <span>
            {info?.width
              ? [info.width + " × " + info.height, info.duration.toFixed(2) + " s"].join(" · ")
              : null}
          </span>
          <button type="button" onClick={() => setClip(null)}>
            <X size={12} />
            {t.remove}
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="plugin-error">
          {t[error]}
        </div>
      )}
    </fieldset>
  );
}

function Select({ label, options, value, onChange, seconds }) {
  if (!options?.length) return null;
  return (
    <label className="plugin-field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((item) => (
          <option key={item} value={item}>
            {item}
            {seconds ? " s" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ReferenceForm({ plugins, copy, prompt, setPrompt, mode, status }) {
  const id = plugins.selectedPluginId;
  const models = referenceModels(id, plugins.connections[id]);
  const [modelId, setModelId] = useState("");
  const [clip, setClip] = useState(null);
  const [image, setImage] = useState(null);
  const [resolution, setResolution] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("5");
  const [audio, setAudio] = useState(true);
  const [cancelState, setCancelState] = useState("");
  const model = models.find((item) => item.id === modelId) || models[0];
  const t = copy.ref;
  if (!model) return <p className="plugin-error">{t.unsupported}</p>;
  const durations = referenceDurations(model);
  const promptLimit = model.promptLimit || 2000;
  const imageTypes = model.motion ? "image/png,image/jpeg" : "image/png,image/jpeg,image/webp";
  const imageLimit = (model.motion ? "JPG / PNG" : "JPG / PNG / WebP") + " · ≤ 10 MB";
  const pick = (choices, ...preferred) =>
    preferred.find((item) => choices.includes(item)) || choices[0];
  const settings = {
    model: model.id,
    resolution: pick(model.resolutions, resolution, "720p", "720P"),
    ratio: pick(model.ratios, ratio, "16:9"),
    duration: pick(durations, duration),
  };
  const busy = ["queued", "running"].includes(plugins.job.state);
  const running = busy && plugins.job.providerId === id;
  const valid =
    prompt.length <= promptLimit &&
    (!model.needsImage || validReferenceImage(image, model)) &&
    clip?.source &&
    (!(clip.source instanceof Blob) || clip.info) &&
    !referenceProblem(model, clip.source, clip.info, settings.duration);
  const generate = () => {
    setCancelState("");
    plugins.generateProvider(id, {
      ...settings,
      mode,
      prompt,
      referenceVideo: clip.source,
      referenceInfo: clip.info,
      audio,
      ...(model.needsImage ? { referenceImage: image } : {}),
    });
  };
  const cancel = async () => {
    setCancelState("asking");
    try {
      const stopped = await plugins.cancelGeneration();
      setCancelState((current) =>
        current === "asking" ? (stopped === false ? "late" : "") : current,
      );
    } catch {
      setCancelState((current) => (current === "asking" ? "failed" : current));
    }
  };
  return (
    <>
      <label className="plugin-field">
        <span>{copy.model}</span>
        <select
          value={model.id}
          disabled={busy}
          onChange={(event) => {
            setImage(null);
            setModelId(event.target.value);
          }}
        >
          {models.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
              {item.motion ? " · " + t.motion : ""}
            </option>
          ))}
        </select>
      </label>
      {model.needsImage && (
        <div className="plugin-field">
          <span>{t.imageRequired}</span>
          <label className="plugin-reference-file">
            <UploadSimple size={16} />
            <span>{image?.name || imageLimit}</span>
            <input
              type="file"
              disabled={busy}
              accept={imageTypes}
              aria-label={t.imageRequired}
              onChange={(event) => {
                setImage(event.target.files[0] || null);
                event.target.value = "";
              }}
            />
          </label>
          {image && !validReferenceImage(image, model) && (
            <div role="alert" className="plugin-error">
              {t.imageRequired} · {imageLimit}
            </div>
          )}
        </div>
      )}
      <VideoSource
        {...{ copy, plugins, model, clip, setClip }}
        duration={settings.duration}
        disabled={busy}
      />
      <label className="plugin-field">
        <span>{copy.prompt}</span>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          maxLength={promptLimit}
          aria-invalid={prompt.length > promptLimit}
          placeholder={mode === EDIT_MODE ? t.editPrompt : t.prompt}
        />
        <small className={prompt.length > promptLimit ? "plugin-error" : ""}>
          {prompt.length}/{promptLimit}
        </small>
      </label>
      {(id === "magichour" || model.character) && (
        <p className="plugin-reference-notice">{model.character ? t.character : t.mention}</p>
      )}
      {model.resolutions.length || model.ratios.length || durations.length ? (
        <div className="plugin-field-row plugin-reference-options">
          <Select
            label={copy.looplingResolution}
            options={model.resolutions}
            value={settings.resolution}
            onChange={setResolution}
          />
          <Select
            label={copy.ratio}
            options={model.ratios}
            value={settings.ratio}
            onChange={setRatio}
          />
          <Select
            label={copy.duration}
            options={durations}
            value={settings.duration}
            onChange={setDuration}
            seconds
          />
        </div>
      ) : null}
      {id === "wan" && !["wan2.7-r2v", "wan2.6-r2v"].includes(model.id) && (
        <label className="plugin-reference-audio">
          <input
            type="checkbox"
            checked={audio}
            onChange={(event) => setAudio(event.target.checked)}
          />
          {copy.wanAudio}
        </label>
      )}
      <p className="plugin-reference-notice">{t.notice}</p>
      {status}
      {running && cancelState === "late" && (
        <p className="plugin-prototype-note">{copy.studioRouterCancelTooLate}</p>
      )}
      {running && cancelState === "failed" && (
        <p className="plugin-error">{copy.studioRouterNetworkError}</p>
      )}
      <div className="plugin-generation-actions">
        <button
          type="button"
          className="plugin-button primary wide generation"
          disabled={!valid || !prompt.trim() || busy}
          onClick={generate}
        >
          {running ? <SpinnerGap className="spin" size={18} /> : <FilmReel size={18} />}
          {running ? copy.generating : copy.generate}
        </button>
        {running && cancelState !== "late" && (
          <button
            type="button"
            className="plugin-button secondary wide"
            disabled={cancelState === "asking"}
            onClick={cancel}
          >
            {id === "studiorouter" ? copy.cancelJob : t.stop}
          </button>
        )}
      </div>
    </>
  );
}
