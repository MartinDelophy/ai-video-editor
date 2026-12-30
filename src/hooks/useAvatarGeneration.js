import { editorAnalytics } from "../lib/editorAnalytics.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { avatarAudioKey } from "../lib/avatarAudio.js";
import {
  avatarDuration,
  prepareAvatarPortrait,
  renderAvatar,
  stopAvatarWorker,
} from "../lib/avatarGeneration.js";
import { formatAvatarProgress } from "../lib/editorRuntime.js";
import { probeLivePortraitWebEnvironment } from "../lib/livePortraitWeb.js";
import { applyAvatar } from "../lib/avatarTimeline.js";

export function useAvatarGeneration(d) {
  const active = useRef(null);
  const idle = useRef(null);
  const latest = useRef(d);
  const cachedPortrait = useRef(null);
  const [lastResult, setLastResult] = useState(null);
  const isOutput = Boolean(
    lastResult &&
    d.previewVisualType === "video" &&
    lastResult.asset.src === d.previewVisualSrc &&
    lastResult.asset.blob === d.previewVisualSegment?.blob,
  );
  const hasPortrait = isOutput || Boolean(d.previewVisualSrc && d.previewVisualType === "image");

  useEffect(() => {
    latest.current = d;
  });
  useEffect(
    () => () => {
      clearTimeout(idle.current);
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  const openAvatarPanel = useCallback(() => d.setAvatarPanelOpen(true), [d]);
  const cancelAvatar = useCallback(() => active.current?.abort(), []);
  const generateAvatar = useCallback(
    async (quality = "preview") => {
      if (active.current || d.avatarJob.running) return;
      if (!hasPortrait) return d.notify(d.t("avatarNeedsPortrait"));
      if (!d.audioBlob || !d.audioDuration) return d.notify(d.t("avatarNeedsAudio"));
      const duration = avatarDuration(d.audioDuration, quality);
      const audioKey = avatarAudioKey(d.selectedAudioSegment);
      if (
        isOutput &&
        lastResult.quality === quality &&
        lastResult.audioBlob === d.audioBlob &&
        lastResult.audioKey === audioKey
      ) {
        d.setCurrentTime(d.previewVisualRange?.start ?? 0);
        return d.notify(d.t("avatarAcceptanceDone"));
      }
      const controller = new AbortController();
      const { signal } = controller;
      active.current = controller;
      clearTimeout(idle.current);
      let percent = 1;
      let previewFrame, lastPhase;
      let canResume = false;
      const report = (step, value) => {
        if (signal.aborted) return;
        const next = Math.min(99, Math.max(percent, Math.round(value)));
        const phase = formatAvatarProgress(d.t, step);
        if (!step.previewFrame && next === percent && phase === lastPhase) return;
        percent = next;
        lastPhase = phase;
        if (step.previewFrame) previewFrame = step.previewFrame;
        d.setAvatarJob({
          running: true,
          progress: percent,
          previewFrame,
          phase,
          quality,
        });
      };
      report({ phaseKey: "avatarPreparing" }, 1);
      const measurement = editorAnalytics.startTask("avatar", signal);
      try {
        const support = await probeLivePortraitWebEnvironment();
        signal.throwIfAborted();
        if (!support.ready) throw new Error(d.t("avatarUnsupported"));
        let portrait = isOutput ? lastResult.portrait : cachedPortrait.current;
        if (
          !isOutput &&
          (!portrait ||
            portrait.src !== d.previewVisualSrc ||
            (d.previewVisualSegment?.blob && portrait.blob !== d.previewVisualSegment.blob))
        ) {
          portrait = await prepareAvatarPortrait(
            { src: d.previewVisualSrc, blob: d.previewVisualSegment?.blob },
            signal,
          );
          cachedPortrait.current = portrait;
        }
        signal.throwIfAborted();
        await renderAvatar(
          d,
          portrait,
          quality,
          duration,
          signal,
          report,
          () => {
            canResume = true;
          },
          (result) => {
            const src = URL.createObjectURL(result.blob);
            const asset = {
              id: crypto.randomUUID(),
              type: "video",
              src,
              name: "avatar-" + result.width + "p.webm",
              meta:
                result.width + " × " + result.height + " · " + result.fps + " fps · LivePortrait",
              blob: result.blob,
              duration: result.duration,
              width: result.width,
              height: result.height,
              trackFrames: [],
            };
            d.imageUrlRefs.current.add(src);
            d.setUserAssets((assets) => [asset, ...assets]);
            const applied = applyAvatar(d, latest.current, asset);
            if (applied) editorAnalytics.track("ai_result_applied", { feature: "avatar" });
            if (applied)
              setLastResult({ portrait, asset, quality, audioBlob: d.audioBlob, audioKey });
            let phase = d.t(applied ? "avatarTrackReplaced" : "avatarSavedToAssets");
            if (result.diagnostics.fallback || result.diagnostics.dropped)
              phase += " · " + d.t("avatarReducedMotion");
            d.setAvatarJob({ running: false, progress: 100, phase, quality });
            measurement.complete();
            d.notify(phase);
            const ref = d.avatarRenderWorkerRef;
            idle.current = setTimeout(() => stopAvatarWorker(ref), 180_000);
          },
        );
      } catch (error) {
        measurement.fail(error);
        stopAvatarWorker(d.avatarRenderWorkerRef);
        stopAvatarWorker(d.avatarMotionWorkerRef);
        if (!active.current) return;
        let phase = signal.aborted
          ? ""
          : d.t("avatarGenerationFailed") + " · " + (error?.message || String(error));
        if (canResume) phase = [phase, d.t("avatarResumeAvailable")].filter(Boolean).join(" · ");
        d.setAvatarJob({ running: false, progress: 0, phase, quality });
        if (phase) d.notify(phase);
      } finally {
        active.current = null;
      }
    },
    [d, hasPortrait, isOutput, lastResult],
  );
  return { generateAvatar, openAvatarPanel, cancelAvatar, hasPortrait };
}
