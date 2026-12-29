import { useEffect, useMemo, useRef, useState } from "react";
import { browserProjectFingerprint } from "../lib/browserEditPlan.js";
import { buildSentenceCutReview, buildSpeechCutReview, planCaptionCuts } from "../lib/silenceRemoval.js";
import { analyzeSpeechPauses, buildFillerReview, findFillerCandidates, speechVideos, timelinePauses } from "../lib/speechEditing.js";

const idle = { running: false, progress: 0, phase: "" };
const errorKey = error => error.code === "INVALID_RANGE" ? "cutShortCaption"
  : /^(pause|cut)/.test(error.code) ? error.code : "pauseStale";
const fingerprint = options => {
  const runtime = options.getRuntime();
  return browserProjectFingerprint(options.getSnapshot(), false, runtime.visualSegments, runtime);
};

export function useSilenceRemoval(options) {
  const { projectId, visualSegments, projectVersion, rippleEditing, locked, captionSegments, trackLocks } = options;
  const [scope, setScope] = useState("");
  const [settings, setSettings] = useState({ minimum: 0.8, keep: 0.5 });
  const [syncCaptions, setSyncCaptions] = useState(true);
  const [draft, setDraft] = useState(null);
  const [job, setJob] = useState(idle);
  const [error, setError] = useState("");
  const abortRef = useRef(null);
  const latest = useRef(options);
  latest.current = options;
  const { speechTargets } = options;
  const videos = useMemo(() => speechVideos(visualSegments, "", speechTargets), [visualSegments, speechTargets]);
  const selected = scope ? videos.filter(item => item.id === scope) : videos;
  const stale = Boolean(draft && (draft.projectId !== projectId || draft.version !== projectVersion));
  useEffect(() => {
    setScope(""); setError(""); setDraft(null); setJob(idle);
    return () => { abortRef.current?.abort(); abortRef.current = null; };
  }, [projectId]);

  useEffect(() => {
    if (scope && !videos.some(item => item.id === scope)) setScope("");
  }, [scope, videos]);

  const cancel = () => {
    abortRef.current?.abort(); abortRef.current = null; setJob(idle);
  };
  const reset = (id = "") => {
    cancel(); setError(""); setScope(id); setDraft(null);
  };
  const run = async (kind, targetId = scope, referencedClips) => {
    if (abortRef.current || locked) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setError(""); setDraft(null);
    try {
      const stamp = { version: projectVersion, projectId, fingerprint: fingerprint(options), kind };
      const matches = id => (!targetId || id === targetId) && (!referencedClips || referencedClips.has(id));
      if (kind === "fillers") {
        const candidates = findFillerCandidates(options.getSnapshot(), options.getRuntime(), targetId)
          .filter(candidate => matches(candidate.clipId));
        setDraft({ ...stamp, candidates });
        return;
      }
      setJob({ running: true, progress: 0, phase: "pauseDownloading" });
      const analysis = await analyzeSpeechPauses(videos.filter(item => matches(item.id)), {
        language: options.language, signal: controller.signal,
        onProgress: (progress, phase, index, count) => {
          if (!controller.signal.aborted) setJob({ running: true, progress, phase, index, count });
        },
      });
      controller.signal.throwIfAborted();
      if (stamp.fingerprint !== fingerprint(latest.current)) return setError("pauseStale");
      setDraft({ ...stamp, ...analysis, candidates: timelinePauses(analysis.results, settings) });
    } catch (failure) {
      if (!controller.signal.aborted) setError(/^pause/.test(failure.code) ? failure.code : "pauseFailed");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null; setJob(idle);
      }
    }
  };
  const updateSettings = patch => {
    const next = { ...settings, ...patch };
    next.keep = Math.min(next.keep, next.minimum - 0.05);
    setSettings(next); setError("");
    if (draft?.results && !stale) setDraft({ ...draft, candidates: timelinePauses(draft.results, next) });
  };
  const toggle = (id, enabled) => {
    setError("");
    setDraft(current => ({ ...current, candidates: current.candidates.map(cut =>
      !cut.reason && (!id || cut.id === id) ? { ...cut, enabled: enabled ?? !cut.enabled } : cut) }));
  };
  const captionImpact = useMemo(() => {
    if (!draft || stale || !captionSegments.length) return null;
    const cues = captionSegments.map((cue, i) => ({ ...cue, ...options.captionTimeline[i] }));
    return planCaptionCuts({ captionSegments: cues, audioSegments: options.audioSegments, trackLocks },
      draft.candidates.filter(item => item.enabled), { rippleEditing, syncCaptions: draft.kind === "fillers" || syncCaptions }).impact;
  }, [draft, stale, captionSegments, options.captionTimeline, options.audioSegments, trackLocks, rippleEditing, syncCaptions]);
  const apply = () => {
    if (!draft || stale || job.running) return;
    const current = latest.current;
    try {
      if (draft.projectId !== current.projectId || fingerprint(current) !== draft.fingerprint) return setError("pauseStale");
      const now = current.getSnapshot(), live = current.getRuntime();
      const review = draft.kind === "fillers"
        ? buildFillerReview(now, live, draft.candidates, current.rippleEditing)
        : buildSpeechCutReview(now, live, draft.candidates, current.rippleEditing, { syncCaptions });
      current.applyReview(review, current.t("speechApplied"));
      reset();
      return review;
    } catch (failure) { setError(errorKey(failure)); }
  };
  return {
    videos, scope, selected, locked, settings, updateSettings, draft, stale, job, error,
    run, cancel, reset, toggle, apply, captionImpact, syncCaptions, setSyncCaptions,
    captionLocked: Boolean(trackLocks.caption), hasCaptions: captionSegments.length > 0,
    isPlaying: options.isPlaying, pausePlayback: options.pauseForTimelineEdit, projectVersion,
    reviewSentence: id => ({
      ...buildSentenceCutReview(options.getSnapshot(), options.getRuntime(), id, rippleEditing),
      version: projectVersion, rippleEditing,
    }),
    applySentence: review => {
      const current = latest.current;
      current.applyReview(review, current.t("cutApplied"));
      current.afterSentenceCut(review);
    },
    rippleEditing, setRippleEditing: options.setRippleEditing,
    preview: cut => {
      if (!stale) { options.pauseForTimelineEdit(); options.seekTo(Math.max(0, cut.start - 0.18), { immediate: true }); }
    },
  };
}
