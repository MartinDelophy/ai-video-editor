import { editorAnalytics } from "../lib/editorAnalytics.js";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { RATIO_OPTIONS } from "../config/editor.js";
import { CAMERA_PRESETS, largestCrop } from "../lib/cameraPath.js";
import { cameraTrackFromMotion, emphasisCues, framingLocalTime } from "../lib/framingTracks.js";
import {
  buildFullFrameRecord,
  buildSmartFrameRecord,
  cameraReviews,
  editCameraKeyframe,
  normalizeSmartFrame,
  resolveSmartFrameCropAtTime,
} from "../lib/smartFrame.js";
import { getVisualSourceTime } from "../lib/visualEffects.js";

const DEFAULTS = Object.freeze({
  mode: "reframe",
  action: "follow",
  motion: "smooth",
  padding: 0.16,
  strength: 0.4,
  maxZoom: 1.45,
  preset: "",
});
const idle = { running: false, progress: 0, error: "" };
const ratioFor = (id) => RATIO_OPTIONS.find((option) => option.id === id) || RATIO_OPTIONS[0];

function initialEditor(applied) {
  const track = applied?.analysisTrack;
  return {
    draft: applied,
    track,
    source: track?.regionTrackId
      ? "track:" + track.regionTrackId
      : track && track.samples[0]?.source !== "pose"
        ? "object"
        : "pose",
    targetRatioId: applied?.targetRatio,
    settings: applied?.settings || DEFAULTS,
    compareMode: "after",
  };
}

