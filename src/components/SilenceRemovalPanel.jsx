import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowClockwise, ClosedCaptioning, Headphones, MapPin, Play, Scissors, Stop, UploadSimple } from "@phosphor-icons/react";
import { formatTime } from "../lib/timeline.js";
import { speechJoinWindows } from "../lib/speechEditing.js";
import { previewSentenceJoin } from "../lib/sentencePreview.js";
import { getAllCaptionTargetsLabel } from "../i18nCaptionTargets.js";
import { getBrowserCaptionCopy } from "../i18nBrowserCaptions.js";
import { CaptionCutImpact } from "./SentenceCut.jsx";
import { BrowserCaptions } from "./BrowserCaptions.jsx";
import "./SilenceRemovalPanel.css";

export function SpeechWorkspace({ speech, mode, onMode, onBack, backLabel, onDone }) {
  const { language, t, tool } = speech;
  const busy = speech.busy || tool.job.running;
  const [fillMissing, setFillMissing] = useState(false);
  function change(next, followUp = false) {
    if (next === mode || busy) return;
    setFillMissing(next === "browser-captions" && followUp);
    onMode(next);
    if (followUp && next === "fillers" && tool.hasCaptions && tool.videos.length) tool.run("fillers", "");
  }
  return <section className="speech-workspace" aria-label={t("spokenEdit")}>
    <div className="speech-heading">
      {onBack && <button type="button" aria-label={backLabel} title={backLabel} disabled={busy} onClick={onBack}><ArrowLeft size={17} /></button>}
      <h1>{t("spokenEdit")}</h1>
    </div>
    <div role="group" className="speech-tabs" aria-label={t("spokenEdit")}>
      {[["browser-captions", getBrowserCaptionCopy(language).title], ["remove-pauses", t("pauseTitle")], ["fillers", t("fillers")]].map(([key, label]) =>
        <button type="button" key={key} disabled={busy && mode !== key} aria-pressed={mode === key} onClick={() => change(key)}>{label}</button>)}
    </div>
    {mode === "browser-captions"
      ? <BrowserCaptions fillMissing={fillMissing} key={JSON.stringify([speech.projectId, speech.initialClipId])} speech={speech} onMode={change} onDone={onDone} />
      : <SilenceRemovalPanel key={mode} speech={speech} mode={mode} onMode={change} onDone={onDone} />}
  </section>;
}

export function SpeechEntry({ speech, audio = false }) {
  const { t, language, targets, open, locked } = speech;
  const count = targets.visuals.length;
  const hint = locked ? t("captionTrackLocked") : count && !audio
    ? getAllCaptionTargetsLabel(language) + " (" + count + ")" : getBrowserCaptionCopy(language).hint;
  return <button type="button" className="speech-entry" onClick={() => open("browser-captions", audio ? speech.audioId : "")}>
    <ClosedCaptioning size={24} weight="duotone" />
    <span><strong>{t("recognizeSpeech")}</strong><small>{hint}</small></span>
  </button>;
}

