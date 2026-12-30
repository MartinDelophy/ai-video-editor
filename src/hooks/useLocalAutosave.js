import { editorAnalytics } from "../lib/editorAnalytics.js";
import { issueGroup } from "../lib/editorAnalyticsEvents.js";
import { useEffect, useRef } from "react";
import { createLocalProjectStore, LOCAL_PROJECT_ID } from "../lib/localAutosave.js";

const SAVE_INTERVAL_MS = 2000;

/**
 * Browser-only autosave (no launcher/host): restores the last project on load,
 * then saves the complete editor state, including My assets, whenever it changes.
 */
export function useLocalAutosave({ enabled, captureCompleteProject, prepareCompleteProject, isEditorBusy, onRestored, onError, visualSegments, visualOverlaySegments }) {
  const latest = useRef(null);
  const saveNow = useRef(null);
  const previousMasks = useRef([]);
  latest.current = { captureCompleteProject, prepareCompleteProject, isEditorBusy, onRestored, onError };

  useEffect(() => {
    if (!enabled || typeof indexedDB === "undefined") return undefined;
    const store = createLocalProjectStore();
    let cancelled = false;
    let timer = 0;
    let restoring = new AbortController();
    let saving = false;
    let queued = false;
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
            editorAnalytics.track("autosave_failed", { issue: issueGroup(error) });
            latest.current.onError?.(error);
          }
        } finally {
          saving = false;
        }
      }
      if (!cancelled) timer = window.setTimeout(tick, queued ? 0 : SAVE_INTERVAL_MS);
      queued = false;
    };
    const requestSave = () => {
      if (restoring || saving) {
        queued = true;
        restoring?.abort();
        return;
      }
      if (timer) window.clearTimeout(timer);
      void tick();
    };
    const flush = () => {
      if (document.visibilityState === "hidden") requestSave();
    };

    saveNow.current = requestSave;
    (async () => {
      try {
        const saved = await store.load();
        if (saved && !cancelled && !queued) {
          void navigator.storage?.persist?.();
          const restored = await store.resolve(saved, { signal: restoring.signal });
          restoring.signal.throwIfAborted();
          const prepared = await latest.current.prepareCompleteProject(saved, LOCAL_PROJECT_ID, { restored });
          if (cancelled) return;
          // A user may already have edited a new project while the previous
          // one's large media were loading. Never apply that stale snapshot.
          if (!queued) {
            prepared.apply();
            restoring = null;
            lastSignature = store.signature(prepared.captured);
            editorAnalytics.track("project_restored");
            latest.current.onRestored?.(saved);
          }
        }
      } catch (error) {
        restoring?.abort();
        if (!cancelled && !queued) {
          editorAnalytics.track("project_restore_failed", { issue: issueGroup(error) });
          latest.current.onError?.(error);
        }
      }
      if (cancelled) return;
      restoring = null;
      document.addEventListener("visibilitychange", flush);
      if (queued) {
        queued = false;
        requestSave();
      } else timer = window.setTimeout(tick, SAVE_INTERVAL_MS);
    })();

    return () => {
      cancelled = true;
      restoring?.abort();
      saveNow.current = null;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [enabled]);

  // Undo and redo restore immutable clip snapshots. Flush mask changes as
  // soon as the editor commits them, without saving every playback tick or
  // resetting the normal save interval on thumbnail refinements.
  useEffect(() => {
    if (!enabled) return;
    const masks = [...visualSegments, ...visualOverlaySegments]
      .filter(clip => clip.redactions?.length)
      .flatMap(clip => [clip.id, clip.redactions, clip.motionTracks]);
    const previous = previousMasks.current;
    previousMasks.current = masks;
    if (masks.length !== previous.length || masks.some((value, index) => previous[index] !== value)) {
      saveNow.current?.();
    }
  }, [enabled, visualSegments, visualOverlaySegments]);
}
