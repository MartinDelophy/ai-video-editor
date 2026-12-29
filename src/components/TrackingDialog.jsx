import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BoundingBox,
  Check,
  CircleNotch,
  Crosshair,
  DropHalf,
  GridFour,
  LockSimple,
  Pause,
  Play,
  Scan,
  Square,
  UserFocus,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import {
  firstMotionGap,
  motionAtTime,
  motionSample,
  normalizeRegion,
} from "../lib/motionTracks.js";
import { DEFAULT_REDACTION, redactVisualSource } from "../lib/trackedRedaction.js";
import { TrackingBox } from "./TrackingBox.jsx";

const modes = [
  ["mosaic", GridFour, "trackingMosaic"],
  ["blur", DropHalf, "trackingBlur"],
  ["solid", Square, "trackingSolid"],
];
function clock(time) {
  const n = Math.round(Math.max(0, time) * 100);
  return (
    Math.floor(n / 6000) +
    ":" +
    String(Math.floor(n / 100) % 60).padStart(2, "0") +
    "." +
    String(n % 100).padStart(2, "0")
  );
}

function MaskStyle({ t, rule, setRule }) {
  return (
    <section className="tracking-settings">
      <strong>{t("trackingStyle")}</strong>
      <div className="tracking-modes" role="group" aria-label={t("trackingStyle")}>
        {modes.map(([mode, Icon, key]) => (
          <button
            type="button"
            key={mode}
            aria-pressed={rule.mode === mode}
            onClick={() => setRule({ ...rule, mode })}
          >
            <Icon size={20} weight={mode === "solid" ? "fill" : "duotone"} />
            {t(key)}
          </button>
        ))}
      </div>
      {["strength", "padding"].map((key) => {
        const disabled = key === "strength" && rule.mode === "solid";
        return (
          <label key={key} className={disabled ? "is-disabled" : ""}>
            <span>{t(key === "strength" ? "trackingStrength" : "trackingPadding")}</span>
            <output>{rule[key]}%</output>
            <input
              type="range"
              min={key === "strength" ? 1 : 0}
              max={key === "strength" ? 100 : 60}
              style={{ "--fill": (rule[key] / (key === "strength" ? 100 : 60)) * 100 + "%" }}
              aria-label={t(key === "strength" ? "trackingStrength" : "trackingPadding")}
              disabled={disabled}
              value={rule[key]}
              onChange={(event) => setRule({ ...rule, [key]: Number(event.target.value) })}
            />
          </label>
        );
      })}
    </section>
  );
}

