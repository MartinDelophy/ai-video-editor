import { useEffect, useRef } from "react";
import { getAnnaTranscriptionNotice } from "../i18nAnnaTranscription.js";
import { getBrowserCaptionCopy } from "../i18nBrowserCaptions.js";
import { formatTime } from "../lib/timeline.js";
import "./annaTranscriptionApproval.css";

export function AnnaTranscriptionApproval({ language, request }) {
  const ref = useRef(null);
  const copy = getBrowserCaptionCopy(language);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.showModal) {
      request.finish(false);
      return;
    }
    dialog.showModal();
    return () => dialog.close();
  }, [request]);
  return <dialog ref={ref} className="anna-transcription-approval" aria-labelledby="anna-asr-title"
    aria-describedby="anna-asr-notice" onCancel={event => { event.preventDefault(); request.finish(false); }}>
    <h2 id="anna-asr-title">{copy.title}</h2>
    <p className="anna-asr-source">{request.name || copy.source} · {formatTime(request.duration)}</p>
    <p id="anna-asr-notice">{getAnnaTranscriptionNotice(language)}</p>
    <footer>
      <button type="button" onClick={() => request.finish(false)}>{copy.cancel}</button>
      <button type="button" className="panel-primary" onClick={() => request.finish(true)}>{copy.generate}</button>
    </footer>
  </dialog>;
}
