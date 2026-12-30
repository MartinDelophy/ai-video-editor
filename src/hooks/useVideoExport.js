import { issueGroup } from "../lib/editorAnalyticsEvents.js";
import { editorAnalytics } from "../lib/editorAnalytics.js";
import { isFaceEffect, faceAnalysisKey } from "../lib/faceAttachmentAnalysis.js";
import { faceEffectCopy } from "../i18nFaceEffects.js";
import { useCallback } from "react";
import { ensureCaptionFontLoaded, resolveCaptionStyleForSegment } from "../lib/captionFonts.js";
import { isExportAbortError, throwIfExportAborted } from "../lib/exportCancellation.js";
import {
  getEffectiveExportBitrate,
  getExportContentDuration,
  getExportDimensions,
  getExportRange,
  hasExportVisuals,
  normalizeExportSettings,
  sanitizeExportFileName,
} from "../lib/exportSettings.js";
import { downloadBlob, exportBrowserVideo, transcodeWebmToMp4 } from "../lib/media.js";
import { exportAudioMix } from "../lib/audioExport.js";
import { serializeSrt } from "../lib/subtitles.js";
import {
  embedGeneratedMediaMetadata,
} from "../lib/generatedMediaMetadata.js";
import { EXPORT_FAILURE_COPY } from "../i18nExportFailure.js";

// Only inspect settings on the composition that actually reached download.
// A custom range may omit tracks elsewhere on the timeline, so it is excluded.
function reportCompositionFeatures(composition) {
  try {
    const clips = composition.visualSegments;
    const hasVisible = (segments) => segments?.some((segment) => !segment.hidden);
    const used = {
      captions: composition.captionsEnabled && hasVisible(composition.captionSegments),
      overlay: hasVisible(composition.visualOverlaySegments),
      stickers: hasVisible(composition.stickerSegments),
      effect: hasVisible(composition.effectClips),
      music: Boolean(composition.musicBlob),
      voice: composition.voiceAudioSegments.some((segment) => !["embedded-source", "embedded-overlay"].includes(segment.sourceKind)),
      "multiple-clips": clips.length > 1,
      transition: clips.some((clip) => clip.transition?.id && clip.transition.id !== "none"),
      keyframes: clips.some((clip) => clip.keyframes?.length),
      "smart-frame": clips.some((clip) => clip.smartFrame?.enabled),
      filter: clips.some((clip) => clip.filterId && clip.filterId !== "none"),
      "speed-change": clips.some((clip) => clip.speedCurve?.enabled || (clip.playbackRate && clip.playbackRate !== 1)),
    };
    for (const [feature, enabled] of Object.entries(used)) {
      if (enabled) editorAnalytics.track("export_feature_used", { feature });
    }
  } catch { /* Measurement must never affect a delivered download. */ }
}

function getExportFailureMessage(error, copy, localize) {
  const messages = [];
  for (let cause = error, depth = 0; cause && depth < 5; cause = cause.cause, depth += 1) {
    messages.push(`${cause.name || ""} ${cause.message || ""}`);
  }
  const detail = messages.join(" ");
  if (/out of memory|memory allocation|insufficient memory|array buffer allocation|allocation failed|内存/i.test(detail)) return copy.memory;
  if (/failed to fetch|networkerror|err_network|load failed|network request|网络/i.test(detail)) return copy.network;
  if (/NotReadableError|NotFoundError|MEDIA_ERR|media.*(?:missing|not found|unavailable)|音频媒体已丢失|素材.*(?:失效|丢失)/i.test(detail)) return copy.media;
  if (/音轨|audio track|audio encoder|AudioEncoder/i.test(detail)) return copy.audio;
  if (/NotSupportedError|not supported|unsupported|不支持/i.test(detail)) return copy.unsupported;
  if (error?.message === localize("exportRangeInvalid")) return error.message;
  return copy.generic;
}

