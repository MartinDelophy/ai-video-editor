import { useMemo, useState } from "react";
import {
  BoundingBox,
  CheckCircle,
  FilmStrip,
  PencilSimple,
  Plus,
  ShieldCheck,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { framingRegionTrack } from "../lib/framingTracks.js";
import { firstMotionGap } from "../lib/motionTracks.js";
import { getVisualSourceTime } from "../lib/visualEffects.js";
import { TrackingDialog } from "./TrackingDialog.jsx";
import "./TrackingPanel.css";

const modeLabels = { mosaic: "trackingMosaic", blur: "trackingBlur", solid: "trackingSolid" };

export function TrackingPanel({ t, tool }) {
  const { segment, localTime, locked, pause, upload, apply } = tool;
  const [editing, setEditing] = useState(null);
  const supported = segment?.type === "video" && Boolean(segment.src);
  const available = supported && !locked && !segment.preparing;
  const rules = segment?.redactions || [];
  const tracks = segment?.motionTracks || [];
  const start = getVisualSourceTime(segment, 0);
  const end = getVisualSourceTime(segment, segment?.duration);
  const rows = useMemo(
    () =>
      (segment?.redactions || []).map((rule) => {
        const track = segment.motionTracks?.find((item) => item.id === rule.trackId);
        return { rule, track, lost: firstMotionGap(track, start, end) !== null };
      }),
    [segment?.redactions, segment?.motionTracks, start, end],
  );
  const framingTrack = useMemo(() => framingRegionTrack(segment), [segment]);
  const open = (rule = null, imported = null) => {
    if (!available) return;
    pause();
    const track = imported || (rule && tracks.find((item) => item.id === rule.trackId));
    const gap = rule ? firstMotionGap(track, start, end) : null;
    const time =
      gap ?? Math.min(Math.max(start, end - 0.04), getVisualSourceTime(segment, localTime));
    setEditing({ rule, track, time });
  };
  const save = (track, rule) => {
    const previous = editing.rule;
    const next = { ...rule, trackId: track.id };
    apply({
      motionTracks: [...tracks.filter((item) => item.id !== track.id), track],
      redactions: previous
        ? rules.map((item) => (item === previous ? next : item))
        : [...rules, next],
    });
    setEditing(null);
  };
  const remove = (rule) => {
    apply({
      motionTracks: tracks.filter((item) => item.id !== rule.trackId),
      redactions: rules.filter((item) => item !== rule),
    });
  };
  return (
    <section className="tracking-panel" aria-label={t("trackingTitle")}>
      <div className="smart-frame-intro">
        <span className="smart-frame-intro-icon">
          <BoundingBox size={22} weight="duotone" />
        </span>
        <div>
          <strong>{t("trackingIntro")}</strong>
          <p>{t("trackingGuide")}</p>
        </div>
      </div>
      {supported ? (
        <>
          <div className="tracking-file">
            <FilmStrip size={17} />
            <strong title={segment.name}>{segment.name || t("video")}</strong>
          </div>
          {locked || segment.preparing ? (
            <p role="status">{t(locked ? "effectClipLocked" : "timelineMediaPreparing")}</p>
          ) : null}
          <button
            type="button"
            className="panel-primary"
            disabled={!available}
            onClick={() => open()}
          >
            <Plus size={16} weight="bold" />
            {t("trackingAdd")}
          </button>
          {framingTrack && (
            <button type="button" className="panel-secondary" disabled={!available}
              onClick={() => open(null, { ...framingTrack, id: crypto.randomUUID() })}>
              <BoundingBox size={16} />{t("sfUseTrack")}
            </button>
          )}
          {rows.map(({ rule, track, lost }, index) => {
            const name = t("trackingRegion").replace("{n}", index + 1);
            return (
              <div className="tracking-item" key={rule.trackId}>
                <button
                  type="button"
                  className="tracking-edit"
                  aria-label={t("trackingEdit") + " · " + name}
                  disabled={!available}
                  onClick={() => open(rule)}
                >
                  <span>
                    <strong>
                      {name} · {t(modeLabels[rule.mode] || "trackingSolid")}
                    </strong>
                    <small className={lost ? "tracking-warning" : ""}>
                      {lost ? <WarningCircle size={14} /> : <CheckCircle size={14} />}
                      {t(
                        lost
                          ? "trackingReview"
                          : track.fixed
                            ? "trackingFixed"
                            : "trackingComplete",
                      )}
                    </small>
                  </span>
                  <PencilSimple size={16} />
                </button>
                <button
                  type="button"
                  className="tracking-icon"
                  disabled={!available}
                  aria-label={t("delete") + " · " + name}
                  title={t("delete")}
                  onClick={() => remove(rule)}
                >
                  <Trash size={17} />
                </button>
              </div>
            );
          })}
        </>
      ) : (
        <>
          <p>{t("trackingSelect")}</p>
          <button type="button" className="panel-secondary" onClick={upload}>
            {t("importVideo")}
          </button>
        </>
      )}
      <small className="tracking-privacy">
        <ShieldCheck size={16} />
        {t("trackingLocal")}
      </small>
      {editing && available ? (
        <TrackingDialog
          key={JSON.stringify([segment.src, start, end])}
          t={t}
          segment={segment}
          start={start}
          end={end}
          initial={editing}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  );
}