export function TrackingDialog({ t, segment, start, end, initial, onSave, onClose }) {
  const dialog = useRef(null),
    media = useRef(null),
    output = useRef(null),
    job = useRef(null);
  const [track, setTrack] = useState(initial.track);
  const [rule, setRule] = useState({ ...DEFAULT_REDACTION, ...initial.rule });
  const [drawing, setDrawing] = useState(!initial.track);
  const [box, setBox] = useState(null);
  const [faces, setFaces] = useState([]);
  const [face, setFace] = useState(false);
  const [time, setTime] = useState(initial.time);
  const [ratio, setRatio] = useState(16 / 9);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const gap = useMemo(
    () => (track ? firstMotionGap(track, start, end) : null),
    [track, start, end],
  );
  const review = !drawing && Boolean(track);
  const preview = useMemo(
    () =>
      review
        ? {
            motionTracks: [
              ...(segment.motionTracks || []).filter((item) => item.id !== track.id),
              track,
            ],
            redactions: [
              ...(segment.redactions || []).filter((item) => item.trackId !== track.id),
              { ...rule, trackId: track.id },
            ],
          }
        : null,
    [segment, track, rule, review],
  );
  const cancel = () => job.current?.abort();
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => {
      cancel();
      element.close();
    };
  }, []);

  // Render only the processed source while reviewing. The native player
  // stays mounted as the decoder and clock, including across seeks.
  useLayoutEffect(() => {
    const video = media.current,
      canvas = output.current;
    if (!ready || !video || !canvas) return;
    let id,
      last = -1;
    const paint = () => {
      if (!video.seeking && video.readyState >= 2 && video.currentTime !== last) {
        last = video.currentTime;
        const width = Math.round(
          video.videoWidth * Math.min(1, 1440 / Math.max(video.videoWidth, video.videoHeight)),
        );
        const height = Math.round(width / ratio);
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        const context = canvas.getContext("2d");
        context.clearRect(0, 0, width, height);
        context.drawImage(redactVisualSource(video, preview, last, canvas), 0, 0, width, height);
        if (video.currentTime >= end - 0.001) {
          video.pause();
          setTime(end);
        } else setTime(Math.max(start, last));
      }
      if (!video.paused) id = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(id);
  }, [preview, ratio, ready, playing, start, end]);

  useEffect(() => {
    const video = media.current;
    return () => video.pause();
  }, []);

  const select = (region, detected) => {
    setBox(region);
    // Moving or resizing a detected region keeps detector verification on.
    if (!region || detected !== undefined) setFace(Boolean(detected));
    setFaces([]);
    setError("");
  };
  const seek = (next) => {
    const video = media.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.pause();
    const target = Math.max(start, Math.min(video.duration - 0.001, end - 0.001, next));
    select(null);
    setTime(target);
    if (Math.abs(video.currentTime - target) > 0.0001 || video.seeking) {
      setReady(false);
      video.currentTime = target;
    }
  };
  const toggle = () => {
    const video = media.current;
    if (!video.paused) return video.pause();
    if (video.currentTime >= end - 0.025) seek(start);
    select(null);
    void video.play().catch(() => setError("trackingFailed"));
  };
  const correct = () => {
    media.current.pause();
    select(normalizeRegion(motionAtTime(track, time)));
    setDrawing(true);
  };
  const fixed = () => {
    setTrack({
      id: track?.id || crypto.randomUUID(),
      fixed: true,
      samples: [motionSample(time, box, 1, true)],
    });
    setDrawing(false);
    select(null);
  };
  const analyze = async (detect) => {
    const video = media.current;
    if (!ready || job.current || video.seeking || video.readyState < 2) return;
    video.pause();
    const controller = new AbortController();
    const signal = controller.signal;
    const anchor = video.currentTime;
    job.current = controller;
    setError("");
    setProgress(0);
    setBusy(detect ? "trackingDetecting" : "trackingAnalyzing");
    try {
      const { trackRegion, faceRegions } = await import("../lib/regionAnalysis.js");
      if (detect) {
        const regions = await faceRegions(video, signal);
        signal.throwIfAborted();
        if (regions.length === 1) select(regions[0], true);
        else if (regions.length) {
          select(null);
          setFaces(regions);
        } else setError("trackingNoFace");
      } else {
        const result = await trackRegion({
          segment,
          video,
          track,
          region: box,
          time: anchor,
          start,
          end,
          face: face || track?.detector === "face",
          signal,
          onProgress: setProgress,
        });
        signal.throwIfAborted();
        setTrack(result);
        setDrawing(false);
        select(null);
      }
    } catch {
      if (!signal.aborted) setError(detect ? "trackingFaceFailed" : "trackingFailed");
    } finally {
      if (job.current === controller && media.current) {
        job.current = null;
        setBusy("");
        if (Math.abs(video.currentTime - anchor) > 0.001) {
          setReady(false);
          video.currentTime = anchor;
        }
      }
    }
  };
  const canDraw = drawing && ready && !busy && !playing;
  return createPortal(
    <dialog
      className="tracking-dialog"
      ref={dialog}
      aria-labelledby="tracking-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <header>
        <span className="tracking-symbol">
          <BoundingBox weight="duotone" size={23} />
        </span>
        <div>
          <h2 id="tracking-title">{t("trackingTitle")}</h2>
          <p title={segment.name}>{segment.name || t("video")}</p>
        </div>
        <button type="button" className="tracking-icon" aria-label={t("close")} onClick={onClose}>
          <X size={19} />
        </button>
      </header>
      <div className="tracking-workspace">
        <section className="tracking-viewer">
          <div className="tracking-stage">
            <div className="tracking-surface" style={{ "--media-ratio": ratio }}>
              <video
                ref={media}
                muted
                playsInline
                preload="auto"
                crossOrigin="anonymous"
                src={segment.src}
                onLoadedMetadata={({ currentTarget: video }) => {
                  setRatio(video.videoWidth / video.videoHeight);
                  video.currentTime = Math.min(video.duration - 0.001, initial.time);
                }}
                onLoadedData={(event) => {
                  if (!event.currentTarget.seeking) setReady(true);
                }}
                onSeeked={() => setReady(true)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onError={() => setError("trackingFailed")}
              />
              <canvas
                ref={output}
                aria-hidden="true"
                style={{ visibility: ready ? "visible" : "hidden" }}
              />
              <TrackingBox
                t={t}
                disabled={!canDraw}
                box={drawing ? box : null}
                faces={faces}
                onChange={select}
                onFace={(region) => select(region, true)}
              />
            </div>
            <span className="tracking-view-label">
              {t(review ? "trackingPreview" : "trackingSource")}
            </span>
          </div>
          <div className="tracking-transport">
            <button
              type="button"
              className="tracking-icon"
              aria-label={t(playing ? "pause" : "play")}
              onClick={toggle}
              disabled={Boolean(busy) || !ready}
            >
              {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
            </button>
            <span>{clock(time - start)}</span>
            <div className="tracking-scrub">
              <input
                type="range"
                min={start}
                max={end}
                step="0.001"
                value={time}
                disabled={Boolean(busy)}
                style={{ "--fill": ((time - start) / Math.max(0.001, end - start)) * 100 + "%" }}
                aria-label={t("trackingTime")}
                onChange={(event) => seek(Number(event.target.value))}
              />
              {track?.samples
                .filter((s) => s.manual && s.time >= start && s.time <= end)
                .map((s) => (
                  <i
                    key={s.time}
                    style={{ left: ((s.time - start) / (end - start)) * 100 + "%" }}
                  />
                ))}
            </div>
            <span>{clock(end - start)}</span>
          </div>
          <div className="tracking-feedback" aria-live="polite">
            {error ? (
              <span className="tracking-warning" role="alert">
                {t(error)}
              </span>
            ) : busy ? (
              <>
                <CircleNotch className="tracking-spinner" size={17} />
                {t(busy)}
                {busy === "trackingAnalyzing" ? (
                  <>
                    <progress value={progress} max={1} />
                    <output>{Math.round(progress * 100)}%</output>
                  </>
                ) : null}
                <button type="button" onClick={cancel}>
                  {t("cancel")}
                </button>
              </>
            ) : review && gap !== null ? (
              <>
                <WarningCircle size={18} />
                <span className="tracking-warning">{t("trackingLost")}</span>
                <button type="button" onClick={() => seek(gap)}>
                  {t("trackingJump")} · {clock(gap - start)}
                </button>
              </>
            ) : !ready ? (
              <CircleNotch className="tracking-spinner" size={17} />
            ) : (
              <>
                <Crosshair size={17} />
                {t(
                  review
                    ? "trackingVerify"
                    : faces.length
                      ? "trackingPick"
                      : box
                        ? "trackingAdjust"
                        : "trackingDraw",
                )}
              </>
            )}
          </div>
        </section>
        <aside className="tracking-tools">
          <section className="tracking-actions">
            <strong>{t("trackingTarget")}</strong>
            {drawing ? (
              <>
                <button
                  type="button"
                  className="panel-secondary"
                  disabled={!canDraw}
                  onClick={() => analyze(true)}
                >
                  <UserFocus size={18} weight="duotone" />
                  {t("trackingDetect")}
                </button>
                <button
                  type="button"
                  className="panel-primary"
                  disabled={!canDraw || !box}
                  onClick={() => analyze(false)}
                >
                  <Scan size={17} />
                  {t("trackingRun")}
                </button>
                <button
                  type="button"
                  className="tracking-plain"
                  disabled={!canDraw || !box}
                  onClick={fixed}
                >
                  <LockSimple size={14} />
                  {t("trackingFixed")}
                </button>
                {track && !busy ? (
                  <button
                    type="button"
                    className="tracking-plain"
                    onClick={() => {
                      select(null);
                      setDrawing(false);
                    }}
                  >
                    {t("trackingBack")}
                  </button>
                ) : null}
              </>
            ) : (
              <>
                <span className={"tracking-status" + (gap === null ? "" : " tracking-warning")}>
                  {gap === null ? <Check size={15} /> : <WarningCircle size={15} />}
                  {t(
                    track.fixed
                      ? "trackingFixed"
                      : gap === null
                        ? "trackingComplete"
                        : "trackingReview",
                  )}
                </span>
                <button
                  type="button"
                  className="panel-secondary"
                  disabled={!ready}
                  onClick={correct}
                >
                  <BoundingBox size={17} />
                  {t("trackingCorrect")}
                </button>
              </>
            )}
          </section>
          <MaskStyle t={t} rule={rule} setRule={setRule} />
        </aside>
      </div>
      <footer>
        <small>{t("trackingLocal")}</small>
        <button type="button" className="panel-secondary" onClick={onClose}>
          {t("cancel")}
        </button>
        <button
          type="button"
          className="panel-primary"
          disabled={!review || Boolean(busy)}
          onClick={() => onSave(track, rule)}
        >
          <Check size={16} weight="bold" />
          {t("apply")}
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
