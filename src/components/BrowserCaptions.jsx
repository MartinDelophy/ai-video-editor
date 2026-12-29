import { useEffect, useMemo, useRef, useState } from "react";
import { ClosedCaptioning, UploadSimple } from "@phosphor-icons/react";
import { ALL_CAPTION_VISUALS, MISSING_CAPTION_VISUALS, sameCaptionTargets } from "../lib/browserCaptionTargets.js";
import { getAllCaptionTargetsLabel } from "../i18nCaptionTargets.js";
import { getAnnaTranscriptionNotice, getAnnaTranscriptionError, getCaptionJobCopy } from "../i18nAnnaTranscription.js";
import { createRecognitionCache, supportsFileSpeech } from "../lib/browserFileSpeech.js";
import { captionBatchIssue, generateCaptionBatch } from "../lib/browserCaptionGeneration.js";
import { CHATCUT_SPEECH_LANGUAGES } from "../hooks/useChatCutSpeech.js";
import { getBrowserCaptionCopy } from "../i18nBrowserCaptions.js";
import { formatTime } from "../lib/timeline.js";

function selectedTargets({ media, visuals, missing }, id) {
  if (id === MISSING_CAPTION_VISUALS) return missing;
  return id === ALL_CAPTION_VISUALS ? visuals : media.filter(item => item.id === id);
}

