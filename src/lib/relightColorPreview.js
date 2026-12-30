import { createContext } from "react";

// Per-editor, transient state. Only the active clip's preview surfaces should
// see picker input. Committed project state remains the source for exports.
export const RelightColorContext = createContext(null);

export function createRelightColorPreview(view = globalThis) {
  const listeners = new Set();
  let draft = null;
  let frame = null;
  const notify = () => {
    frame = null;
    listeners.forEach(listener => listener());
  };
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read(id) {
      return draft && draft.id === id ? draft.color : undefined;
    },
    stage(id, color) {
      if (draft?.id === id && draft?.color === color) return;
      draft = { id, color };
      if (frame === null) frame = view.requestAnimationFrame(notify);
    },
    finish(id, restore = false) {
      if (!draft || draft.id !== id) return;
      if (frame !== null) view.cancelAnimationFrame(frame);
      draft = null;
      frame = null;
      // When committing, the normal project render will replace the draft.
      // Cancellation also needs to repaint when no React props have changed.
      if (restore) notify();
    },
  };
}