export function SilenceRemovalPanel({ speech, mode, onMode, onDone }) {
  const { tool, t, language } = speech;
  const { videos, scope, selected, locked, settings, stale, job, error } = tool;
  const fillers = mode === "fillers";
  const draft = tool.draft?.kind === mode && !stale ? tool.draft : null;
  const reviewing = Boolean(draft);
  const cuts = draft?.candidates || [];
  const eligible = cuts.filter(cut => !cut.reason);
  const checked = eligible.filter(cut => cut.enabled);
  const seconds = checked.reduce((sum, cut) => sum + cut.end - cut.start, 0);
  const duration = selected.reduce((sum, video) => sum + video.duration, 0);
  const missing = speech.targets.missing.length;
  const needsCaptions = fillers && !tool.hasCaptions;
  const blocked = !videos.length ? t("pauseSelect") : locked || (fillers && speech.locked) ? t("pauseLocked")
    : !selected.some(item => item.supported) ? t("pauseUnsupported") : "";
  const [receipt, setReceipt] = useState("");
  const savedVersion = useRef(null);
  useEffect(() => {
    if (!receipt) savedVersion.current = null;
    else if (savedVersion.current === null) savedVersion.current = tool.projectVersion;
    else if (savedVersion.current !== tool.projectVersion) setReceipt("");
  }, [receipt, tool.projectVersion]);
  const [listening, setListening] = useState("");
  const [audioError, setAudioError] = useState(false);
  const controller = useRef(null);
  const scroll = useRef(null);
  useEffect(() => {
    if (stale || tool.isPlaying) controller.current?.abort();
    return () => controller.current?.abort();
  }, [stale, tool.isPlaying, draft, tool.projectVersion]);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [reviewing, receipt]);
  const audition = async (cut, original) => {
    const key = cut.id + original;
    controller.current?.abort();
    if (listening === key) return;
    const audio = new AbortController();
    controller.current = audio;
    setListening(key); setAudioError(false);
    tool.pausePlayback();
    try {
      await previewSentenceJoin({
        clip: videos.find(item => item.id === cut.clipId)?.clip || cut.clip,
        cut: { start: cut.localStart, end: cut.localEnd }, original,
        windows: original ? undefined : speechJoinWindows(videos, cut, checked),
      }, audio.signal);
    } catch {
      if (!audio.signal.aborted) setAudioError(true);
    } finally {
      if (controller.current === audio) { controller.current = null; setListening(""); }
    }
  };
  const apply = () => {
    controller.current?.abort();
    if (!tool.apply()) return;
    const result = t("speechResult").replace("{count}", checked.length).replace("{seconds}", seconds.toFixed(2));
    setReceipt(result); onDone?.(result);
  };
  const clear = id => { setAudioError(false); setReceipt(""); tool.reset(id); };
  const settingsUi = !fillers && <div className="speech-line speech-sliders">
    {[["minimum", "pauseMinimum", 0.5, 5, 0.1], ["keep", "pauseKeep", 0.3, Math.min(1, settings.minimum - 0.05), 0.05]].map(([key, label, min, max, step]) =>
      <label key={key}><span>{t(label)} <output>{Number(settings[key].toFixed(2))} s</output></span>
        <input type="range" min={min} max={max} step={step} value={settings[key]}
          onChange={event => tool.updateSettings({ [key]: Number(event.target.value) })} />
      </label>)}
  </div>;
  const sync = !blocked && !needsCaptions && <div className="speech-sync">
    <div className="speech-line">
      {!fillers && tool.hasCaptions && <label className="speech-check"><input type="checkbox"
        checked={!tool.captionLocked && (tool.syncCaptions || tool.rippleEditing)} disabled={tool.rippleEditing || tool.captionLocked}
        onChange={event => tool.setSyncCaptions(event.target.checked)} />{t("syncVideoCaptions")}</label>}
      <label className="speech-check"><input type="checkbox" checked={tool.rippleEditing}
        onChange={event => tool.setRippleEditing(event.target.checked)} />{t("pauseRipple")}</label>
    </div>
    <small>{t(tool.rippleEditing ? "pauseRippleOn" : (fillers || tool.hasCaptions && !tool.captionLocked && tool.syncCaptions) ? "syncVideoHint" : "pauseRippleOff")}</small>
  </div>;
  return <>
    <div className="speech-scroll" ref={scroll}>
      {fillers && !scope && !receipt && !blocked && !job.running && missing > 0 && missing < videos.length &&
        <button type="button" className="speech-fill-missing" onClick={() => onMode("browser-captions", true)}>
          <ClosedCaptioning size={16} />{t("fillMissingCaptions").replace("{count}", missing)}
        </button>}
      {!receipt && !draft && !job.running && <>
        {!!videos.length && <label>{getBrowserCaptionCopy(language).source}
          <select value={scope} onChange={event => clear(event.target.value)}>
            <option value="">{speech.referenceLabel || getAllCaptionTargetsLabel(language)} ({videos.length})</option>
            {videos.map(video => <option key={video.id} value={video.id}>{video.clip.name || t("video")} ({formatTime(video.start)} – {formatTime(video.end)})</option>)}
          </select>
        </label>}
        {!blocked && (fillers ? <p>{needsCaptions ? t("fillersNeedCues") : t("reviewFillers")}</p>
          : <>{settingsUi}<small>{t("pauseLocal")}</small></>)}
        {sync}
      </>}
      {receipt && <p role="status" className="speech-success">{receipt}<br />{t("speechApplied")}</p>}
      {!receipt && blocked && <p className="speech-alert">{blocked}</p>}
      {job.running && <div className="speech-progress" role="status"><span>{t(job.phase)} · {job.index || 1}/{job.count || selected.length}</span>
        <output>{Math.round(job.progress * 100)}%</output><progress max="1" value={job.progress} /></div>}
      {stale && !job.running && <p role="status" className="speech-alert">{t("pauseStale")}</p>}
      {draft && <>
        {speech.referenceLabel && <small className="speech-reference">{speech.referenceLabel}</small>}
        {fillers && !!cuts.length && <small>{t("reviewFillers")}</small>}
        {Boolean(draft.skipped) && <small>{t("skippedClips").replace("{count}", draft.skipped)}</small>}
        {!cuts.length && <p role="status">{t(fillers ? "noFillers" : "pauseEmpty")}</p>}
        {!fillers && <details open={!cuts.length || undefined}><summary>{t("pauseMinimum")} {Number(settings.minimum.toFixed(2))} s · {t("pauseKeep")} {Number(settings.keep.toFixed(2))} s</summary>{settingsUi}</details>}
        {cuts.length > 0 && <div className="speech-choices">
          {!!eligible.length && <label className="speech-check"><input type="checkbox" checked={checked.length === eligible.length}
            onChange={event => tool.toggle(null, event.target.checked)} />{t("chooseAll")} ({checked.length}/{eligible.length})</label>}
          {cuts.length > eligible.length && <small>{t("reviewOnly").replace("{count}", cuts.length - eligible.length)}</small>}
        </div>}
        {cuts.length > 0 && <div className="speech-candidates">{cuts.map(cut => {
          const range = formatTime(cut.start) + " – " + formatTime(cut.end);
          const preview = original => {
            const active = listening === cut.id + original;
            const label = t(active ? "cutStop" : original ? "listenOriginal" : "cutListen");
            return <button type="button" aria-label={label + " " + range} title={label} aria-pressed={active} onClick={() => audition(cut, original)}>
              {active ? <Stop size={15} /> : original ? <Play size={15} /> : <Headphones size={16} />}
            </button>;
          };
          return <div key={cut.id} className="speech-candidate">
            <label>{!cut.reason && <input type="checkbox" checked={cut.enabled} onChange={() => tool.toggle(cut.id)} />}
              <span>{cut.text && <strong>{cut.text}</strong>}{range}
                {cut.reason && <small>{t(cut.reason)}</small>}</span>
            </label>
            {fillers && cut.clip && preview(true)}
            {!cut.reason && (videos.length > 1 || cut.localStart > 0 || cut.localEnd < cut.clip.duration) && preview(false)}
            <button type="button" title={t("pausePreview")} aria-label={t("pausePreview") + " " + range}
              onClick={() => { controller.current?.abort(); tool.preview(cut); }}><MapPin size={16} /></button>
          </div>;
        })}</div>}
        {sync}
      </>}
      {audioError && <p className="speech-alert" role="alert">{t("cutAudioUnavailable")}</p>}
    </div>
    <div className="speech-footer">
      {error && <p className="speech-alert" role="alert">{t(error)}</p>}
      {!!draft && !!eligible.length && <>
        <strong aria-live="polite">{t("pauseSummary").replace("{count}", checked.length).replace("{seconds}", seconds.toFixed(2))}</strong>
        <CaptionCutImpact t={t} impact={tool.captionImpact} />
      </>}
      {receipt ? <div className="speech-buttons">
        <button type="button" className="panel-secondary" onClick={() => { speech.undo(); onDone?.(t("undo") + " · " + receipt); clear(""); }}>{t("undo")}</button>
        <button type="button" className="panel-primary" onClick={() => fillers ? speech.editCaptions() : onMode("browser-captions")}>
          {fillers ? t("editCues") : t("recognizeSpeech")}</button>
      </div> : !videos.length ? <button type="button" className="panel-primary" onClick={speech.importMedia}><UploadSimple size={16} />{t("importVideo")}</button>
        : needsCaptions ? <button type="button" className="panel-primary" onClick={() => onMode("browser-captions")}><ClosedCaptioning size={16} />{t("recognizeSpeech")}</button>
        : job.running ? <button type="button" className="panel-secondary" onClick={tool.cancel}>{t("pauseCancel")}</button>
        : draft ? <div className="speech-buttons">
          <button type="button" className="panel-secondary" onClick={() => clear(scope)}><ArrowClockwise size={15} />{t("adjustScope")}</button>
          {eligible.length > 0 && <button type="button" className="panel-primary" disabled={!checked.length || !!blocked || speech.busy} onClick={apply}>
            <Scissors size={15} />{t("pauseApply")}</button>}
        </div>
        : <button type="button" className="panel-primary" disabled={Boolean(blocked) || speech.busy} onClick={() => tool.run(mode)}>
          <Scissors size={16} />{t(fillers ? "scanFillers" : "pauseAnalyze")} · {formatTime(duration)}
        </button>}
    </div>
  </>;
}
