import { useRef } from "react";
import { normalizeRegion } from "../lib/motionTracks.js";

const clamp = (x, max = 1) => Math.min(max, Math.max(0, x));
function styleOf(box) {
  return {
    left: box.x * 100 + "%",
    top: box.y * 100 + "%",
    width: box.width * 100 + "%",
    height: box.height * 100 + "%",
  };
}

export function TrackingBox({ t, disabled, box, faces, onChange, onFace }) {
  const drag = useRef(null);
  const position = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / rect.width),
      y: clamp((event.clientY - rect.top) / rect.height),
    };
  };
  const begin = (event) => {
    if (disabled || event.button !== 0 || !event.isPrimary || event.target.closest("button"))
      return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    const corner = event.target.dataset.corner;
    const start = position(event);
    const moving = Boolean(event.target.dataset.move);
    if (corner && box) {
      start.x = corner.endsWith("w") ? box.x + box.width : box.x;
      start.y = corner.startsWith("n") ? box.y + box.height : box.y;
    }
    drag.current = { ...start, box, moving, resizing: Boolean(corner), id: event.pointerId };
  };
  const move = (event) => {
    const p = drag.current;
    if (!p || p.id !== event.pointerId || disabled) return;
    const { x, y } = position(event);
    if (p.moving) {
      onChange({
        ...p.box,
        x: clamp(p.box.x + x - p.x, 1 - p.box.width),
        y: clamp(p.box.y + y - p.y, 1 - p.box.height),
      });
    } else {
      const region = normalizeRegion({
        x: Math.min(p.x, x),
        y: Math.min(p.y, y),
        width: Math.abs(x - p.x),
        height: Math.abs(y - p.y),
      });
      if (region && region.width > 0.012 && region.height > 0.012)
        onChange(region, { fresh: !p.resizing });
    }
  };
  const adjust = (event) => {
    const delta = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] }[
      event.key
    ];
    if (disabled || !delta || event.target !== event.currentTarget) return;
    event.preventDefault();
    const b = box || { x: 0.375, y: 0.375, width: 0.25, height: 0.25 };
    const [dx, dy] = delta.map((v) => v * 0.01);
    onChange(
      event.shiftKey
        ? {
            ...b,
            width: dx ? Math.min(1 - b.x, Math.max(0.02, b.width + dx)) : b.width,
            height: dy ? Math.min(1 - b.y, Math.max(0.02, b.height + dy)) : b.height,
          }
        : { ...b, x: clamp(b.x + dx, 1 - b.width), y: clamp(b.y + dy, 1 - b.height) },
      { fresh: !box },
    );
  };
  return (
    <div
      className={"tracking-box-layer" + (disabled ? " is-disabled" : "")}
      tabIndex={disabled ? -1 : 0}
      role="group"
      aria-label={t("trackingKeyboard")}
      onKeyDown={adjust}
      onPointerDown={begin}
      onPointerMove={move}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
    >
      {faces.map((face, index) => (
        <button
          key={index}
          type="button"
          className="tracking-face"
          style={styleOf(face)}
          disabled={disabled}
          aria-label={t("trackingRegion").replace("{n}", index + 1)}
          onClick={() => onFace(face)}
        >
          <span>{index + 1}</span>
        </button>
      ))}
      {box && (
        <div className="tracking-box" style={styleOf(box)} data-move="true">
          {["nw", "ne", "sw", "se"].map((corner) => (
            <i key={corner} data-corner={corner} />
          ))}
        </div>
      )}
    </div>
  );
}