export function useVideoExport(d) {
  return useCallback(async (options = {}) => {
    // The ref closes the gap before React has committed the exporting state.
    if (d.exporting || d.exportAbortControllerRef.current) return { status: "busy" };
    if (options.signal?.aborted) return { status: "canceled" };
    const requestedSettings = normalizeExportSettings(options.settings || d.exportSettings);
    const audioOnly = requestedSettings.mediaType === "audio";
    if (!audioOnly && !hasExportVisuals(d.imageSrc, d.visualOverlaySegments, d.trackVisibility)) {
      editorAnalytics.track("video_export_blocked", { issue: "missing_media" });
      d.notify(d.t("exportVisualRequired"));
      return { status: "blocked", error: d.t("exportVisualRequired") };
    }
    const exportSettings = {
      ...requestedSettings,
      ...(audioOnly ? { range: "full", audio: "mix", captions: "none" } : {}),
      ...getExportDimensions(d.ratio, Number(requestedSettings.resolution)),
      videoBitsPerSecond: getEffectiveExportBitrate(requestedSettings),
    };
    const notify = (message) => {
      if (!options.suppressNotification) d.notify(message);
    };
    const fullDuration = getExportContentDuration({
      visualDuration: d.imageDuration,
      voiceDuration: d.voiceTrackDuration,
      captionDuration: d.captionDuration,
      sourceAudioDuration: d.sourceAudioBlob ? d.sourceAudioTimelineEnd : 0,
      musicDuration: d.musicBlob ? d.musicTimelineEnd : 0,
      stickerDuration: d.stickerDuration,
      overlaySegments: d.visualOverlaySegments,
    });
    const exportRange = getExportRange(exportSettings, fullDuration);
    if (!audioOnly && d.trackVisibility.effects !== false && (d.effectClips || []).some((clip) =>
      isFaceEffect(clip) && !clip.hidden &&
      clip.start < Math.min(exportRange.end, d.imageDuration) &&
      clip.start + clip.duration > exportRange.start &&
      (!clip.faceAnalysis?.complete ||
        clip.faceAnalysis.key !== faceAnalysisKey(clip, d.renderedVisualSegments))
    )) {
      editorAnalytics.track("video_export_blocked", { issue: "analysis_pending" });
      const error = faceEffectCopy(d.language).waitExport;
      notify(error);
      return { status: "blocked", error };
    }
    const controller = new AbortController();
    d.exportAbortControllerRef.current = controller;
    const { signal } = controller;
    const abortFromCaller = () => controller.abort();
    options.signal?.addEventListener("abort", abortFromCaller, { once: true });
    const reportProgress = (value) => {
      // An observer must not interrupt encoding or turn a saved file into a failure.
      try { options.onProgress?.(value); } catch { /* The export remains authoritative. */ }
    };
    d.setExportError(null);
    d.setExporting(true); d.exportStartRef.current = performance.now(); d.setExportProgress(1);
    const localize = (key, params = {}) => Object.entries(params).reduce(
      (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
      d.t(key),
    );
    const preparingPhase = localize("exportPreparing");
    let lastProgress = 1;
    let lastPhase = preparingPhase;
    d.setExportPhase(preparingPhase); d.setStatus("generating"); d.setStatusText(preparingPhase);
    reportProgress({ progress: 1, phase: preparingPhase, phaseKey: "exportPreparing" });
    const progress = ({ progress, phase, phaseKey, phaseParams }) => {
      lastProgress = Math.max(lastProgress, Math.min(100, Math.max(0, Math.round(progress))));
      d.setExportProgress((current) => Math.max(current, Math.min(100, Math.max(0, Math.round(progress)))));
      const localizedPhase = phaseKey ? localize(phaseKey, phaseParams) : phase;
      if (localizedPhase) { lastPhase = localizedPhase; d.setExportPhase(localizedPhase); }
      reportProgress({ progress, phase: localizedPhase || "", phaseKey: phaseKey || "" });
    };
    const finish = async (phase) => {
      d.setExportPhase(phase); d.setExportProgress(100);
      reportProgress({ progress: 100, phase, phaseKey: "exportComplete" });
      await new Promise((resolve) => setTimeout(resolve, 450));
    };
    let actualPipeline = "";
    let delivered = false;
    const startedAt = Date.now();
    const reportExport = (outcome, format, issue) => {
      if (delivered) return;
      editorAnalytics.track((audioOnly ? "audio_export_" : "video_export_") + outcome, {
        entry: options.entry === "agent" ? "agent" : "editor",
        size: exportSettings.resolution, format, issue, range: exportSettings.range, engine: actualPipeline,
        ratio: audioOnly ? undefined : d.ratio?.id, ms: outcome === "start" ? undefined : Date.now() - startedAt,
      });
    };
    reportExport("start");
    try {
      const exportAudio = exportSettings.audio !== "none";
      const captionDelivery = exportSettings.captions || "burned";
      const burnCaptions = !audioOnly && captionDelivery !== "none" && d.captionsEnabled && d.trackVisibility.caption;
      if (burnCaptions) {
        const captionsByFont = new Map();
        d.captionSegments.forEach((segment) => {
          const fontId = resolveCaptionStyleForSegment(d.captionStyle, segment).fontId;
          captionsByFont.set(fontId, `${captionsByFont.get(fontId) || ""} ${segment.text || ""}`.trim());
        });
        await Promise.all([...captionsByFont].map(([fontId, text]) => (
          ensureCaptionFontLoaded(fontId, text)
        )));
        throwIfExportAborted(signal);
      }
      if (exportRange.duration < 1 / Math.max(24, Number(exportSettings.frameRate) || 30)) {
        throw new Error(localize("exportRangeInvalid"));
      }
      const exportBaseName = sanitizeExportFileName(
        exportSettings.fileName,
        `ai-voiceover-${d.ratio.id.replace(":", "x")}`,
      );
      const srt = captionDelivery === "burned-srt" && d.captionsEnabled && d.trackVisibility.caption
        ? serializeSrt(d.captionSegments, d.captionTargetDuration || d.captionDuration, {
            start: exportRange.start,
            end: exportRange.end,
          })
        : "";
      const downloadArtifacts = async (blob, extension) => {
        throwIfExportAborted(signal);
        if (!(blob instanceof Blob) || blob.size < 12) throw new Error(localize("exportFailed"));
        const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
        const box = String.fromCharCode(...header.slice(4, 8));
        const validContainer = extension === "webm"
          ? header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3
          : extension === "mp4" ? box === "ftyp"
            : extension === "mov" && ["ftyp", "moov", "mdat", "wide"].includes(box);
        if (!validContainer) throw new Error(localize("exportFailed"));
        throwIfExportAborted(signal);
        const fileName = `${exportBaseName}.${extension}`;
        downloadBlob(blob, fileName);
        if (!delivered) {
          reportExport("success", extension);
          delivered = true;
          if (exportSettings.range === "full" && editorAnalytics.getSnapshot() === "granted") {
            reportCompositionFeatures(exportOptions);
          }
        }
        const sidecars = [];
        if (srt) {
          progress({ progress: 99, phaseKey: "exportSaveSrt" });
          const subtitle = new Blob(["\uFEFF", srt], { type: "application/x-subrip;charset=utf-8" });
          downloadBlob(subtitle, `${exportBaseName}.srt`);
          sidecars.push({ fileName: `${exportBaseName}.srt`, extension: "srt", byteSize: subtitle.size });
          if (exportSettings.range === "full") editorAnalytics.track("export_feature_used", { feature: "subtitles" });
        }
        return { fileName, extension, byteSize: blob.size, mimeType: blob.type, sidecars };
      };
      const { prepareEditorComposition } = await import("../lib/editorComposition.js");
      throwIfExportAborted(signal);
      const exportOptions = await prepareEditorComposition(d, {
        exportSettings, exportRange, exportAudio, burnCaptions, signal, onProgress: progress,
      });
      const { generationMetadata } = exportOptions;
      if (audioOnly) {
        actualPipeline = "offline-audio";
        const audio = await exportAudioMix({
          ...exportOptions,
          format: exportSettings.audioFormat,
          audioBitsPerSecond: exportSettings.audioBitsPerSecond,
        });
        throwIfExportAborted(signal);
        const fileName = `${exportBaseName}.${audio.extension}`;
        progress({ progress: 99, phaseKey: "exportSaveFile", phaseParams: { format: audio.extension.toUpperCase() } });
        downloadBlob(audio.blob, fileName);
        reportExport("success", audio.extension);
        delivered = true;
        d.setStatus("done"); d.setStatusText(localize("exportComplete"));
        await finish(localize("exportComplete")); notify(localize("exportComplete"));
        return { status: "success", fileName, extension: audio.extension, byteSize: audio.blob.size, mimeType: audio.blob.type, sidecars: [], actualPipeline };
      }
      let video;
      // MediaRecorder cannot produce a trustworthy MOV file. MOV therefore
      // stays on the native H.264/AAC WebCodecs path instead of changing format.
      const pipeline = exportSettings.codec === "h264-mov"
        ? "deterministic"
        : exportSettings.pipeline || "auto";
      if (pipeline === "compatible") {
        progress({ progress: 5, phaseKey: "exportCompatibility" });
        video = await exportBrowserVideo(exportOptions);
        actualPipeline = "compatible";
      } else try {
        const { exportOfflineVideo } = await import("../lib/offlineVideoExport.js");
        video = await exportOfflineVideo(exportOptions);
        actualPipeline = "deterministic";
      } catch (offlineError) {
        if (isExportAbortError(offlineError)) throw offlineError;
        if (pipeline === "deterministic") {
          console.error("Deterministic WebCodecs export failed", offlineError);
          throw new Error(localize("exportDeterministicFailed"), { cause: offlineError });
        }
        console.warn("Offline WebCodecs export unavailable; using compatibility recorder", offlineError);
        progress({ progress: 5, phaseKey: "exportCompatibility" });
        video = await exportBrowserVideo(exportOptions);
        actualPipeline = "compatible";
      }
      if (
        exportOptions.voiceAudioSegments.some((segment) => segment.start < exportRange.end && segment.start + segment.duration > exportRange.start)
        && (
          (actualPipeline === "deterministic" && !video.diagnostics?.audioBitrate)
          || (actualPipeline === "compatible" && !video.diagnostics?.audioTrackCount)
        )
      ) {
        throw new Error("导出器未能创建配音音轨，已停止保存无声视频，请重试或切换导出管线。");
      }
      if (exportSettings.codec !== "h264") {
        if (generationMetadata && video.extension === "webm" && actualPipeline === "compatible") {
          video = {
            ...video,
            blob: await embedGeneratedMediaMetadata(video.blob, generationMetadata),
          };
        }
        progress({ progress: 99, phaseKey: "exportSaveFile", phaseParams: { format: video.label } });
        const artifact = await downloadArtifacts(video.blob, video.extension);
        d.setStatus("done"); d.setStatusText(localize("exportComplete")); await finish(localize("exportComplete"));
        notify(localize(srt ? "exportVideoAndSrtComplete" : "exportVideoComplete", { format: video.label }));
        return { status: "success", ...artifact, actualPipeline };
      }
      if (video.nativeMp4) {
        if (generationMetadata && actualPipeline === "compatible") {
          video = {
            ...video,
            blob: await transcodeWebmToMp4(video.blob, {
              signal,
              generationMetadata,
              copyStreams: true,
            }),
          };
        }
        progress({ progress: 98, phaseKey: "exportSaveFile", phaseParams: { format: "MP4" } });
        const artifact = await downloadArtifacts(video.blob, "mp4");
        d.setStatus("done"); d.setStatusText(localize("exportComplete")); await finish(localize("exportComplete")); notify(localize(srt ? "exportVideoAndSrtComplete" : "exportComplete", { format: "MP4" }));
        return { status: "success", ...artifact, actualPipeline };
      }
      d.setStatusText(localize("exportFfmpegLoading")); progress({ progress: 95, phaseKey: "exportFfmpegLoading" });
      try {
        d.setStatusText(localize("exportFfmpegTranscoding")); progress({ progress: 96, phaseKey: "exportFfmpegTranscoding" });
        const mp4 = await transcodeWebmToMp4(video.blob, { signal, generationMetadata }); progress({ progress: 99, phaseKey: "exportSaveFile", phaseParams: { format: "MP4" } });
        const artifact = await downloadArtifacts(mp4, "mp4");
        d.setStatus("done"); d.setStatusText(localize("exportComplete")); await finish(localize("exportComplete")); notify(localize(srt ? "exportVideoAndSrtComplete" : "exportComplete", { format: "MP4" }));
        return { status: "success", ...artifact, actualPipeline };
      } catch (error) {
        if (isExportAbortError(error)) throw error;
        console.error(error); progress({ progress: 99, phaseKey: "exportWebmFallbackSaving" });
        const artifact = await downloadArtifacts(video.blob, "webm");
        const fallbackComplete = localize("exportWebmFallbackComplete");
        d.setStatus("done"); d.setStatusText(fallbackComplete); await finish(fallbackComplete); notify(localize("exportWebmFallbackNotice"));
        return { status: "success", ...artifact, actualPipeline };
      }
    } catch (error) {
      if (isExportAbortError(error)) {
        reportExport("cancelled");
        const canceled = localize("exportCanceled");
        d.setStatus("ready"); d.setStatusText(canceled); d.setExportPhase(canceled); notify(canceled);
        return { status: "canceled", actualPipeline };
      } else {
        reportExport("failed", undefined, issueGroup(error?.cause || error));
        const message = error instanceof Error ? error.message : localize("exportFailed");
        const copy = EXPORT_FAILURE_COPY[d.language] || EXPORT_FAILURE_COPY.en;
        const displayMessage = getExportFailureMessage(error, audioOnly ? { ...copy, generic: localize("audioExportFailed") } : copy, localize);
        d.setExportError({ message: displayMessage, settings: requestedSettings, phase: lastPhase, percent: lastProgress });
        console.error(error); d.setStatus("error"); d.setStatusText(displayMessage); d.setExportPhase(localize("exportFailed"));
        return { status: "failed", actualPipeline, error: message };
      }
    } finally {
      options.signal?.removeEventListener("abort", abortFromCaller);
      if (d.exportAbortControllerRef.current === controller) d.exportAbortControllerRef.current = null;
      d.setExporting(false); d.setExportProgress(0);
    }
  }, [d]);
}
