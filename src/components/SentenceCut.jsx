import { useEffect, useRef, useState } from "react";
import { Headphones, Scissors, Stop } from "@phosphor-icons/react";
import { previewSentenceJoin } from "../lib/sentencePreview.js";
import { formatTime } from "../lib/timeline.js";

export function CaptionCutImpact({ t, impact }) {
  if (!impact) return null;
  const rows = [["moved", "cutMoved"], ["removed", "cutRemoved"], ["fixed", "cutFixed"]]
    .filter(([field]) => impact[field] > 0);
  if (!rows.length) return null;
  return <div className={impact.fixed || impact.removed ? "workflow-warning" : "cut-impact"} role="status">
    {rows.map(([field, key]) => <span key={key}>{t(key).replace("{count}", impact[field])}</span>)}
  </div>;
}

function errorKey(failure) {
  if (failure.code === "INVALID_RANGE") return "cutShortCaption";
  return /^(cut|pause)/.test(failure.code) ? failure.code : "cutStale";
}

export function SentenceCut({ t, tool, captionId, busy }) {
  const [review, setReview] = useState(null);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const controller = useRef(null);
  const container = useRef(null);
  const stale = review && (review.version !== tool.projectVersion || review.rippleEditing !== tool.rippleEditing);
  useEffect(() => {
    if (review || error) container.current?.scrollIntoView({ block: "nearest" });
  }, [review, error]);
  useEffect(() => {
    if (stale || tool.isPlaying || busy) controller.current?.abort();
    return () => controller.current?.abort();
  }, [stale, tool.isPlaying, busy, review]);
  function openReview() {
    setError("");
    try {
      tool.pausePlayback();
      setReview(tool.reviewSentence(captionId));
    } catch (failure) { setError(errorKey(failure)); }
  }
  async function listen() {
    if (controller.current) return controller.current.abort();
    const job = new AbortController();
    controller.current = job;
    setError("");
    setListening(true);
    try {
      tool.pausePlayback();
      await previewSentenceJoin(review, job.signal);
    } catch {
      if (!job.signal.aborted) setError("cutAudioUnavailable");
    } finally {
      controller.current = null;
      setListening(false);
    }
  }
  function apply() {
    controller.current?.abort();
    try {
      tool.applySentence(review);
      setReview(null);
      setError("");
    } catch (failure) { setError(errorKey(failure)); }
  }
  return <div className="sentence-cut" ref={container}>
    {!review || stale ? <>
      <button type="button" className="panel-secondary" onClick={openReview} disabled={busy}>
        <Scissors size={16} />{t("cutSentence")}
      </button>
      {stale && <small role="status">{t("cutStale")}</small>}
    </> : <section className="sentence-review" aria-label={t("cutSentence")}>
      <header><strong>{t("cutSentence")}</strong><output>−{(review.cut.end - review.cut.start).toFixed(2)} s</output></header>
      <div className="sentence-range">{formatTime(review.range.start)} – {formatTime(review.range.end)}</div>
      <p>{t("cutScope")}</p>
      <p>{t(review.rippleEditing ? "pauseRippleOn" : "syncVideoHint")}</p>
      <CaptionCutImpact t={t} impact={{ ...review.captionImpact, removed: 0 }} />
      <button type="button" className="panel-secondary" onClick={listen} disabled={busy || tool.isPlaying}>
        {listening ? <Stop size={16} /> : <Headphones size={16} />}{t(listening ? "cutStop" : "cutListen")}
      </button>
      <div className="sentence-actions">
        <button type="button" className="panel-secondary" onClick={() => { setReview(null); setError(""); }}>{t("cancel")}</button>
        <button type="button" className="panel-primary" disabled={busy} onClick={apply}>{t("pauseApply")}</button>
      </div>
    </section>}
    {error && <div className="workflow-warning" role="alert">{t(error)}</div>}
  </div>;
}
