import { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getWorkspaceLayout, loadWorkspaceLayout, saveWorkspaceLayout } from "../lib/workspaceLayout.js";

const labels = { media: "mediaPanelResize", inspector: "inspectorPanelResize", timeline: "timelineResize" };
const axes = { media: 1, inspector: -1, timeline: -1 };

function withSize(saved, key, value, panels) {
  const next = { ...saved };
  if (value == null) {
    delete next[key];
  } else {
    const { min, max } = panels[key];
    next[key] = Math.max(min, Math.min(max, value));
    // If a smaller window constrained both panes, anchor the opposite
    // edge at its visible position for the whole gesture.
    if (key === "media" && saved.inspector != null) next.inspector = panels.inspector.value;
    if (key === "inspector" && saved.media != null) next.media = panels.media.value;
  }
  return next;
}

export function WorkspaceDividers({ ref, t, compactRail }) {
  const first = useRef(null);
  const drag = useRef(null);
  const [viewport, setViewport] = useState(null);
  const [saved, setSaved] = useState(loadWorkspaceLayout);
  const [draft, setDraft] = useState(null);
  const panels = useMemo(
    () => viewport && getWorkspaceLayout(viewport, draft ?? saved),
    [viewport, draft, saved],
  );

  function commit(next) {
    setSaved(next);
    saveWorkspaceLayout(next);
  }
  useImperativeHandle(ref, () => ({ reset: () => commit({}) }), []);

  useLayoutEffect(() => {
    const grid = first.current.parentElement;
    const shell = grid.parentElement;
    function measure() {
      if (grid.clientWidth < 1280 || !shell.clientHeight) return;
      const css = getComputedStyle(grid);
      const rail = parseFloat(css.gridTemplateColumns);
      const available = grid.clientWidth - rail - 3 * parseFloat(css.columnGap)
        - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      // Measure the actual header row and gutter across density breakpoints.
      const reservedHeight = grid.getBoundingClientRect().top - shell.getBoundingClientRect().top
        + parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
      setViewport({ width: grid.clientWidth, height: shell.clientHeight, available, reservedHeight });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(shell);
    return () => {
      observer.disconnect();
      grid.style.removeProperty("--studio-media-width");
      grid.style.removeProperty("--studio-inspector-width");
      shell.style.removeProperty("--studio-timeline-size");
      if (drag.current) cancelAnimationFrame(drag.current.frame);
      drag.current = null;
    };
  }, [compactRail]);

  // Update the native grid only. Pointer movement must not re-render the
  // project or enter its undo history.
  useLayoutEffect(() => {
    if (!panels) return;
    const grid = first.current.parentElement;
    grid.style.setProperty("--studio-media-width", panels.media.value + "px");
    grid.style.setProperty("--studio-inspector-width", panels.inspector.value + "px");
    grid.parentElement.style.setProperty("--studio-timeline-size", panels.timeline.value + "dvh");
  }, [panels]);

  function start(event, key) {
    if (!event.isPrimary || event.button !== 0 || !panels || drag.current) return;
    const vertical = key !== "timeline";
    const handle = event.currentTarget;
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    drag.current = {
      id: event.pointerId, handle, key, panels, saved, frame: 0,
      axis: vertical ? "clientX" : "clientY",
      origin: vertical ? event.clientX : event.clientY,
      scale: axes[key] * (vertical ? 1 : 100 / viewport.height),
    };
  }

  function move(event, finish = false) {
    const d = drag.current;
    if (!d || event.pointerId !== d.id) return;
    const delta = (event[d.axis] - d.origin) * d.scale;
    d.next = withSize(d.saved, d.key, d.panels[d.key].value + delta, d.panels);
    if (finish) {
      if (delta) commit(d.next);
      cancel();
    } else if (!d.frame) {
      d.frame = requestAnimationFrame(() => {
        d.frame = 0;
        setDraft(d.next);
      });
    }
  }

  function cancel() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    cancelAnimationFrame(d.frame);
    if (d.handle.hasPointerCapture(d.id)) d.handle.releasePointerCapture(d.id);
    // Pointer capture needs focus for Escape, but should not leave the grip
    // highlighted after a drag. Keyboard-only resizing never enters here.
    d.handle.blur();
    setDraft(null);
  }

  function keyDown(event, key) {
    if (event.key === "Escape" && drag.current) {
      event.stopPropagation();
      cancel();
      return;
    }
    if (!panels || drag.current || event.altKey || event.metaKey || event.ctrlKey) return;
    const { value, min, max } = panels[key];
    const vertical = key !== "timeline";
    const step = (vertical ? 8 : 1) * (event.shiftKey ? 5 : 1) * axes[key];
    const keys = {
      [vertical ? "ArrowLeft" : "ArrowUp"]: value - step,
      [vertical ? "ArrowRight" : "ArrowDown"]: value + step,
      Home: min, End: max, Enter: null,
    };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    commit(withSize(saved, key, keys[event.key], panels));
  }

  return Object.keys(labels).map((key) => {
    const timeline = key === "timeline";
    const label = t(labels[key]);
    const limits = panels?.[key];
    const value = limits && Math.round(limits.value);
    return (
      <div
        key={key}
        ref={key === "media" ? first : undefined}
        className={`workspace-divider ${key}-divider`}
        role="separator"
        aria-orientation={timeline ? "horizontal" : "vertical"}
        aria-label={label}
        title={label}
        aria-valuemin={limits?.min}
        aria-valuemax={limits && Math.round(limits.max)}
        aria-valuenow={value}
        aria-valuetext={limits && `${value}${timeline ? "%" : " px"}`}
        tabIndex={0}
        onPointerDown={(event) => start(event, key)}
        onPointerMove={move}
        onPointerUp={(event) => move(event, true)}
        onLostPointerCapture={cancel}
        onPointerCancel={cancel}
        onDoubleClick={() => commit(withSize(saved, key, null, panels))}
        onKeyDown={(event) => keyDown(event, key)}
      />
    );
  });
}
