import { useEffect, useRef } from "react";
import { createLocalProjectStore, LOCAL_PROJECT_ID } from "../lib/localAutosave.js";

const SAVE_INTERVAL_MS = 2000;

/**
 * Browser-only autosave (no launcher/host): restores the last project on load,
 * then saves the complete editor state, including My assets, whenever it changes.
 */
export function useLocalAutosave({ enabled, captureCompleteProject, prepareCompleteProject, isEditorBusy, onRestored, onError }) {
  const latest = useRef(null);
  latest.current = { captureCompleteProject, prepareCompleteProject, isEditorBusy, onRestored, onError };

  useEffect(() => {
    if (!enabled || typeof indexedDB === "undefined") return undefined;
    const store = createLocalProjectStore();
    let cancelled = false;
    let timer = 0;
    let saving = false;
    let lastSignature = null;
    let reported = false;

    const tick = async () => {
      timer = 0;
      if (cancelled) return;
      if (!saving && !latest.current.isEditorBusy?.()) {
        saving = true;
        try {
          const captured = latest.current.captureCompleteProject();
          const signature = store.signature(captured);
          if (signature !== lastSignature) {
            await store.save(captured);
            lastSignature = signature;
            reported = false;
          }
        } catch (error) {
          // Assets still preparing are expected; retry on the next tick. Report other failures once.
          if (!reported && !/尚未准备完成/.test(String(error?.message))) {
            reported = true;
            latest.current.onError?.(error);
          }
        } finally {
          saving = false;
        }
      }
      if (!cancelled) timer = window.setTimeout(tick, SAVE_INTERVAL_MS);
    };
    const flush = () => {
      if (saving || document.visibilityState !== "hidden") return;
      if (timer) window.clearTimeout(timer);
      void tick();
    };

    (async () => {
      try {
        const saved = await store.load();
        if (saved && !cancelled) {
          void navigator.storage?.persist?.();
          const restored = await store.resolve(saved);
          const prepared = await latest.current.prepareCompleteProject(saved, LOCAL_PROJECT_ID, { restored });
          if (cancelled) return;
          prepared.apply();
          lastSignature = store.signature(prepared.captured);
          latest.current.onRestored?.(saved);
        }
      } catch (error) {
        latest.current.onError?.(error);
      }
      if (cancelled) return;
      document.addEventListener("visibilitychange", flush);
      timer = window.setTimeout(tick, SAVE_INTERVAL_MS);
    })();

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [enabled]);
}
