import { useState } from "react";
import { ArrowLeft, FilmStrip } from "@phosphor-icons/react";
import { effectCopy } from "../i18nEffectClips.js";
import { montageCopy } from "../i18nAnnaMontage.js";
import { MONTAGE_PRESETS, readCustomMontages } from "../lib/annaMontageTemplates.js";
import "./AnnaMontage.css";

function preview(event) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const video = event.currentTarget.querySelector("video");
  video?.play()?.catch(() => {});
}

function resetPreview(event) {
  const video = event.currentTarget.querySelector("video");
  if (video) {
    video.pause();
    video.currentTime = 0;
  }
}

export function AnnaMontage({ language, onChoose, onBack, projectId }) {
  const copy = montageCopy(language);
  const effects = effectCopy(language);
  const [custom] = useState(() => readCustomMontages(projectId));
  return <section className="montage-templates" aria-label={copy.title}>
    <button type="button" className="montage-back" onClick={onBack}><ArrowLeft size={16} />{copy.back}</button>
    <div className="montage-grid">
      {MONTAGE_PRESETS.map(template => <button key={template.id} type="button" className="montage-card"
        style={{ "--montage-color": template.color }} onClick={() => onChoose(template)}
        onMouseEnter={preview} onMouseLeave={resetPreview} onFocus={preview} onBlur={resetPreview}>
        <div className="montage-preview">
          <video src={"./assets/montage/" + template.id + ".mp4"} poster={"./assets/montage/" + template.id + ".svg"}
            muted loop playsInline preload="none" aria-hidden="true" />
          <span>{copy.preview}</span>
        </div>
        <strong>{copy.names[template.index]}</strong>
        <small>{template.duration.toFixed(1)}s · {template.durations.length} {copy.videos} · {template.bpm} BPM</small>
        <span className="montage-card-effects">{template.effects.map(id => effects[id]).join(" · ")}</span>
      </button>)}
      {custom.map((item, index) => <button key={index} type="button" className="montage-card montage-custom" onClick={() => onChoose(item)}>
        <FilmStrip size={24} /><strong>{copy.custom} {index + 1}</strong><small>{item.instruction.slice(0, 70)}</small>
      </button>)}
      <button type="button" className="montage-card montage-custom" onClick={() => onChoose({ ...MONTAGE_PRESETS[0], id: "custom", effects: [] })}>
        <FilmStrip size={24} /><strong>{copy.custom}</strong>
      </button>
    </div>
  </section>;
}
