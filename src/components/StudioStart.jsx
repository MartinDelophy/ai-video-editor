import { useRef, useState } from "react";
import { FallingTitle } from "./FallingTitle.jsx";
import {
  ArrowDown,
  ClosedCaptioning,
  SquaresFour,
  UploadSimple,
  UserFocus,
} from "@phosphor-icons/react";
import { RippleField } from "./RippleField.jsx";

export function StudioStart({ t, fileInputRef, workflow }) {
  const titleRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const title = t("previewEmptyTitle");
  const hint = t("startHint");
  return (
    <div className="preview-start">
      <button
        className={"preview-empty studio-drop" + (drag ? " is-receiving" : "")}
        type="button"
        aria-label={title + " " + hint}
        onClick={() => fileInputRef.current?.click()}
        onDragEnter={(event) => {
          if (event.dataTransfer.types.includes("Files")) setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={() => setDrag(false)}
      >
        <RippleField splash={drag ? titleRef : null} />
        <span className="studio-drop-copy">
          <FallingTitle text={title} titleRef={titleRef} />
          <span className="studio-drop-hint">{hint}</span>
          <span className="studio-drop-release" aria-hidden="true">
            {t("studioRelease")}
          </span>
        </span>
        <span className="studio-drop-action" aria-hidden="true">
          {drag ? <ArrowDown size={20} /> : <UploadSimple size={20} />}
          <span>
            <span>{t("studioImport")}</span>
          </span>
        </span>
      </button>
      <div className="workflow-actions">
        <button type="button" className="panel-secondary" onClick={workflow.uploadVideo}>
          <ClosedCaptioning size={18} />
          {t("spokenEdit")}
        </button>
        <button type="button" className="panel-secondary" onClick={workflow.avatar}>
          <UserFocus size={18} />
          {t("smartAvatar")}
        </button>
        <button type="button" className="panel-secondary" onClick={workflow.templates}>
          <SquaresFour size={18} />
          {workflow.templateLabel}
        </button>
      </div>
    </div>
  );
}
