import { useEffect, useRef, useState } from "react";
import { CheckCircle, ImageSquare, MicrophoneStage, UploadSimple, Waveform } from "@phosphor-icons/react";
import { decodeWaveform } from "../lib/media.js";
import { getMediaFileKind } from "../lib/mediaCompatibility.js";

async function decodePortrait(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error();
    return { width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AvatarInputs({ t, workflow, hasPortrait, audioBlob, audioDuration, running }) {
  const [loading, setLoading] = useState("");
  const [failure, setFailure] = useState("");
  const latest = useRef(null);
  const photo = useRef(null);
  const voice = useRef(null);
  useEffect(() => {
    latest.current = { workflow, running, hasPortrait, audioBlob };
    return () => { latest.current = null; };
  }, [workflow, running, hasPortrait, audioBlob]);

  async function choose(event, kind) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || loading || running) return;
    const session = workflow.getProjectSession();
    setLoading(kind);
    setFailure("");
    try {
      if (getMediaFileKind(file) !== kind) throw new Error();
      const portrait = kind === "image";
      const decoded = portrait ? await decodePortrait(file) : await decodeWaveform(file, 96);
      if (!portrait && !(decoded.duration > 0)) throw new Error();
      // The user may change project, choose a different input or lock a track
      // while the browser decodes the file. Never apply to a stale selection.
      const next = latest.current;
      if (!next) return;
      if (next.running || next.workflow.getProjectSession() !== session || next.workflow.version !== workflow.version ||
        next.workflow.targetClipId !== workflow.targetClipId ||
        (portrait ? next.hasPortrait || next.workflow.visualTrackBlocked || next.workflow.visualTrackFull : next.audioBlob || next.workflow.avatarAudioBlocked)) {
        setFailure("avatarInputChanged");
        return;
      }
      if (!next.workflow.addAvatarFile(file, decoded)) setFailure("avatarInputFailed");
    } catch {
      setFailure("avatarInputFailed");
    } finally {
      setLoading("");
    }
  }

  const disabled = running || Boolean(loading);
  return <div className="avatar-input-list">
    <input type="file" hidden ref={photo} accept="image/jpeg,image/png,image/webp" onChange={(event) => choose(event, "image")} />
    <input type="file" hidden ref={voice} accept="audio/*,.m4a,.wav,.mp3,.flac" onChange={(event) => choose(event, "audio")} />
    <div className={hasPortrait ? "is-ready" : ""}>
      {hasPortrait ? <CheckCircle size={19} weight="fill" /> : <ImageSquare size={19} />}
      <span>
        <strong>{t("avatarPortrait")}</strong>
        <em>{t(hasPortrait ? "avatarCurrentPortrait" : workflow.hasVisuals ? "avatarAppendPhoto" : "avatarNeedsPortrait")}</em>
      </span>
      {!hasPortrait && <button className="panel-secondary" type="button" disabled={disabled || workflow.visualTrackBlocked || workflow.visualTrackFull}
        onClick={() => photo.current?.click()}><UploadSimple size={15} />{t("pickPhoto")}</button>}
    </div>
    <div className={audioBlob ? "is-ready" : ""}>
      {audioBlob ? <CheckCircle size={19} weight="fill" /> : <Waveform size={19} />}
      <span>
        <strong>{t("avatarAudio")}</strong>
        <em>{audioBlob ? audioDuration.toFixed(2) + " s" : t("avatarNeedsAudio")}</em>
      </span>
      {!audioBlob && <div className="workflow-actions">
        <button className="panel-secondary" type="button" disabled={disabled || workflow.avatarAudioBlocked}
          onClick={() => voice.current?.click()}><UploadSimple size={15} />{t("pickAudio")}</button>
        <button className="panel-secondary" type="button" disabled={disabled || workflow.avatarAudioBlocked}
          onClick={workflow.voice}><MicrophoneStage size={15} />{t("aiVoice")}</button>
      </div>}
    </div>
    {loading && <p role="status" className="workflow-note">{t("timelineMediaPreparing")}</p>}
    {failure && <p role="alert" className="workflow-warning">{t(failure)}</p>}
    {!hasPortrait && workflow.visualTrackFull && <p role="status" className="workflow-warning">{t("avatarTrackFull")}</p>}
    {(!hasPortrait && workflow.visualTrackBlocked || !audioBlob && workflow.avatarAudioBlocked)
      && <p role="status" className="workflow-warning">{t("workflowTrackBlocked")}</p>}
  </div>;
}
