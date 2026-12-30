import { getDuckingCopy } from "../i18nAudioDucking.js";
import { isFaceEffect, faceAnalysisKey } from "../lib/faceAttachmentAnalysis.js";
import { faceEffectCopy } from "../i18nFaceEffects.js";
import { useCallback } from "react";
import { ensureCaptionFontLoaded } from "../lib/captionFonts.js";
import { isExportAbortError, throwIfExportAborted } from "../lib/exportCancellation.js";
import {
  getEffectiveExportBitrate,
  getExportContentDuration,
  getExportDimensions,
  getExportRange,
  normalizeExportSettings,
  sanitizeExportFileName,
} from "../lib/exportSettings.js";
import { downloadBlob, exportBrowserVideo, transcodeWebmToMp4 } from "../lib/media.js";
import { exportAudioMix } from "../lib/audioExport.js";
import { serializeSrt } from "../lib/subtitles.js";
import { embedGeneratedMediaMetadata } from "../lib/generatedMediaMetadata.js";
import { EXPORT_FAILURE_COPY } from "../i18nExportFailure.js";
import { isAnnaEdition } from "../lib/annaRuntime.js";
import { createAnnaTranslator } from "../i18nAnna.js";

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
    if (!audioOnly && !d.imageSrc && !d.visualOverlaySegments.some((segment) => segment.src && !segment.hidden && segment.duration > 0)) {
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
    try {
      if (options.onArtifact != null && typeof options.onArtifact !== "function") {
        throw new Error(localize("exportFailed"));
      }
      const exportAudio = exportSettings.audio !== "none";
      const captionDelivery = exportSettings.captions || "burned";
      const burnCaptions = !audioOnly && captionDelivery !== "none" && d.captionsEnabled && d.trackVisibility.caption;
      if (burnCaptions) {
        const captionsByFont = new Map();
        d.captionSegments.forEach((segment) => {
          const fontId = segment.fontId || d.captionStyle?.fontId || "default";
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
        const deliver = options.onArtifact || downloadBlob;
        throwIfExportAborted(signal);
        if (!(blob instanceof Blob) || blob.size < 12) throw new Error(localize("exportFailed"));
        const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
        const box = String.fromCharCode(...header.slice(4, 8));
        const validContainer = extension === "webm"
          ? header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3
          : extension === "mp4" ? box === "ftyp"
            : extension === "mov" ? ["ftyp", "moov", "mdat", "wide"].includes(box)
              : extension === "wav" ? String.fromCharCode(...header.slice(0, 4)) === "RIFF"
                && String.fromCharCode(...header.slice(8, 12)) === "WAVE"
                : extension === "mp3" && (String.fromCharCode(...header.slice(0, 3)) === "ID3"
                  || (header[0] === 0xff && (header[1] & 0xe0) === 0xe0));
        if (!validContainer) throw new Error(localize("exportFailed"));
        throwIfExportAborted(signal);
        const fileName = `${exportBaseName}.${extension}`;
        await deliver(blob, fileName);
        throwIfExportAborted(signal);
        const sidecars = [];
        if (srt) {
          progress({ progress: 99, phaseKey: "exportSaveSrt" });
          const subtitle = new Blob(["\uFEFF", srt], { type: "application/x-subrip;charset=utf-8" });
          await deliver(subtitle, `${exportBaseName}.srt`);
          throwIfExportAborted(signal);
          sidecars.push({ fileName: `${exportBaseName}.srt`, extension: "srt", byteSize: subtitle.size });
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
        progress({ progress: 99, phaseKey: "exportSaveFile", phaseParams: { format: audio.extension.toUpperCase() } });
        const artifact = await downloadArtifacts(audio.blob, audio.extension);
        d.setStatus("done"); d.setStatusText(localize("exportComplete"));
        await finish(localize("exportComplete")); notify(localize("exportComplete"));
        return { status: "success", ...artifact, actualPipeline };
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
        exportOptions.hasVisibleVoice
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
      let mp4;
      try {
        d.setStatusText(localize("exportFfmpegTranscoding")); progress({ progress: 96, phaseKey: "exportFfmpegTranscoding" });
        mp4 = await transcodeWebmToMp4(video.blob, { signal, generationMetadata });
      } catch (error) {
        if (isExportAbortError(error)) throw error;
        // A collector requests that exact container. Keep the ordinary browser's
        // WebM rescue, but never deliver a different format to an MP4 collector.
        if (options.onArtifact) throw error;
        console.error(error); progress({ progress: 99, phaseKey: "exportWebmFallbackSaving" });
        const artifact = await downloadArtifacts(video.blob, "webm");
        const fallbackComplete = localize("exportWebmFallbackComplete");
        d.setStatus("done"); d.setStatusText(fallbackComplete); await finish(fallbackComplete); notify(localize("exportWebmFallbackNotice"));
        return { status: "success", ...artifact, actualPipeline };
      }
      // Delivery is outside the transcoder's catch: a rejected sink or SRT
      // attachment must fail once, without delivering a second video.
      progress({ progress: 99, phaseKey: "exportSaveFile", phaseParams: { format: "MP4" } });
      const artifact = await downloadArtifacts(mp4, "mp4");
      d.setStatus("done"); d.setStatusText(localize("exportComplete")); await finish(localize("exportComplete")); notify(localize(srt ? "exportVideoAndSrtComplete" : "exportComplete", { format: "MP4" }));
      return { status: "success", ...artifact, actualPipeline };
    } catch (error) {
      if (isExportAbortError(error)) {
        const canceled = localize("exportCanceled");
        d.setStatus("ready"); d.setStatusText(canceled); d.setExportPhase(canceled); notify(canceled);
        return { status: "canceled", actualPipeline };
      } else {
        const errorCode = isAnnaEdition && error?.code === "ANNA_SOURCE_AUDIO_UNAVAILABLE" ? error.code : "";
        const duckingError = ["DUCKING_NOT_READY","DUCKING_FAILED"].includes(error?.code) ? getDuckingCopy(d.language)[error.code === "DUCKING_FAILED" ? "error" : "analyzing"] : "";
        const message = duckingError || (errorCode ? createAnnaTranslator(d.language)("sourceAudioUnavailable")
          : error instanceof Error ? error.message : localize("exportFailed"));
        const copy = EXPORT_FAILURE_COPY[d.language] || EXPORT_FAILURE_COPY.en;
        const displayMessage = duckingError || (errorCode ? message
          : getExportFailureMessage(error, audioOnly ? { ...copy, generic: localize("audioExportFailed") } : copy, localize));
        d.setExportError({ message: displayMessage, settings: requestedSettings, phase: lastPhase, percent: lastProgress });
        console.error(error); d.setStatus("error"); d.setStatusText(displayMessage); d.setExportPhase(localize("exportFailed"));
        if (errorCode) notify(message);
        return { status: "failed", actualPipeline, error: message, ...(errorCode ? { errorCode } : {}) };
      }
    } finally {
      options.signal?.removeEventListener("abort", abortFromCaller);
      if (d.exportAbortControllerRef.current === controller) d.exportAbortControllerRef.current = null;
      d.setExporting(false); d.setExportProgress(0);
    }
  }, [d]);
}