export function BrowserCaptions({ speech, onMode, onDone, fillMissing }) {
  const { language, targets, projectId, locked, t, initialClipId, setBusy } = speech;
  const { clips, media, visuals, missing } = targets;
  const partial = missing.length > 0 && missing.length < visuals.length;
  const copy = getBrowserCaptionCopy(language);
  const job = getCaptionJobCopy(language);
  const [sourceId, setSourceId] = useState(() =>
    fillMissing && partial ? MISSING_CAPTION_VISUALS :
      clips.find(item => item.clipId === initialClipId)?.id || (visuals.length ? ALL_CAPTION_VISUALS : ""));
  const id = sourceId || (visuals.length ? ALL_CAPTION_VISUALS : media[0]?.id || "");
  const all = id === ALL_CAPTION_VISUALS || id === MISSING_CAPTION_VISUALS;
  const chosen = useMemo(() => selectedTargets(targets, id), [targets, id]);
  const { speechLanguage, setSpeechLanguage } = speech;
  const [target, setTarget] = useState(speechLanguage === "en" ? "zh" : "en");
  const [offset, setOffset] = useState(null);
  const [bilingual, setBilingual] = useState(false);
  const [translationReady, setTranslationReady] = useState(false);
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const latest = useRef(speech);
  latest.current = speech;
  const controller = useRef(null);
  const cache = useRef(null);
  const running = Boolean(progress);
  useEffect(() => () => {
    if (controller.current) {
      controller.current.abort();
      controller.current = null;
      setBusy(false);
    }
  }, [projectId, setBusy]);
  useEffect(() => {
    if (!running && id && (!chosen.length || (id === MISSING_CAPTION_VISUALS && !partial))) { setSourceId(""); setOffset(null); }
  }, [id, chosen.length, running, partial]);
  useEffect(() => {
    let valid = true;
    setTranslationReady(false);
    setBilingual(false);
    if (window.Translator?.availability && speechLanguage !== target) {
      window.Translator.availability({ sourceLanguage: speechLanguage, targetLanguage: target })
        .then(value => { if (valid) setTranslationReady(value === "available"); }).catch(() => {});
    }
    return () => { valid = false; };
  }, [speechLanguage, target]);
  const options = useMemo(() => {
    const names = typeof Intl.DisplayNames === "function" && new Intl.DisplayNames([language], { type: "language" });
    return Object.keys(CHATCUT_SPEECH_LANGUAGES).map(code =>
      <option value={code} key={code}>{names ? names.of(code) : code}</option>);
  }, [language]);
  // A pause edit can create hundreds of choices. Progress changes should
  // not rebuild those elements or revalidate the same source list.
  const sourceOptions = useMemo(() => ({
    timeline: clips.map(item => <option key={item.id} value={item.id}>{item.name}</option>),
    library: media.slice(clips.length).map(item => <option value={item.id} key={item.id}>{item.name}</option>),
  }), [clips, media]);
  const issue = useMemo(() => captionBatchIssue(chosen), [chosen]);
  const blocked = locked ? t("captionTrackLocked") : !supportsFileSpeech() ? copy.unsupported :
    ({ empty: copy.empty, "too-long": copy.long, "missing-media": t("missingSource"), unsupported: t("pauseUnsupported") })[issue];
  const generate = async () => {
    if (blocked || controller.current || speech.busy) return;
    const abort = new AbortController();
    controller.current = abort;
    cache.current ??= createRecognitionCache();
    setBusy(true);
    setMessage(""); setDone(false);
    setProgress({ index: 1, value: 0, count: chosen.length });
    let context, translator;
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
      if (bilingual && translationReady) translator = await window.Translator.create({
        sourceLanguage: speechLanguage, targetLanguage: target, signal: abort.signal,
      });
      const result = await generateCaptionBatch(chosen, {
        context, cache: cache.current, language: CHATCUT_SPEECH_LANGUAGES[speechLanguage], translator,
        offset: all ? null : offset, signal: abort.signal,
        checkCurrent: () => !latest.current.locked && projectId === latest.current.projectId
          && sameCaptionTargets(chosen, selectedTargets(latest.current.targets, id)),
        onProgress: (value, index, count) => setProgress(prior =>
          prior?.index === index && Math.floor(prior.value * 100) === Math.floor(value * 100)
            ? prior : { value, index, count }),
      });
      abort.signal.throwIfAborted();
      const count = latest.current.commit(result.segments);
      const receipt = [
        count ? t("recognized").replace("{count}", count) : t("alreadyAdded"),
        result.skipped.length && t("skippedClips").replace("{count}", result.skipped.length),
      ].filter(Boolean).join(" · ");
      cache.current = null;
      setMessage(receipt); setDone(true); onDone?.(receipt);
    } catch (error) {
      if (controller.current === abort) {
        setMessage(abort.signal.aborted ? job[4] : ({
          "too-long": copy.long, empty: copy.noSpeech, "no-audio": t("pauseNoAudio"), stale: t("cutStale"),
          "missing-media": t("missingSource"), decode: t("pauseDecodeFailed"),
        })[error.code] || getAnnaTranscriptionError(language));
      }
    } finally {
      translator?.destroy?.();
      if (context) void context.close().catch(() => {});
      if (controller.current === abort) { controller.current = null; setProgress(null); setBusy(false); }
    }
  };
  const duration = chosen.reduce((sum, item) => sum + (item.duration || 0), 0);
  const allLabel = (speech.referenceLabel || getAllCaptionTargetsLabel(language)) + " (" + visuals.length + ")";
  return <>
    <div className="speech-scroll">
      <fieldset disabled={running} onChange={() => { setMessage(""); setDone(false); }}>
        {media.length > 0 && <label>{copy.source}
          <select value={id} onChange={event => { setSourceId(event.target.value); setOffset(null); }}>
            {visuals.length > 0 && <option value={ALL_CAPTION_VISUALS}>{allLabel}</option>}
            {partial && <option value={MISSING_CAPTION_VISUALS}>{t("fillMissingCaptions").replace("{count}", missing.length)}</option>}
            {sourceOptions.timeline}
            {media.length > clips.length && <optgroup label={t("wholeSource")}>
              {sourceOptions.library}
            </optgroup>}
          </select>
        </label>}
        {chosen.length > 0 && <div className="speech-line">
          <label>{copy.language}<select value={speechLanguage} onChange={event => {
            if (event.target.value === target) setTarget(speechLanguage);
            setSpeechLanguage(event.target.value);
          }}>{options}</select></label>
          {!all && <label>{copy.offset}<input type="number" min="0" max="86400" step="0.1" value={offset ?? chosen[0].timelineStart ?? 0}
            onChange={event => setOffset(Math.max(0, Math.min(86400, Number(event.target.value))))} /></label>}
          {all && <span className="speech-scope">{t("speechScope").replace("{count}", chosen.length).replace("{time}", formatTime(duration))}</span>}
        </div>}
        {window.Translator?.availability && chosen.length > 0 && <details className="speech-translation">
          <summary>{copy.bilingual}</summary>
          <div className="speech-line">
          <label>{copy.target}<select value={target} onChange={event => setTarget(event.target.value)}>{options}</select></label>
          {translationReady && <label className="speech-check"><input type="checkbox" checked={bilingual} onChange={event => setBilingual(event.target.checked)} />{copy.bilingual}</label>}
        </div></details>}
      </fieldset>
      {blocked && <p className="speech-alert" role="status">{blocked}</p>}

      {speech.tool.hasCaptions && !done && <small>{copy.review}</small>}
    </div>
    <div className="speech-footer">
      {!!chosen.length && !running && !done && !blocked && <small>{getAnnaTranscriptionNotice(language)}</small>}
      {progress && <div className="speech-progress" role="status"><span>{job[0]} · {progress.index}/{progress.count}</span>
        <output>{Math.floor(progress.value * 100)}%</output><progress max="1" value={progress.value} /></div>}
      {message && <p role="status" className={done ? "speech-success" : "speech-alert"}>{message}</p>}
      {done ? <div className="speech-buttons">
        <button type="button" className="panel-secondary" onClick={() => onMode("fillers", true)}>{t("scanFillers")}</button>
        <button type="button" className="panel-primary" onClick={speech.editCaptions}>{t("editCues")}</button>
      </div> : !media.length ? <button type="button" className="panel-primary" onClick={speech.importMedia}><UploadSimple size={16} />{t("importVideo")}</button>
        : <button type="button" className={running ? "panel-secondary" : "panel-primary"}
          disabled={!running && Boolean(blocked || speech.busy)} onClick={running ? () => controller.current?.abort() : generate}>
          <ClosedCaptioning size={17} />{running ? job[3] : message && cache.current?.size ? t("retryUnfinished") : copy.generate}
        </button>}
    </div>
  </>;
}
