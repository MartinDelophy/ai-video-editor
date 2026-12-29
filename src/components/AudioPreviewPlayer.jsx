import { useEffect, useRef, useState } from "react";
import { ArrowClockwise, DownloadSimple, Pause, Play, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { getAudioWaveformPeaks } from "../lib/media.js";
import { formatClock } from "../lib/timeline.js";

// Only decode short, bundled samples. Never decode an entire user recording
// just to draw a preview, and keep playback independent of waveform support.
const samplePaths = new Map();
async function sampleWaveform(src, signal) {
  if (samplePaths.has(src)) return samplePaths.get(src);
  const res = await fetch(src, { signal, cache: "force-cache", mode: "same-origin" });
  if (!res.ok) return "";
  const bytes = await res.arrayBuffer();
  signal.throwIfAborted();
  if (bytes.byteLength > 512 * 1024) return "";
  const context = new OfflineAudioContext(1, 1, 16000);
  const decoded = await context.decodeAudioData(bytes);
  signal.throwIfAborted();
  const peaks = await getAudioWaveformPeaks(decoded.getChannelData(0), decoded.duration);
  const path = Array.from({ length: 64 }, (_, i) => {
    const bins = peaks.slice(Math.floor(i * peaks.length / 64), Math.floor((i + 1) * peaks.length / 64));
    const height = Math.max(1, Math.max(...bins) * 14);
    return `M${i * 4 + 2} ${(16 - height).toFixed(1)}v${(height * 2).toFixed(1)}`;
  }).join("");
  samplePaths.set(src, path);
  return path;
}

export function AudioPreviewPlayer({ t, src, label, playerRef, voiceId }) {
  const localRef = useRef(null);
  const ref = playerRef || localRef;
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [wave, setWave] = useState(null);
  const path = wave?.src === src ? wave.path : "";
  const progress = duration > 0 ? Math.min(position / duration, 1) : 0;

  useEffect(() => {
    if (!src || typeof OfflineAudioContext === "undefined") return;
    const url = new URL(src, document.baseURI);
    if (url.origin !== location.origin || !url.pathname.includes("assets/voice-samples/")) return;
    const controller = new AbortController();
    sampleWaveform(src, controller.signal).then((value) => {
      if (!controller.signal.aborted) setWave({ src, path: value });
    }).catch(() => { /* The standard seek bar works without peaks. */ });
    return () => controller.abort();
  }, [src]);

  useEffect(() => {
    if (!playing) return;
    let frame;
    const update = () => {
      if (!ref.current || ref.current.paused) return;
      setPosition(ref.current.currentTime);
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [playing, ref]);

  async function toggle() {
    const el = ref.current;
    if (!el.paused) return el.pause();
    setFailed(false);
    if (el.error) el.load();
    try {
      await el.play();
    } catch (error) {
      if (error.name !== "AbortError" && ref.current === el) setFailed(true);
    }
  }

  const silent = muted || !volume;
  const playLabel = `${t(playing ? "pause" : "play")} · ${label}`;
  const muteLabel = t(silent ? "unmuteClip" : "muteClip");
  const syncDuration = (event) => {
    const next = event.currentTarget.duration;
    setDuration(Number.isFinite(next) ? next : 0);
  };
  return (
    <section className="audio-preview-player" aria-label={label}>
      <audio
        hidden ref={ref} src={src} preload="metadata"
        data-testid={voiceId ? "voice-sample-player" : undefined}
        data-voice-id={voiceId}
        onLoadStart={() => { setDuration(0); setPosition(0); setPlaying(false); setFailed(false); }}
        onLoadedMetadata={syncDuration} onDurationChange={syncDuration}
        onPlaying={() => { setPlaying(true); setFailed(false); }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onVolumeChange={({ currentTarget: el }) => { setMuted(el.muted); setVolume(el.volume); }}
        onRateChange={({ currentTarget: el }) => setRate(el.playbackRate)}
        onError={() => { setPlaying(false); setFailed(true); }}
      />
      <div className="audio-preview-wave">
        <button type="button" className="audio-preview-toggle" title={playLabel} aria-label={playLabel} onClick={toggle}>
          {failed ? <ArrowClockwise size={18} /> : playing ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" />}
        </button>
        <div className="audio-preview-position" style={{ "--played": `${progress * 100}%` }}>
          {path ? <svg viewBox="0 0 256 32" preserveAspectRatio="none" aria-hidden="true">
            <path d={path} /><path d={path} className="played" />
          </svg> : <i aria-hidden="true" />}
          <input type="range" min="0" max={duration || 1} step="0.01" disabled={!duration}
            aria-label={t("samplePosition")} aria-valuetext={formatClock(position)}
            value={Math.min(position, duration)}
            onChange={(event) => {
              const time = event.target.valueAsNumber;
              ref.current.currentTime = time;
              setPosition(time);
            }} />
        </div>
        <button type="button" className="audio-preview-mute" aria-label={muteLabel} title={muteLabel}
          onClick={() => {
            const el = ref.current;
            if (!el.volume) el.volume = 1;
            el.muted = !silent;
          }}>
          {silent ? <SpeakerSlash size={17} /> : <SpeakerHigh size={17} />}
        </button>
      </div>
      <div className="audio-preview-controls">
        <time><b>{formatClock(position)}</b> / {formatClock(duration)}</time>
        <select aria-label={t("listenSpeed")} title={t("listenSpeed")} value={rate} onChange={(event) => {
          ref.current.defaultPlaybackRate = Number(event.target.value);
          ref.current.playbackRate = Number(event.target.value);
        }}>
          {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((value) => <option key={value} value={value}>{value}×</option>)}
        </select>
        <a href={src} download aria-label={t("download")} title={t("download")}><DownloadSimple size={15} /></a>
        <input aria-label={t("volume")} type="range" min="0" max="1" step="0.01" value={muted ? 0 : volume}
          aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)}%`}
          onChange={(event) => {
            ref.current.volume = event.target.valueAsNumber;
            ref.current.muted = false;
          }} />
      </div>
      {failed && <p className="workflow-warning" role="alert">{t("sampleUnavailable")}</p>}
    </section>
  );
}