export function useSmartFrame({
  selectedSegment: segment,
  ratioId,
  setRatioId,
  setVisualSegments,
  trackLocked,
  checkpointHistory,
  notify,
  t,
  currentTime,
  timelineStart,
  onSeek,
  markers,
  captions,
  captionTimeline,
}) {
  const applied = useMemo(() => normalizeSmartFrame(segment?.smartFrame), [segment?.smartFrame]);
  const [editor, setEditor] = useState(() => initialEditor(applied));
  const [job, setJob] = useState(idle);
  const abortRef = useRef(null);
  const { draft, settings, track, source, compareMode } = editor;
  // Follow the project only until a framing target is chosen. A global
  // aspect change must not discard a running analysis or manual keyframes.
  const targetRatioId = editor.targetRatioId ?? ratioId;
  const latestTarget = useRef(targetRatioId);
  useLayoutEffect(() => {
    latestTarget.current = targetRatioId;
  }, [targetRatioId]);
  const dirty = useMemo(
    () =>
      Boolean(
        draft &&
        draft !== applied &&
        (!applied || JSON.stringify(draft) !== JSON.stringify(applied)),
      ),
    [draft, applied],
  );
  const start = getVisualSourceTime(segment, 0);
  const end = getVisualSourceTime(segment, segment?.duration);
  const local = Math.min(segment?.duration || 0, Math.max(0, currentTime - timelineStart));
  const time = getVisualSourceTime(segment, local);
  const target = ratioFor(targetRatioId);
  const base = largestCrop(draft?.sourceSize || { width: 1, height: 1 }, target);
  const cues = useMemo(
    () => emphasisCues(segment, timelineStart, markers, captions, captionTimeline),
    [segment, timelineStart, markers, captions, captionTimeline],
  );
  const reviews = useMemo(() => cameraReviews(draft, start, end), [draft, start, end]);
  const keys = useMemo(
    () =>
      draft?.cropKeyframes.filter((k) => k.time >= start - 0.0001 && k.time <= end + 0.0001) || [],
    [draft, start, end],
  );
  // Inverting a speed curve entails a binary search. Reuse the local times
  // for the whole lane while the playhead moves.
  const markerTimes = useMemo(() => {
    const positions = new Map();
    if (segment?.speedCurve?.enabled) {
      for (const key of keys) positions.set(key.time, framingLocalTime(segment, key.time));
      for (const r of reviews) {
        positions.set(r.time, framingLocalTime(segment, r.time));
        positions.set(r.end, framingLocalTime(segment, r.end));
      }
    }
    return positions;
  }, [keys, segment, reviews]);
  const crop = resolveSmartFrameCropAtTime(draft, time);
  const atKey = keys.find((k) => Math.abs(k.time - time) < 0.012);
  const jump = (when) =>
    onSeek(
      timelineStart +
        Math.max(0, Math.min(segment.duration - 0.001, framingLocalTime(segment, when))),
    );
  const reveal = () => {
    if (currentTime < timelineStart || currentTime >= timelineStart + segment.duration) jump(start);
  };

  useLayoutEffect(() => {
    setEditor(initialEditor(applied));
    setJob(idle);
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [segment?.id, segment?.src, start, end, applied]);

  function build(nextTrack, nextRatio, nextSettings) {
    if (!segment) return null;
    if (nextSettings.fullFrame)
      return buildFullFrameRecord(segment, nextRatio, nextSettings, nextTrack);
    if (!nextTrack?.samples.length) return null;
    const targetSize = ratioFor(nextRatio);
    return buildSmartFrameRecord({
      ...nextTrack,
      segment,
      targetSize,
      targetRatio: targetSize.id,
      settings: nextSettings,
      cues,
    });
  }
  function change(patch = {}, nextRatio = targetRatioId, reset = false) {
    if (job.running || trackLocked) return;
    const nextSettings = { ...settings, ...patch };
    let next = build(track, nextRatio, nextSettings);
    // Keep hand-tuned positions when adjusting motion or changing ratios.
    if (!reset && next && !nextSettings.fullFrame && draft && !settings.fullFrame) {
      const nextBase = largestCrop(next.sourceSize, ratioFor(nextRatio));
      for (const key of keys.filter((k) => k.manual)) {
        next = editCameraKeyframe(next, key.time, nextBase, {
          centerX: key.x + key.width / 2,
          centerY: key.y + key.height / 2,
          zoom: base.width / key.width,
        });
      }
    }
    if (next) reveal();
    setEditor({
      ...editor,
      settings: nextSettings,
      targetRatioId: nextRatio,
      draft: next,
      compareMode: "after",
    });
  }
  const chooseSource = (value) => {
    if (value === source || job.running || trackLocked) return;
    const region = segment.motionTracks?.find((item) => "track:" + item.id === value);
    const nextTrack = region ? cameraTrackFromMotion(segment, region) : null;
    if (region && !nextTrack) return notify(t("sfMissing"));
    const next = build(nextTrack, targetRatioId, settings);
    setJob(idle);
    setEditor({
      ...editor,
      source: value,
      track: nextTrack,
      targetRatioId,
      draft: next,
      compareMode: "after",
    });
    if (next) reveal();
  };
  const analyze = async () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setJob(idle);
      return;
    }
    if (!segment || trackLocked || segment.preparing) return;
    const controller = new AbortController();
    const { signal } = controller;
    abortRef.current = controller;
    setJob({ running: true, progress: 0, error: "" });
    const started = performance.now();
    reveal();
    const measurement = editorAnalytics.startTask("smart-frame", signal);
    try {
      const analyzeClip =
        source === "pose"
          ? (await import("../lib/poseAnalysis.js")).analyzePoseClip
          : (await import("../lib/smartFrameAnalysis.js")).analyzeSmartFrameClip;
      signal.throwIfAborted();
      const result = await analyzeClip({
        segment,
        signal,
        onProgress: ({ progress }) => {
          if (!signal.aborted)
            setJob({
              running: true,
              progress: Math.round(Math.max(0, Math.min(100, progress || 0))),
              error: "",
            });
        },
      });
      signal.throwIfAborted();
      result.analysisMs = performance.now() - started;
      const ratio = latestTarget.current;
      const next = build(result, ratio, settings);
      setEditor({
        ...editor,
        targetRatioId: ratio,
        draft: next,
        track: result,
        compareMode: "after",
      });
      measurement.complete();
      setJob(idle);
    } catch (error) {
      measurement.fail(error);
      if (signal.aborted) return;
      setJob({ ...idle, error: error?.message === "POSE_NOT_FOUND" ? "sfNoPose" : "sfFailure" });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };
  const editKey = (patch) => {
    if (!draft || job.running || trackLocked) return;
    const at = atKey?.time ?? time;
    jump(at);
    setEditor({
      ...editor,
      draft: editCameraKeyframe(draft, at, base, patch),
      compareMode: "after",
    });
  };
  const commit = (next) => {
    if (!segment?.id || trackLocked || job.running) return;
    checkpointHistory();
    if (next) setRatioId(next.targetRatio);
    setVisualSegments((segments) =>
      segments.map((item) => {
        if (item.id !== segment.id) return item;
        const { smartFrame: _previous, ...rest } = item;
        return next ? { ...rest, smartFrame: next } : rest;
      }),
    );
    if (next) editorAnalytics.track("ai_result_applied", { feature: "smart-frame" });
    notify(t(next ? "frameApplied" : "frameRemoved"));
  };
  return {
    segment,
    trackLocked,
    job,
    draft,
    applied,
    source,
    settings,
    compareMode,
    targetRatioId,
    previewRatio: target,
    previewOverride: compareMode === "original" ? false : draft || undefined,
    keys,
    atKey,
    time,
    base,
    crop,
    reviews,
    jump,
    editKey,
    local,
    localTime: (when) => markerTimes.get(when) ?? framingLocalTime(segment, when),
    seekLocal: (value) => onSeek(timelineStart + Math.min(segment.duration - 0.001, value)),
    dirty,
    analyze,
    chooseSource,
    setSettings: change,
    setPreset: (id) => change({ ...CAMERA_PRESETS[id], preset: id, fullFrame: false }),
    setTargetRatioId: (id) => change({}, id),
    setCompareMode: (mode) => setEditor({ ...editor, compareMode: mode }),
    resetKeys: () => change({}, targetRatioId, true),
    apply: () => dirty && commit(normalizeSmartFrame(draft)),
    cancel: () => {
      setEditor(initialEditor(applied));
      setJob(idle);
    },
    remove: () => commit(null),
  };
}
