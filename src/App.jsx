import { sampleEditorMedia } from "./lib/webMcpMediaSample.js";
import { ChatCutMediaPreview } from "./components/ChatCutMediaPreview.jsx";
import { WorkflowWorkspace } from "./components/WorkflowWorkspace.jsx";
import { useAudioDucking } from "./hooks/useAudioDucking.js";
import { normalizeAutoDuck } from "./lib/audioDucking.js";
import { AnnaVoiceCall } from "./components/AnnaVoiceCall.jsx";
import { createVoiceEditor } from "./lib/annaVoiceNavigation.js";
import { isUntouchedTemplateSource } from "./lib/beatMontage.js";
import { CARD_ROTATION_ID } from "./lib/cardRotationTemplate.js";
import { getTimelineTemplate } from "./lib/templateCatalog.js";
import { getTimelineVisualAssets, replaceVisualClipMedia } from "./lib/visualReplacement.js";
import { replacementCopy } from "./i18nVisualReplacement.js";
import { createTemplateComposition } from "./lib/templateComposition.js";
import { templateCopy } from "./i18nTemplates.js";
import { getAutoRatioSourceKey } from "./lib/editorRuntime.js";
import { useFaceAttachmentAnalysis } from "./hooks/useFaceAttachmentAnalysis.js";
import { exportClipJobs, getClipExportSettings, getSelectedClipExportJobs } from "./lib/clipExport.js";
import { useVideoProxySource } from "./hooks/useVideoProxy.js";
import { applyProcessedSourceMedia, getSourceProcessingLane } from "./lib/sourceAudioProcessing.js";
import { getAudioProcessingCopy } from "./i18nAudioProcessing.js";
import { getCaptionScript, filterTimedSegmentsByLaneVisibility, isTimedSegmentLaneLocked } from "./lib/timeline.js";
import { SpeechWorkspace } from "./components/SilenceRemovalPanel.jsx";
import { useSilenceRemoval } from "./hooks/useSilenceRemoval.js";
import { useTimelineAiProcessor } from "./hooks/useTimelineAiProcessor.js";
import { buildCaptionTargets, timelineSpeechMedia } from "./lib/browserCaptionTargets.js";
import { mergeRecognizedCaptions } from "./lib/browserCaptionGeneration.js";
import { sampleChatCutMedia } from "./lib/chatCutMedia.js";
import { getChatCutCopy } from "./i18nChatCut.js";
import { ChatCut } from "./components/ChatCut.jsx";
import { normalizeBeatShake } from "./lib/beatShakeEffect.js";
import { normalizeGlitch } from "./lib/glitchEffect.js";
import { normalizeDriftingHalo } from "./lib/driftingHaloEffect.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "@phosphor-icons/react";

import { LanguageIntro } from "./components/panels.jsx";
import { PreviewStage } from "./components/PreviewStage.jsx";
import { VoicePanel } from "./components/VoicePanel.jsx";
import { Timeline } from "./components/Timeline.jsx";
import { Topbar } from "./components/Topbar.jsx";
import { AssetDragPreview, ExportProgressOverlay } from "./components/EditorOverlays.jsx";
import { EditorSidebar } from "./components/EditorSidebar.jsx";
import { VisualReplacementDialog } from "./components/VisualReplacementDialog.jsx";
import { TemplateInspector } from "./components/TemplateLibrary.jsx";
import { FirstVisualGuide } from "./components/FirstVisualGuide.jsx";
import { MiganRepairDialog } from "./components/MiganRepairDialog.jsx";
import { DetailRestorationDialog } from "./components/DetailRestorationDialog.jsx";
import { SmartDenoiseDialog } from "./components/SmartDenoiseDialog.jsx";
import { WebMcpReview } from "./components/WebMcpReview.jsx";
import ProjectImportOverlay from "./components/ProjectImportOverlay.jsx";
import {
  canShowFirstVisualGuide,
  FIRST_VISUAL_GUIDE_MOBILE_QUERY,
  hasSeenFirstVisualGuide,
  markFirstVisualGuideSeen,
} from "./lib/firstVisualGuide.js";
import { useExportElapsed } from "./hooks/useExportElapsed.js";
import { usePreviewFrameSize } from "./hooks/usePreviewFrameSize.js";
import { useEditorCatalog } from "./hooks/useEditorCatalog.js";
import { useToast } from "./hooks/useToast.js";
import { useProjectFiles } from "./hooks/useProjectFiles.js";
import { useAutosaveTimestamp } from "./hooks/useAutosaveTimestamp.js";
import { useVisionAnalysis } from "./hooks/useVisionAnalysis.js";
import { useSmartFrame } from "./hooks/useSmartFrame.js";
import { useFileUpload } from "./hooks/useFileUpload.js";
import { useMediaSync } from "./hooks/useMediaSync.js";
import { useVideoExport } from "./hooks/useVideoExport.js";
import { useVoiceRecorder } from "./hooks/useVoiceRecorder.js";
import { useVoiceGeneration } from "./hooks/useVoiceGeneration.js";
import { useVoiceProfiles } from "./hooks/useVoiceProfiles.js";
import { useAutoCaptions } from "./hooks/useAutoCaptions.js";
import { useAutoEdit } from "./hooks/useAutoEdit.js";
import { useAnnaEditor } from "./hooks/useAnnaEditor.js";
import { useAnnaTranscriptionApproval } from "./hooks/useAnnaTranscriptionApproval.jsx";
import { AnnaRecoveryDialog } from "./components/AnnaRecoveryDialog.jsx";
import { restoreAnnaVisualMedia } from "./lib/annaEditPlan.js";
import { useWebMcpEditor } from "./hooks/useWebMcpEditor.js";
import { browserProjectFingerprint, restoreBrowserProjectMedia } from "./lib/browserEditPlan.js";
import { useSourceAudioExtraction } from "./hooks/useSourceAudioExtraction.js";
import { useVocalSeparation } from "./hooks/useVocalSeparation.js";
import { useAvatarGeneration } from "./hooks/useAvatarGeneration.js";
import { useFaceSwapGeneration } from "./hooks/useFaceSwapGeneration.js";
import { useDepthOfFieldAnalysis } from "./hooks/useDepthOfFieldAnalysis.js";
import { useCaptionState } from "./hooks/useCaptionState.js";
import { useAudioTrackState } from "./hooks/useAudioTrackState.js";
import { useVisualTrackState } from "./hooks/useVisualTrackState.js";
import { useEditorUiState } from "./hooks/useEditorUiState.js";
import { useTimelineModel } from "./hooks/useTimelineModel.js";
import { usePreviewModel } from "./hooks/usePreviewModel.js";
import { useEditorRefs } from "./hooks/useEditorRefs.js";
import { useEditorLifecycle } from "./hooks/useEditorLifecycle.js";
import { useEditorHistory } from "./hooks/useEditorHistory.js";
import { createVisionControls } from "./lib/visionControls.js";
import { createAssetDragControls, resolveAssetDropTrack, resolveVisualDropIntent } from "./lib/assetDragControls.js";
import { createAssetLibraryActions } from "./lib/assetLibraryActions.js";
import { createPlaybackControls } from "./lib/playbackControls.js";
import { createTimelineReorderControls } from "./lib/timelineReorderControls.js";
import { createTimelineMoveControls } from "./lib/timelineMoveControls.js";
import { createImageResizeControl } from "./lib/imageResizeControl.js";
import { createTimelineClipboardActions } from "./lib/timelineClipboardActions.js";
import { appendImportedCaptions } from "./lib/subtitles.js";
import { createTimelineCutActions } from "./lib/timelineCutActions.js";
import { createTimelineSegmentCountActions } from "./lib/timelineSegmentCountActions.js";
import { createTimelineDurationActions } from "./lib/timelineDurationActions.js";
import { createAudioClipActions, updateAudioSegmentPlaybackRate } from "./lib/audioClipActions.js";
import { createCaptionEditingActions } from "./lib/captionEditingActions.js";
import { createAudioTrackActions } from "./lib/audioTrackActions.js";
import { createVisualTimelineActions } from "./lib/visualTimelineActions.js";
import { createStickerTimelineActions } from "./lib/stickerTimelineActions.js";
import { createAssetDropActions } from "./lib/assetDropActions.js";
import { createEditorCommandActions } from "./lib/editorCommandActions.js";
import { useTimelineViewModel } from "./lib/timelineViewModel.js";
import { createTranslator, getStoredLanguage, translateOptionName } from "./i18n.js";
import { downloadBlob } from "./lib/media.js";
import { getMediaFileKind } from "./lib/mediaCompatibility.js";
import { useAiMusicGeneration } from "./hooks/useAiMusicGeneration.js";
import { useMiganRepair } from "./hooks/useMiganRepair.js";
import { useDetailRestoration } from "./hooks/useDetailRestoration.js";
import { useSmartDenoise } from "./hooks/useSmartDenoise.js";
import { useGenerationPlugins } from "./hooks/useGenerationPlugins.js";
import { getVisualAssetPayload, getVisualSegmentTimeline, getVisualSegmentIndexAtTime, getImageThumbnailCount, getVisualSegmentsTotal, normalizeTimedSegmentIds, packTimedSegmentsIntoLanes } from "./lib/timeline.js";
import { moveVisualKeyframe, getVisualSourceTime, normalizeVisualTransform, removeVisualPropertyKeyframe, updateVisualSegmentPlaybackRate, upsertVisualKeyframe, upsertVisualPropertyKeyframe } from "./lib/visualEffects.js";
import { getVisualSpeedCurveTimelineProgress, updateVisualSegmentSpeedCurve } from "./lib/visualSpeedCurve.js";
import { getLinkedSourceAudioEnd, getLinkedSourceAudioSegments, shouldMuteEmbeddedVideoAudio, sliceSourceAudioPeaks } from "./lib/sourceAudioSync.js";
import { getTimelineInitialContentZoom } from "./lib/timelineScale.js";
import { getVisionKey } from "./lib/vision.js";
import { DEFAULT_SUBJECT_EFFECT, normalizeSubjectEffect } from "./lib/subjectEffects.js";
import { SPECIAL_EFFECTS_LABELS } from "./i18nEffectClips.js";
import { TimelineEffectInspector } from "./components/TimelineEffects.jsx";
import { normalizeClickRippleEffect } from "./lib/clickRippleEffect.js";
import { normalizeCinematicDepth, resolveDepthAnalysisAtTime } from "./lib/depthOfField.js";
import { normalizePhotoParallax } from "./lib/photoParallax.js";
import {
  getCaptionOverrun, getExportContentDuration,
  getExportDimensions,
  getEffectiveExportBitrate,
  loadExportSettings,
  saveExportSettings,
} from "./lib/exportSettings.js";
import { createVisualOverlaySegment, getVisualOverlayPreset, updateVisualOverlayTransform } from "./lib/visualOverlayTimeline.js";
import { getMobileClipPanelOrigin } from "./lib/mobileClipActions.js";
import { getVisualPropertyTabIds } from "./lib/visualPropertyTabs.js";
import { applyTimelineRipple } from "./lib/timelineRipple.js";
import { MAX_TIMELINE_DURATION_SECONDS, COMPACT_WORKSPACE_QUERY } from "./config/editor.js";
import { arrangeSplitScreen, alignPreviewSegment, alignedOverlayStart, capturePreviewFrame, moveAlignedOverlay, previewTimingFingerprint } from "./lib/previewAlignment.js";

export function App() {
  const [uiLanguage, setUiLanguage] = useState(() => getStoredLanguage());
  const [mobilePanel, setMobilePanel] = useState("");
  const [mobilePanelClosing, setMobilePanelClosing] = useState(false);
  const mobilePanelTimerRef = useRef(null);
  const [mobilePanelOrigin, setMobilePanelOrigin] = useState("");
  const [mobileInspectorSection, setMobileInspectorSection] = useState("");
  const [desktopInspectorRequest, setDesktopInspectorRequest] = useState(null);
  const [inspectorFollowsTrack, setInspectorFollowsTrack] = useState(false);
  const [effectsPanelMode, setEffectsPanelMode] = useState("outline");
  const [isCompactViewport, setIsCompactViewport] = useState(() => (
    typeof window !== "undefined" && window.matchMedia?.(COMPACT_WORKSPACE_QUERY).matches
  ));
  useEffect(() => {
    const query = window.matchMedia?.(COMPACT_WORKSPACE_QUERY);
    if (!query) return undefined;
    const update = () => setIsCompactViewport(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const clipExportBatchRef = useRef(null);
  const [clipExportBatch, setClipExportBatch] = useState(null);
  const [exportSettings, setExportSettings] = useState(() => loadExportSettings());
  useEffect(() => {
    saveExportSettings(exportSettings);
  }, [exportSettings]);
  const [captionVoiceFocusRequest, setCaptionVoiceFocusRequest] = useState(0);
  const [selectedSourceAudioSegmentId, setSelectedSourceAudioSegmentId] = useState("");
  const [selectedMusicSegmentId, setSelectedMusicSegmentId] = useState("");
  const [stickerTimelineDrag, setStickerTimelineDrag] = useState(null);
  const [previewVisualFocus, setPreviewVisualFocus] = useState("");
  const [previewFrameReference, setPreviewFrameReference] = useState(null);
  const [showFirstVisualGuide, setShowFirstVisualGuide] = useState(false);
  const firstVisualGuideShownRef = useRef(false);
  const timelineImportRestoreRef = useRef(false);
  const changeMobilePanel = (nextPanel) => {
    if (mobilePanelTimerRef.current) window.clearTimeout(mobilePanelTimerRef.current);
    if (!nextPanel && mobilePanel) {
      setMobilePanelClosing(true);
      mobilePanelTimerRef.current = window.setTimeout(() => {
        setMobilePanel("");
        setMobilePanelClosing(false);
        setMobilePanelOrigin("");
        setMobileInspectorSection("");
        mobilePanelTimerRef.current = null;
      }, 170);
      return;
    }
    setMobilePanelClosing(false);
    setMobilePanel(nextPanel);
  };
  const [introClosing, setIntroClosing] = useState(false);
  const {
    captionPlacement, captionPosition, captionSegments, captionSize, captionStyle,
    captionStylePresetId, captionStylePresets,
    captionsEnabled, script, selectedSegmentId, setCaptionPlacement,
    setCaptionPosition, setCaptionSegments, setCaptionSize, setCaptionStyle,
    setCaptionStylePresetId, setCaptionStylePresets,
    setCaptionsEnabled, setScript, setSelectedSegmentId,
  } = useCaptionState();
  const {
    audioSegments, audioSegmentsRef, favoriteVoiceIds, generatedVoiceEndRef, historyItems, musicBlob, musicDuration, musicName, musicSegments, musicStart,
    musicPeaks, musicUrl, musicVolume, recordedVoices, recordingElapsed, recordingState,
    selectedAudioSegmentId, selectedVoiceId, setAudioSegments, setFavoriteVoiceIds,
    setHistoryItems, setMusicBlob, setMusicDuration, setMusicName, setMusicPeaks, setMusicStart,
    setMusicSegments, setMusicUrl, setMusicVolume, setRecordedVoices, setRecordingElapsed,
    setRecordingState, setSelectedAudioSegmentId, setSelectedVoiceId, setSourceAudioBlob,
    setSourceAudioAssetId, setSourceAudioDuration, setSourceAudioLinked, setSourceAudioName, setSourceAudioPeaks, setSourceAudioStart,
    setSourceAudioUrl, setSourceAudioVolume, setSourceAudioSpatialEffect, setSourceAudioSpatialAmount, setSourceAudioAutoDuck, setSourceAudioFades, setSpeed, setTimelineHorizon, setVolume,
    sourceAudioAssetId, sourceAudioBlob, sourceAudioDuration, sourceAudioLinked, sourceAudioName, sourceAudioPeaks,
    sourceAudioStart, sourceAudioUrl, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioAutoDuck, sourceAudioFades, speed, timelineHorizon, volume,
  } = useAudioTrackState();
  const {
    fitMode, imageClipCount, imageDuration, imageMeta, imageName, imageSrc,
    selectedFilterId, selectedStickerId, selectedStickerSegmentId, selectedTransitionId,
    selectedVisualSegmentId, setFitMode, setImageClipCount, setImageDuration, setImageMeta,
    setImageName, setImageSrc, setSelectedFilterId, setSelectedStickerId,
    setSelectedStickerSegmentId, setSelectedTransitionId, setSelectedVisualSegmentId,
    setStickerSegments, setVisualSegments, setVisualType, stickerSegments, visualSegments,
    visualType, visualOverlaySegments, selectedVisualOverlayId,
    setVisualOverlaySegments, setSelectedVisualOverlayId,
  } = useVisualTrackState();
  const {
    activeTool, assetDragPreview, assetDropPosition, assetDropPulseTrack,
    assetDropTargetTrack, compactRail, currentTime, draggedAssetId, exporting, exportPhase,
    exportProgress, isDragging, isPlaying, mediaTab, progress, ratioId,
    selectedLibraryAssetId, selectedTrack, setActiveTool, setAssetDragPreview,
    setAssetDropPosition, setAssetDropPulseTrack, setAssetDropTargetTrack, setCompactRail,
    setCurrentTime, setDraggedAssetId, setExporting, setExportPhase, setExportProgress,
    setIsDragging, setIsPlaying, setMediaTab, setProgress, setRatioId,
    setSelectedLibraryAssetId, setSelectedTrack, setShowFileMenu, setShowRatioMenu,
    setShowSettings, setShowVoiceFilter, setSnapGuide, setStatus, setStatusText,
    rippleEditing, setRippleEditing, setTimelineClipDrag, setTimelineZoom, setTrackLocks, setTrackVisibility, setVoiceFilter,
    setVoiceTab, showFileMenu, showRatioMenu, showSettings, showVoiceFilter, snapGuide,
    status, statusText, timelineClipDrag, timelineZoom, trackLocks, trackVisibility,
    voiceFilter, voiceTab,
  } = useEditorUiState();
  const showToolInspector = () => {
    setInspectorFollowsTrack(false);
    setMobilePanelOrigin("");
    setMobileInspectorSection("");
  };
  const selectTrackForInspector = (track) => {
    setSelectedTrack(track);
    setInspectorFollowsTrack(Boolean(track));
    if (track !== selectedTrack) {
      setMobilePanelOrigin("");
      setMobileInspectorSection("");
    }
  };
  const inspectorTool = inspectorFollowsTrack
    ? (selectedTrack === "effects" ? "specialEffects" : "")
    : activeTool;
  const [exportError, setExportError] = useState(null);
  const [userAssets, setUserAssets] = useState([]);
  const [timelineMarkers, setTimelineMarkers] = useState([]);
  const [playheadRevealRequest, setPlayheadRevealRequest] = useState(null);
  const [templateDrafts, setTemplateDrafts] = useState({});
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const selectedTemplate = getTimelineTemplate(selectedTemplateId);
  const [visualReplacement, setVisualReplacement] = useState(null);
  const [effectClips, setEffectClips] = useState([]);
  const [selectedEffectClipId, setSelectedEffectClipId] = useState("");
  const faceAttachments=useFaceAttachmentAnalysis({clips:effectClips,segments:visualSegments,setClips:setEffectClips,currentTime});
  const timelineMarkerEnd = useMemo(() => timelineMarkers.reduce(
    (end, marker) => Math.max(end, marker.type === "range" ? marker.endTime : marker.time), 0,
  ), [timelineMarkers]);
  const { notify, toast } = useToast(2600, uiLanguage || "zh");
  const [previewVideoMediaTime, setPreviewVideoMediaTime] = useState(0);
  const [sourceAudioDragTargetLane, setSourceAudioDragTargetLane] = useState(null);
  const sourceVoiceColorOriginalRef = useRef(null);
  const [visionRecords, setVisionRecords] = useState({});
  const [depthRecords, setDepthRecords] = useState({});
  const [visionJob, setVisionJob] = useState({
    running: false,
    key: "",
    progress: 0,
    phase: "",
  });
  const [avatarPanelOpen, setAvatarPanelOpen] = useState(false);
  const [montageTemplate, setMontageTemplate] = useState(null);
  const [smartMode, setSmartMode] = useState(import.meta.env?.VITE_ANNA_EDITION === "true" ? "browser-captions" : "auto-edit");
  const [avatarJob, setAvatarJob] = useState({ running: false, progress: 0, phase: "" });
  const lastSaved = useAutosaveTimestamp([
    script, imageSrc, visualType, imageDuration, captionPlacement, selectedVoiceId, speed,
    volume, musicName, musicDuration, musicStart, musicVolume, sourceAudioName, sourceAudioDuration,
    sourceAudioStart, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioAutoDuck, sourceAudioFades, ratioId, fitMode, selectedFilterId, selectedStickerId,
    captionSegments, visualSegments, visualOverlaySegments, visionRecords, timelineZoom, timelineMarkers, effectClips,
  ]);

  const {
    assetDropPulseTimerRef, audioRef, audioSegmentRefs, audioUrlRef, autoRatioSourceKeyRef,
    avatarMotionCacheRef, avatarMotionWorkerRef, avatarRenderWorkerRef,
    currentTimeRef, draggedAssetIdRef,
    exportAbortControllerRef, exportStartRef, fileInputRef, imageUrlRefs, musicRef, musicUrlRef, pointerAssetDragRef,
    previewCanvasRef, previewShellRef, previewVideoRef, projectFileInputRef, sourceAudioRef,
    sourceAudioUrlRef, suppressAssetClickRef, suppressTimelineClipClickRef,
    timelineClipDragRef, timelineDurationRef, trackScrollRef, visionAbortControllerRef,
    visionJobGenerationRef, visionObjectUrlsRef, visualPlaybackFrameRef,
    visualPlaybackLastUpdateRef, visualPlaybackStartedAtRef, visualPlaybackStartTimeRef,
    voiceRecorderChunksRef, voiceRecorderRef, voiceRecorderStartedAtRef,
    voiceRecorderStreamRef, voiceRecorderTimerRef,
  } = useEditorRefs();
  const activeLanguage = uiLanguage || "zh";
  const aiMusic = useAiMusicGeneration({
    activeLanguage,
    imageUrlRefs,
    setActiveTool,
    setMediaTab,
    setSelectedLibraryAssetId,
    setUserAssets,
  });
  const { redo, undo, checkpoint: checkpointHistory, reset: resetProjectHistory, signature: historySignature } = useEditorHistory({
    ratioId, setRatioId,
    sourceAudioAutoDuck, setSourceAudioAutoDuck,
    autoRatioSourceKeyRef,
    effectClips, setEffectClips, timelineMarkers, setTimelineMarkers,
    audioSegments, captionPlacement, captionPosition, captionSegments, captionSize,
    captionStylePresetId, captionStylePresets, setCaptionStylePresetId, setCaptionStylePresets,
    captionStyle, captionsEnabled, currentTime, fitMode, imageClipCount, imageDuration,
    imageMeta, imageName, imageSrc, imageUrlRefs, musicBlob, musicDuration, musicName, musicSegments, musicStart,
    musicPeaks, musicUrl, musicUrlRef, musicVolume, notify, selectedAudioSegmentId,
    selectedFilterId, selectedSegmentId, selectedStickerId, selectedStickerSegmentId,
    selectedTrack, selectedTransitionId, selectedVisualSegmentId, script, setAudioSegments,
    setCaptionPlacement, setCaptionPosition, setCaptionSegments, setCaptionSize,
    setCaptionStyle, setCaptionsEnabled, setCurrentTime, setFitMode, setImageClipCount,
    setImageDuration, setImageMeta, setImageName, setImageSrc, setIsPlaying, setMusicBlob,
    setMusicDuration, setMusicName, setMusicPeaks, setMusicSegments, setMusicStart, setMusicUrl, setMusicVolume, setScript,
    setSelectedAudioSegmentId, setSelectedFilterId, setSelectedSegmentId,
    setSelectedStickerId, setSelectedStickerSegmentId, setSelectedTrack,
    setSelectedTransitionId, setSelectedVisualSegmentId, setSourceAudioBlob,
    setSourceAudioAssetId, setSourceAudioDuration, setSourceAudioLinked, setSourceAudioName, setSourceAudioPeaks, setSourceAudioStart,
    setSourceAudioUrl, setSourceAudioVolume, setSourceAudioFades, setStickerSegments, setTimelineHorizon,
    setTrackLocks, setTrackVisibility, setUserAssets, setVisualSegments, setVisualType,
    sourceAudioAssetId, sourceAudioBlob, sourceAudioDuration, sourceAudioLinked, sourceAudioName, sourceAudioPeaks,
    sourceAudioStart, sourceAudioUrl, sourceAudioUrlRef, sourceAudioVolume, sourceAudioFades, stickerSegments,
    timelineHorizon, trackLocks, trackVisibility, userAssets, visualSegments, visualType,
    visualOverlaySegments, selectedVisualOverlayId, setVisualOverlaySegments, setSelectedVisualOverlayId,
  });
  const t = useMemo(() => createTranslator(activeLanguage), [activeLanguage]);
  const {
    addVoiceProfile, removeVoiceProfile, selectedVoiceProfileId, setSelectedVoiceProfileId,
    toggleVoiceProfileFavorite, voiceProfiles,
  } = useVoiceProfiles({ favoriteVoiceIds, setFavoriteVoiceIds, notify, t });
  const selectedVoiceProfile = voiceProfiles.find((profile) => profile.id === selectedVoiceProfileId) ?? null;
  const handleCancelExport = () => {
    clipExportBatchRef.current?.abort();
    const controller = exportAbortControllerRef.current;
    if (!controller || controller.signal.aborted) return;
    setExportPhase(t("exportCanceling"));
    controller.abort();
  };
  const trOption = (name, option) => {
    if (option?.kind === "stickerCategory") {
      return activeLanguage !== "zh" && option.nameEn ? option.nameEn : name;
    }

    return activeLanguage !== "zh" && option?.nameEn ? option.nameEn : translateOptionName(activeLanguage, name);
  };
  const shouldShowLanguageIntro = !uiLanguage;
  const requestFirstVisualGuide = () => {
    const isMobile = window.matchMedia?.(FIRST_VISUAL_GUIDE_MOBILE_QUERY).matches ?? false;
    if (!canShowFirstVisualGuide({
      isMobile,
      hasSeen: hasSeenFirstVisualGuide(),
      shownThisSession: firstVisualGuideShownRef.current,
    })) return;
    firstVisualGuideShownRef.current = true;
    setShowFirstVisualGuide(true);
  };

  const linkedSourceAudioSegments = useMemo(
    () => sourceAudioLinked && sourceAudioBlob
      ? getLinkedSourceAudioSegments(visualSegments, sourceAudioAssetId, sourceAudioDuration)
      : [],
    [sourceAudioAssetId, sourceAudioBlob, sourceAudioDuration, sourceAudioLinked, visualSegments],
  );
  const sourceAudioTimelineEnd = sourceAudioLinked && linkedSourceAudioSegments.length
    ? getLinkedSourceAudioEnd(linkedSourceAudioSegments)
    : sourceAudioStart + sourceAudioDuration;
  const musicTimelineEnd = musicSegments.length
    ? musicSegments.reduce((end, segment) => Math.max(end, segment.start + segment.duration), 0)
    : musicStart + musicDuration;

  const rippleTimelineAfter = (boundary, delta) => applyTimelineRipple({
    effectClips, setEffectClips, rippleEditing, audioSegments, captionSegments, musicBlob, musicSegments, musicStart,
    sourceAudioBlob, sourceAudioLinked, sourceAudioStart, stickerSegments, trackLocks,
    visualOverlaySegments, setAudioSegments, setCaptionSegments, setMusicSegments,
    setMusicStart, setSourceAudioStart, setStickerSegments, setVisualOverlaySegments,
  }, boundary, delta);

  const {
    activePreviewFilter, audioBlob, audioDuration, audioUrl, canPreview, captionDuration,
    captionTargetDuration, captionTimeline, currentCaption, currentCaptions, currentCaptionSegment,
    currentSegmentIndex, currentStickerSegment, currentStickerSegmentIndex,
    currentVisualRange, currentVisualSegment, currentVisualSegmentIndex, estimatedDuration,
    focusedSegmentIndex, getStickerDragAsset, peaks, previewSticker, previewStickers, previewVisualOverlays, previewTransition,
    previewVisionBaseAnalysis, previewVisionKey, previewVisionRecord, previewVisualLocalTime,
    previewVisualRange, previewVisualSegment, previewVisualSegmentIndex,
    previewVisualSourceTime, previewVisualSrc, previewVisualType, ratio, segments,
    selectedAudioSegment, selectedCaptionSegment, selectedFilter, selectedSegmentIndex,
    selectedSticker, selectedStickerSegmentIndex, selectedVisualSegmentIndex, selectedVoice,
    stickerDuration, timelineDuration, visualTimeline, voiceTrackDuration,
  } = useTimelineModel({
    effectClips, timelineMarkers,
    audioSegments, captionSegments, currentTime, imageDuration, imageSrc, musicBlob,
    musicDuration, musicTimelineEnd, musicUrl, ratioId, script, selectedAudioSegmentId, selectedFilterId,
    selectedSegmentId, selectedStickerId, selectedStickerSegmentId,
    selectedVisualSegmentId, selectedVoiceId, sourceAudioBlob, sourceAudioDuration,
    sourceAudioTimelineEnd,
    sourceAudioStart, sourceAudioUrl, stickerSegments, timelineDurationRef, timelineHorizon,
    timelineZoom,
    trackVisibility, visionRecords, visualSegments, visualType, visualOverlaySegments,
  });
  const previewPlaybackSrc = useVideoProxySource(previewVisualSegment, previewVisualSrc, isPlaying || exporting);
  // Alternate two native players at cuts. Adjacent splits of one continuous
  // source stay on the same player, and each retired player warms the next cut.
  const primaryPreviewKeys = useMemo(() => {
    const keys = new Map();
    let previous;
    let slot = 1;
    for (const segment of visualSegments) {
      const continuous = segment.type === "video" && previous?.type === "video" && previous.src === segment.src
        && Math.abs(getVisualSourceTime(previous, previous.duration) - getVisualSourceTime(segment, 0)) < 0.002;
      if (!continuous) slot = 1 - slot;
      keys.set(segment.id, slot);
      previous = segment;
    }
    return keys;
  }, [visualSegments]);
  const nextPreviewSegment = previewVisualSegmentIndex >= 0 ? visualSegments[previewVisualSegmentIndex + 1] : null;
  const currentPreviewKey = primaryPreviewKeys.get(previewVisualSegment?.id);
  const nextPreviewKey = primaryPreviewKeys.get(nextPreviewSegment?.id);
  const nextPreviewVideo = nextPreviewKey !== currentPreviewKey && nextPreviewSegment?.type === "video"
    && !nextPreviewSegment.preparing ? nextPreviewSegment : null;
  const previewProxyAssets = useMemo(() => [...userAssets, ...visualSegments, ...visualOverlaySegments],
    [userAssets, visualSegments, visualOverlaySegments]);
  const overlayPreviewQueue = useMemo(() => visualOverlaySegments
    .filter((item) => item.type === "video" && item.src && !item.hidden && !item.preparing)
    .sort((a, b) => a.start - b.start), [visualOverlaySegments]);

  const previousTimelineContentDurationRef = useRef(estimatedDuration);
  useEffect(() => {
    const previousDuration = previousTimelineContentDurationRef.current;
    const becameNonEmpty = previousDuration <= 0 && estimatedDuration > 0;
    const becameEmpty = previousDuration > 0 && estimatedDuration <= 0;

    if (becameNonEmpty) {
      if (timelineImportRestoreRef.current) timelineImportRestoreRef.current = false;
      else setTimelineZoom(getTimelineInitialContentZoom(estimatedDuration));
      if (trackScrollRef.current) trackScrollRef.current.scrollLeft = 0;
    } else if (becameEmpty) {
      timelineImportRestoreRef.current = false;
      setTimelineHorizon(10);
      setTimelineZoom(getTimelineInitialContentZoom(0));
      setCurrentTime(0);
      if (trackScrollRef.current) trackScrollRef.current.scrollLeft = 0;
    }

    previousTimelineContentDurationRef.current = estimatedDuration;
  }, [estimatedDuration, setCurrentTime, setTimelineHorizon, setTimelineZoom, trackScrollRef]);
  const previewFrameSize = usePreviewFrameSize(previewShellRef, ratio, compactRail);
  const selectedVisualSegment = visualSegments[selectedVisualSegmentIndex] ?? previewVisualSegment ?? null;
  const selectedVisualOverlay = visualOverlaySegments.find((item) => item.id === selectedVisualOverlayId) ?? null;
  const selectedEffectSegment = selectedTrack === "overlay" && selectedVisualOverlay
    ? selectedVisualOverlay
    : selectedVisualSegment;
  const effectVisionKey = getVisionKey(selectedEffectSegment);
  const effectVisionRecord = effectVisionKey ? visionRecords[effectVisionKey] ?? null : null;
  const effectAnalysis = effectVisionRecord?.analysis ?? null;
  const effectRunning = visionJob.running && visionJob.key === effectVisionKey;
  const effectProgress = visionJob.key === effectVisionKey ? visionJob.progress : (effectAnalysis?.complete ? 100 : 0);
  const effectPhase = visionJob.key === effectVisionKey ? visionJob.phase : "";
  const selectedVisualRange = visualTimeline[selectedVisualSegmentIndex] ?? previewVisualRange;
  const previewReferenceSegment = previewFrameReference?.track === "image"
    ? visualSegments.find(item => item.id === previewFrameReference.id)
    : visualOverlaySegments.find(item => item.id === previewFrameReference?.id);
  const previewReferenceStart = previewFrameReference?.track === "image"
    ? visualTimeline.find(item => item.id === previewReferenceSegment?.id)?.start : previewReferenceSegment?.start;
  const validPreviewFrameReference = previewReferenceSegment && previewFrameReference.fingerprint === previewTimingFingerprint(previewReferenceSegment, previewReferenceStart)
    ? previewFrameReference : null;

  const [visualAnimationPreview, setVisualAnimationPreview] = useState(null);
  const [visualCanvasEditMode, setVisualCanvasEditMode] = useState("transform");
  useEffect(() => {
    if (!isCompactViewport || mobilePanel !== "inspector" || !mobileInspectorSection) return;
    if (!["visual-clip", "overlay-clip"].includes(mobilePanelOrigin)) return;
    const segment = mobilePanelOrigin === "overlay-clip" ? selectedVisualOverlay : selectedVisualSegment;
    if (!segment) return;
    const isVector = segment.kind === "vector"
      || Boolean(segment.vectorBody)
      || String(segment.assetId || "").startsWith("vector-");
    const supportedSections = getVisualPropertyTabIds({
      isVector,
      isVideo: segment.type === "video",
      isOverlay: mobilePanelOrigin === "overlay-clip",
      hasVectorEditor: isVector,
      isMobile: true,
    });
    if (segment.type === "video") supportedSections.push("audio", "spatial");
    if (mobileInspectorSection !== "effects" && !supportedSections.includes(mobileInspectorSection)) setMobileInspectorSection(supportedSections[0] || "transform");
  }, [
    isCompactViewport,
    mobileInspectorSection,
    mobilePanel,
    mobilePanelOrigin,
    selectedVisualOverlay,
    selectedVisualSegment,
  ]);
  useEffect(() => {
    const updatePreviewVisualFocus = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(".preview-frame")) return;
      const clip = target?.closest('[data-timeline-segment-track="image"], [data-timeline-segment-track="overlay"]');
      setPreviewVisualFocus(clip ? `timeline:${clip.dataset.timelineSegmentId}` : "");
    };
    document.addEventListener("pointerdown", updatePreviewVisualFocus, true);
    return () => document.removeEventListener("pointerdown", updatePreviewVisualFocus, true);
  }, []);
  const visualLocalTime = Math.max(0, Math.min(
    selectedVisualSegment?.duration ?? 0,
    currentTime - (selectedVisualRange?.start ?? 0),
  ));
  const updateSelectedVisualEffects = (change) => {
    if (!selectedVisualSegment?.id || trackLocks.image) return notify("请先选择未锁定的 Visuals 片段");
    setVisualSegments((items) => {
      const nextItems = items.map((item) => {
      if (item.id !== selectedVisualSegment.id) return item;
      if (Number.isFinite(change.playbackRate) && item.type === "video") return updateVisualSegmentPlaybackRate(item, change.playbackRate);
      if (change.speedCurve && item.type === "video") return updateVisualSegmentSpeedCurve(item, change.speedCurve);
      if (change.baseTransform) return {
        ...item,
        baseTransform: normalizeVisualTransform({ ...item.baseTransform, ...change.baseTransform }),
      };
      if (change.keyframe) return { ...item, keyframes: upsertVisualKeyframe(item.keyframes, change.keyframe.time, change.keyframe) };
      if (change.propertyKeyframe) return { ...item, keyframes: upsertVisualPropertyKeyframe(item.keyframes, change.propertyKeyframe.time, change.propertyKeyframe.key, change.propertyKeyframe.value) };
      if (change.removePropertyKeyframe) return { ...item, keyframes: removeVisualPropertyKeyframe(item.keyframes, change.removePropertyKeyframe.time, change.removePropertyKeyframe.key) };
      if (Number.isFinite(change.removeKeyframeAt)) return { ...item, keyframes: (item.keyframes ?? []).filter((frame) => Math.abs(frame.time - change.removeKeyframeAt) > 0.04) };
      if (change.mask) return { ...item, mask: change.mask };
      if (change.animation) return { ...item, animation: change.animation };
      if (typeof change.filterId === "string") return { ...item, filterId: change.filterId };
      if (change.colorGrade) return { ...item, colorGrade: change.colorGrade };
      if (change.subjectEffect) return { ...item, subjectEffect: normalizeSubjectEffect(change.subjectEffect) };
      if (change.beatShake) return { ...item, beatShake: normalizeBeatShake(change.beatShake) };
      if (change.glitch) return { ...item, glitch: normalizeGlitch(change.glitch) };
      if (change.driftingHalo) return { ...item, driftingHalo: normalizeDriftingHalo(change.driftingHalo) };
      if (change.clickRipple) return { ...item, clickRipple: normalizeClickRippleEffect(change.clickRipple) };
      if (change.cinematicDepth) return { ...item, cinematicDepth: normalizeCinematicDepth(change.cinematicDepth) };
      if (change.photoParallax) return { ...item, photoParallax: normalizePhotoParallax(change.photoParallax) };
      if (change.vectorPatch && (item.kind === "vector" || item.vectorBody)) return { ...item, ...change.vectorPatch };
      if (typeof change.enhancementEnabled === "boolean" && item.enhancement) {
        if (["remaster-drunet-full", "nanovsr-644k", "detail-enhancement", "smart-denoise-drunet"].includes(item.enhancement.mode)) {
          const source = change.enhancementEnabled ? item.enhancement.processed : item.enhancement.original;
          if (!source?.src) return item;
          return {
            ...item,
            src: source.src,
            blob: source.blob,
            width: source.width,
            height: source.height,
            sourceStart: source.sourceStart,
            sourceDuration: source.sourceDuration,
            trackFrames: source.trackFrames ?? [],
            enhancement: { ...item.enhancement, enabled: change.enhancementEnabled },
          };
        }
        if (item.enhancement.previewUrl) return { ...item, enhancement: { ...item.enhancement, enabled: change.enhancementEnabled } };
      }
      if (typeof change.repairEnabled === "boolean" && item.repair) {
        const source = change.repairEnabled ? item.repair.processed : item.repair.original;
        if (!source?.src) return item;
        return {
          ...item,
          src: source.src,
          blob: source.blob,
          width: source.width,
          height: source.height,
          sourceStart: source.sourceStart,
          sourceDuration: source.sourceDuration,
          trackFrames: source.trackFrames ?? [],
          repair: { ...item.repair, enabled: change.repairEnabled },
        };
      }
      return item;
      });
      if (Number.isFinite(change.playbackRate) || change.speedCurve) {
        const nextSegment = nextItems.find((item) => item.id === selectedVisualSegment.id);
        const nextDuration = getVisualSegmentsTotal(nextItems);
        setImageDuration(nextDuration);
        setImageClipCount(getImageThumbnailCount(nextDuration));
        const previousSourceStart = Math.max(0, Number(selectedVisualSegment.sourceStart) || 0);
        const previousSourceDuration = Math.max(0.1, Number(selectedVisualSegment.sourceDuration)
          || (Number(selectedVisualSegment.duration) || 0.1) * (Number(selectedVisualSegment.playbackRate) || 1));
        const sourceProgress = Math.max(0, Math.min(
          1,
          (getVisualSourceTime(selectedVisualSegment, visualLocalTime) - previousSourceStart) / previousSourceDuration,
        ));
        const nextLocalTime = nextSegment?.speedCurve?.enabled
          ? getVisualSpeedCurveTimelineProgress(nextSegment.speedCurve, sourceProgress) * (nextSegment.duration || 0)
          : sourceProgress * (nextSegment?.duration || 0);
        setCurrentTime(() => Math.max(
          selectedVisualRange?.start ?? 0,
          Math.min(
            (selectedVisualRange?.start ?? 0) + (nextSegment?.duration ?? 0),
            (selectedVisualRange?.start ?? 0) + nextLocalTime,
          ),
        ));
      }
      return nextItems;
    });
  };
  const updateSelectedSubjectEffect = (nextEffect) => {
    if (!selectedEffectSegment?.id) return void notify(t("effectSelectClip"));
    const effect = normalizeSubjectEffect(nextEffect);
    if (selectedTrack === "overlay" && selectedVisualOverlay) {
      if (trackLocks.overlay) return void notify(t("effectClipLocked"));
      setVisualOverlaySegments((items) => items.map((item) => item.id === selectedVisualOverlay.id
        ? { ...item, subjectEffect: effect }
        : item));
      return;
    }
    updateSelectedVisualEffects({ subjectEffect: effect });
  };
  const removeSelectedSubjectEffect = () => {
    updateSelectedSubjectEffect(DEFAULT_SUBJECT_EFFECT);
    notify(t("effectRemoved"));
  };
  const updateSelectedClickRipple = (nextEffect) => {
    if (!selectedEffectSegment?.id) return void notify(t("effectSelectClip"));
    const clickRipple = normalizeClickRippleEffect(nextEffect);
    if (selectedTrack === "overlay" && selectedVisualOverlay) {
      if (trackLocks.overlay) return void notify(t("effectClipLocked"));
      setVisualOverlaySegments((items) => items.map((item) => item.id === selectedVisualOverlay.id
        ? { ...item, clickRipple }
        : item));
      return;
    }
    updateSelectedVisualEffects({ clickRipple });
  };
  const updateSelectedDriftingHalo = (nextEffect) => {
    if (!selectedEffectSegment?.id) return void notify(t("effectSelectClip"));
    const driftingHalo = normalizeDriftingHalo(nextEffect);
    if (selectedTrack === "overlay" && selectedVisualOverlay) {
      if (trackLocks.overlay) return void notify(t("effectClipLocked"));
      setVisualOverlaySegments((items) => items.map((item) => item.id === selectedVisualOverlay.id
        ? { ...item, driftingHalo }
        : item));
      return;
    }
    updateSelectedVisualEffects({ driftingHalo });
  };
  const updateSelectedGlitch = (nextEffect) => {
    if (!selectedEffectSegment?.id) return void notify(t("effectSelectClip"));
    const glitch = normalizeGlitch(nextEffect);
    if (selectedTrack === "overlay" && selectedVisualOverlay) {
      if (trackLocks.overlay) return void notify(t("effectClipLocked"));
      setVisualOverlaySegments((items) => items.map((item) => item.id === selectedVisualOverlay.id
        ? { ...item, glitch }
        : item));
      return;
    }
    updateSelectedVisualEffects({ glitch });
  };
  const updateSelectedBeatShake = (nextEffect) => {
    if (!selectedEffectSegment?.id) return void notify(t("effectSelectClip"));
    const beatShake = normalizeBeatShake(nextEffect);
    if (selectedTrack === "overlay" && selectedVisualOverlay) {
      if (trackLocks.overlay) return void notify(t("effectClipLocked"));
      setVisualOverlaySegments((items) => items.map((item) => item.id === selectedVisualOverlay.id
        ? { ...item, beatShake }
        : item));
      return;
    }
    updateSelectedVisualEffects({ beatShake });
  };
  const miganRepair = useMiganRepair({
    selectedSegment: selectedVisualSegment,
    imageUrlRefs,
    setVisualSegments,
    setUserAssets,
    notify,
    t,
  });
  const hdRestoration = useDetailRestoration({
    selectedSegment: selectedVisualSegment,
    imageUrlRefs,
    setVisualSegments,
    setUserAssets,
    notify,
    t,
  });
  const smartDenoise = useSmartDenoise({
    selectedSegment: selectedVisualSegment,
    imageUrlRefs,
    setVisualSegments,
    setUserAssets,
    notify,
    t,
  });
  const smartFrame = useSmartFrame({
    selectedSegment: selectedVisualSegment,
    ratioId,
    setRatioId,
    setVisualSegments,
    trackLocked: Boolean(trackLocks.image),
    notify, t,
  });
  const exportElapsedSeconds = useExportElapsed(exporting, exportStartRef);
  const {
    effectiveCaptionPlacement, previewSmartCropRect, previewVisionAnalysis,
    previewVisionMaskUrl, previewVisionOptions,
    previewSmartBackgroundPosition, previewVisualObjectFit, previewVisualObjectPosition,
    previewVisualRenderSrc,
  } = usePreviewModel({
    captionPlacement, captionSize, captionStyle, currentCaption, fitMode, previewFrameSize,
    previewVideoMediaTime, previewVisionBaseAnalysis, previewVisionRecord,
    previewVisualSourceTime, previewVisualSrc, previewVisualType, ratio,
    previewVisualSegment, previewSmartFrameOverride: previewVisualSegment?.id === smartFrame.segment?.id ? smartFrame.previewOverride : undefined,
  });

  const { builtInAssets, filteredVoices, libraryType, libraryQuery, setLibraryQuery,
    selectLibraryType, libraryStatus, libraryError, retryLibrary, libraryProvider, assetDownloadStates, prefetchLibraryAsset } = useEditorCatalog(voiceFilter, activeLanguage);
  const generationPlugins = useGenerationPlugins({
    imageUrlRefs,
    notify,
    setActiveTool,
    setMediaTab,
    setSelectedLibraryAssetId,
    setUserAssets,
  });
  const handleGeneratedVector = (asset) => {
    setUserAssets((current) => [asset, ...current]);
    setSelectedLibraryAssetId(asset.id);
    setMediaTab("mine");
  };
  const depthReplacementLocksRef = useRef(trackLocks);
  useEffect(() => { depthReplacementLocksRef.current = trackLocks; }, [trackLocks]);
  const handleDepthMapAssetReady = (assetDraft, { sourceSegment } = {}) => {
    const id = crypto.randomUUID();
    const src = URL.createObjectURL(assetDraft.blob);
    imageUrlRefs.current.add(src);
    const asset = { ...assetDraft, id, src };
    setUserAssets((current) => [asset, ...current]);
    setSelectedLibraryAssetId(id);
    setActiveTool("media");
    setMediaTab("mine");
    if (sourceSegment) {
      const replace = (items) => items.map((item) => {
        // Never resurrect a deleted clip or overwrite a changed source range.
        if (item.id !== sourceSegment.id || item.src !== sourceSegment.src ||
            item.duration !== sourceSegment.duration || item.sourceStart !== sourceSegment.sourceStart ||
            item.sourceDuration !== sourceSegment.sourceDuration ||
            item.playbackRate !== sourceSegment.playbackRate ||
            JSON.stringify(item.speedCurve) !== JSON.stringify(sourceSegment.speedCurve)) return item;
        return {
          ...item, ...getVisualAssetPayload(asset), duration: item.duration,
          speedCurve: undefined, cinematicDepth: undefined, photoParallax: undefined,
          subjectEffect: undefined, repair: undefined, enhancement: undefined,
          volume: item.volume ?? 1, spatialEffect: item.spatialEffect, spatialAmount: item.spatialAmount,
          sourceAudioDisabled: item.sourceAudioDisabled === true, audioSeparated: item.audioSeparated === true,
          sourceAudioOriginAssetId: item.sourceAudioOriginAssetId || item.assetId,
          sourceAudioTiming: item.sourceAudioTiming || (Number.isFinite(item.sourceAudioOffset) || item.audioSeparated
            ? { sourceStart: item.sourceStart, sourceDuration: item.sourceDuration,
              playbackRate: item.playbackRate, speedCurve: item.speedCurve } : undefined),
          depthMapSourceAssetId: sourceSegment.assetId || "",
        };
      });
      if (!depthReplacementLocksRef.current.image) setVisualSegments(replace);
      // A picture-in-picture analysis replaces its own lane, never the main sequence.
      if (!depthReplacementLocksRef.current.overlay) setVisualOverlaySegments(replace);
      setIsPlaying(false);
    }
    return asset;
  };
  const handleOpticalFlowAssetReady = (assetDraft) => {
    const id = crypto.randomUUID();
    const src = URL.createObjectURL(assetDraft.blob);
    imageUrlRefs.current.add(src);
    const asset = { id, src, ...assetDraft };
    setUserAssets((current) => [asset, ...current]);
    setSelectedLibraryAssetId(id);
    setActiveTool("media");
    setMediaTab("mine");
    notify(t("effectFlowAddedToAssets"));
    return asset;
  };

  const {
    canDropAssetOnTrack, findAssetById, getActiveDraggedAsset, getDraggedAsset,
    getTimelineDropPercent, resolveAudioDrop, handleAssetClick, handleAssetDragEnd, handleAssetDragStart,
    confirmStickerSelection, handleAssetPointerDown, handleStickerClick, handleTrackAssetDragLeave,
    handleTrackAssetDragOver, triggerAssetDropPulse,
  } = createAssetDragControls({
    addStickerAssetToTimeline: (...args) => addStickerAssetToTimeline(...args), applyAssetToTrack: (...args) => applyAssetToTrack(...args), assetDropPulseTimerRef, builtInAssets, currentTime, currentTimeRef, draggedAssetId,
    draggedAssetIdRef, getStickerDragAsset, notify, pointerAssetDragRef, prefetchAsset: prefetchLibraryAsset,
    setAssetDragPreview, setAssetDropPosition, setAssetDropPulseTrack,
    setAssetDropTargetTrack, setDraggedAssetId, setSelectedLibraryAssetId,
    setSelectedStickerId, setSelectedStickerSegmentId, suppressAssetClickRef,
    t, timelineDuration, timelineDurationRef, trackLocks, trackVisibility, trackScrollRef, userAssets, visualSegments,
    audioSegments, captionSegments, captionTargetDuration, effectClips, musicDuration, musicSegments, musicStart, setSnapGuide,
    linkedSourceAudioSegments, sourceAudioDuration, sourceAudioLinked, sourceAudioStart, stickerSegments, timelineMarkers, visualOverlaySegments,
  });

  const analyzeCurrentVisual = useVisionAnalysis({
    activeTool,
    notify, previewVideoRef, previewVisionKey, previewVisualSegment, previewVisualSrc,
    previewVisualType, previewVisualRange, setCurrentTime, setPreviewVideoMediaTime,
    setVisionJob, setVisionRecords, visionAbortControllerRef,
    t, visionJob, visionJobGenerationRef, visionObjectUrlsRef,
  });
  const analyzeEffectVisual = useVisionAnalysis({
    activeTool: "effects",
    notify,
    previewVideoRef,
    previewVisionKey: effectVisionKey,
    previewVisualSegment: selectedEffectSegment,
    previewVisualSrc: selectedEffectSegment?.src || "",
    previewVisualType: selectedEffectSegment?.type || "image",
    previewVisualRange: selectedTrack === "overlay" && selectedVisualOverlay
      ? {
          start: selectedVisualOverlay.start || 0,
          end: (selectedVisualOverlay.start || 0) + (selectedVisualOverlay.duration || 0),
        }
      : selectedVisualRange,
    setCurrentTime,
    setPreviewVideoMediaTime,
    setVisionJob,
    setVisionRecords,
    t,
    visionAbortControllerRef,
    visionJob,
    visionJobGenerationRef,
    visionObjectUrlsRef,
  });

  const {
    removeVisionRecordsForAsset, setFitModeFromUser,
  } = createVisionControls({
    imageName, notify, previewVisionAnalysis, previewVisionBaseAnalysis, previewVisionKey,
    previewVisionOptions, previewVisionRecord, previewVisualSegment, previewVisualType,
    setFitMode, setVisionJob, setVisionRecords, visionAbortControllerRef,
    visionJob, visionJobGenerationRef, visionObjectUrlsRef,
  });

  const {
    alignAudioCaptions, alignCaptionToAudio, commitCaptionSegments, deleteCaptionSegment, handleCaptionPositionChange,
    linkAllCaptionAudio, linkAudioToCaption, linkCaptionAudio,
    startCaptionDrag, syncCaptionPositions, toggleCaptionSegmentHidden,
    unlinkAllCaptionAudio, unlinkAudioCaptions, unlinkCaptionAudio, updateCaptionSegmentText, updateScript,
  } = createCaptionEditingActions({
    audioSegments, captionPlacement, captionSegments, captionStyle, currentCaptionSegment, focusedSegmentIndex,
    notify, previewCanvasRef, previewVisionKey, previewVisionRecord, script,
    selectedSegmentId, setCaptionPlacement, setCaptionPosition, setCaptionSegments,
    setScript, setSelectedSegmentId, setSelectedTrack: selectTrackForInspector,
    setVisionRecords, t, trackLocks,
  });
  const captionVisualTarget = selectedCaptionSegment && getVisualSegmentTimeline(visualSegments).find(range => selectedCaptionSegment.start >= range.start - 0.000001 && selectedCaptionSegment.end <= range.end + 0.000001);
  const toggleCaptionVisualLink = () => {
    if (!selectedCaptionSegment || trackLocks.caption) return;
    const id=selectedCaptionSegment.id, owner=captionVisualTarget?.id;
    if (!selectedCaptionSegment.visualSegmentId && !owner) return;
    setCaptionSegments(items=>items.map(item=>{
      if(item.id!==id)return item;
      const {visualSegmentId:previous,...rest}=item;
      return previous ? rest : {...item,visualSegmentId:owner};
    }));
  };
  const makeTimedVisualAssociation = (segment, setter, locked) => {
    if (!segment) return null;
    const owner=getVisualSegmentTimeline(visualSegments).find(range=>segment.start>=range.start-0.000001 && segment.start+segment.duration<=range.end+0.000001);
    return {linked:Boolean(segment.visualSegmentId),disabled:Boolean(locked||(!segment.visualSegmentId&&!owner)),toggle:()=>{
      if(locked||(!segment.visualSegmentId&&!owner))return;
      setter(current=>current.map(item=>{if(item.id!==segment.id)return item;const {visualSegmentId:previous,...rest}=item;return previous?rest:{...item,visualSegmentId:owner.id};}));
    }};
  };
  const audioVisualAssociation = selectedTrack === "audio" ? makeTimedVisualAssociation(selectedAudioSegment,setAudioSegments,isTimedSegmentLaneLocked(audioSegments,selectedAudioSegment?.id,trackLocks)) : null;
  const importCaptionSegments = (importedSegments, mode, skipped = 0) => {
    const nextSegments = mode === "append"
      ? appendImportedCaptions(captionSegments, importedSegments)
      : importedSegments;
    const selectedIndex = nextSegments.findIndex((segment) => segment.id === importedSegments[0]?.id);
    commitCaptionSegments(
      nextSegments,
      t("srtImportComplete").replace("{count}", importedSegments.length).replace("{skipped}", skipped),
      Math.max(0, selectedIndex),
    );
    setCaptionsEnabled(true);
    setTrackVisibility((current) => ({ ...current, caption: true }));
  };
  const autoEdit = useAutoEdit({
    language: activeLanguage, visualSegments, captionSegments, commitCaptionSegments, setCaptionsEnabled,
    setTrackVisibility, setSelectedSegmentId, setSelectedTrack, notify, t,
  });
  const {
    clearAudioTrack, clearMusicTrack, clearSourceAudioTrack, commitAudio, commitAudioBatch,
    replaceAudio, replaceMusic, replaceSourceAudio,
  } = createAudioTrackActions({
    audioBlob, audioDuration, audioSegmentRefs, audioSegments, audioSegmentsRef, captionDuration, generatedVoiceEndRef,
    currentTimeRef, imageDuration, imageSrc, musicBlob, musicDuration, musicRef,
    musicUrlRef, notify, script, selectedVoice, selectedVoiceId, setActiveTool,
    setAudioSegments, setCaptionSegments, setCurrentTime, setHistoryItems,
    setIsPlaying, setMusicBlob, setMusicDuration, setMusicName, setMusicPeaks, setMusicSegments,
    setMusicStart, setMusicUrl, setProgress, setSelectedAudioSegmentId, setSelectedMusicSegmentId, setSelectedSegmentId,
    setSelectedTrack, setSourceAudioAssetId, setSourceAudioBlob, setSourceAudioDuration, setSourceAudioLinked, setSourceAudioName,
    setSourceAudioPeaks, setSourceAudioStart, setSourceAudioUrl, setSourceAudioVolume, setSourceAudioSpatialEffect, setSourceAudioSpatialAmount, setSourceAudioAutoDuck, setSourceAudioFades,
    setStatus, setStatusText, setTimelineHorizon, sourceAudioBlob, sourceAudioDuration,
    sourceAudioAssetId, sourceAudioRef, sourceAudioStart, sourceAudioUrlRef, t,
  });
  const moveSourceAudioToAudioLane = ({ segmentId = "source-audio", start = 0, lane = 0, processingPatch = null } = {}) => {
    if (trackLocks.source || trackLocks.audio || trackLocks[`audio-${lane}`] || trackLocks.image) return false;
    if (!(sourceAudioBlob instanceof Blob)) return false;
    const linkedPiece = sourceAudioLinked && segmentId !== "source-audio"
      ? linkedSourceAudioSegments.find((segment) => segment.id === segmentId) ?? null
      : null;
    const playbackRate = Math.max(0.25, Math.min(4, Number(linkedPiece?.playbackRate) || 1));
    const duration = Math.max(0, Number(linkedPiece?.duration ?? sourceAudioDuration) || 0);
    if (!(duration > 0)) return false;

    const nextId = crypto.randomUUID();
    const nextUrl = URL.createObjectURL(sourceAudioBlob);
    const sourceStart = Math.max(0, Number(linkedPiece?.sourceStart) || 0);
    const sourceDuration = Math.max(
      0,
      Number(linkedPiece?.sourceDuration) || Math.min(sourceAudioDuration - sourceStart, duration * playbackRate),
    );
    let nextSegment = {
      id: nextId,
      blob: sourceAudioBlob,
      url: nextUrl,
      start: Math.max(0, Number(start) || 0),
      duration,
      sourceStart,
      sourceDuration,
      playbackRate,
      peaks: linkedPiece
        ? sliceSourceAudioPeaks(sourceAudioPeaks, linkedPiece, sourceAudioDuration)
        : sourceAudioPeaks,
      volume: linkedPiece?.volume ?? sourceAudioVolume,
      autoDuck: linkedPiece?.autoDuck ?? sourceAudioAutoDuck,
      ...(linkedPiece?.speedCurve ? { speedCurve: linkedPiece.speedCurve } : {}),
      fadeIn: (linkedPiece || sourceAudioFades).fadeIn ?? 0,
      fadeOut: (linkedPiece || sourceAudioFades).fadeOut ?? 0,
      reversed: false,
      spatialEffect: sourceAudioSpatialEffect,
      spatialAmount: sourceAudioSpatialAmount,
      lane: Math.max(0, Number(lane) || 0),
      name: sourceAudioName || t("sourceTrack"),
      sourceKind: "video-source",
      assetId: linkedPiece?.assetId || sourceAudioAssetId || "",
      sourceVisualSegmentId: linkedPiece?.id || "",
      sourceAudioWasLinked: Boolean(linkedPiece),
      ...(linkedPiece && Math.abs((Number(start) || 0) - linkedPiece.start) < 0.000001 ? { visualSegmentId: linkedPiece.id } : {}),
    };

    if (processingPatch) {
      nextSegment = applyProcessedSourceMedia(nextSegment, processingPatch);
      if (!nextSegment) { URL.revokeObjectURL(nextUrl); return false; }
      URL.revokeObjectURL(nextUrl);
      if (linkedPiece) nextSegment.visualSegmentId = linkedPiece.id;
    }
    imageUrlRefs.current.add(nextSegment.url);

    const hasExplicitSourceMappings = visualSegments.some((segment) => (
      segment.type === "video" && Number.isFinite(segment.sourceAudioOffset)
    ));
    const nextVisualSegments = visualSegments.map((segment) => {
      if (segment.type !== "video") return segment;
      const matchesPiece = linkedPiece
        ? segment.id === linkedPiece.id
        : hasExplicitSourceMappings
          ? Number.isFinite(segment.sourceAudioOffset)
          : Boolean(sourceAudioAssetId && segment.assetId === sourceAudioAssetId);
      return matchesPiece
        ? { ...segment, sourceAudioDisabled: true, sourceAudioRoutedToAudioSegmentId: nextId }
        : segment;
    });
    setVisualSegments(nextVisualSegments);
    setAudioSegments((segments) => [...segments, nextSegment]);
    if (processingPatch) {
      const oldId = linkedPiece?.id || "source-audio";
      setCaptionSegments(items => items.map(item => ({ ...item,
        ...(item.audioSegmentId === oldId ? { audioSegmentId: nextId } : {}),
        ...(item.detachedAudioSegmentId === oldId ? { detachedAudioSegmentId: nextId } : {}),
      })));
    }

    const remainingLinkedPieces = sourceAudioLinked
      ? getLinkedSourceAudioSegments(nextVisualSegments, sourceAudioAssetId, sourceAudioDuration)
      : [];
    if (!sourceAudioLinked || !remainingLinkedPieces.length) {
      sourceAudioRef.current?.pause?.();
      if (sourceAudioUrlRef.current) URL.revokeObjectURL(sourceAudioUrlRef.current);
      sourceAudioUrlRef.current = "";
      setSourceAudioBlob(null);
      setSourceAudioUrl("");
      setSourceAudioName("");
      setSourceAudioDuration(0);
      setSourceAudioPeaks([]);
      setSourceAudioStart(0);
      setSourceAudioAssetId("");
      setSourceAudioLinked(true);
      setSourceAudioSpatialEffect("original");
      setSourceAudioSpatialAmount(1);
      sourceVoiceColorOriginalRef.current = null;
    }

    setSelectedSourceAudioSegmentId("");
    setSelectedAudioSegmentId(nextId);
    setSelectedTrack("audio");
    setActiveTool("audio");
    setTimelineHorizon((value) => Math.max(value, nextSegment.start + nextSegment.duration));
    notify(t("sourceAudioMovedToAudioTrack"));
    return true;
  };
  const { separateAudioClipVocals, vocalSeparationJob } = useVocalSeparation({
    replaceAudio, replaceMusic, notify, t,
  });
  const selectedSourceAudioPiece = linkedSourceAudioSegments.find((segment) => segment.id === selectedSourceAudioSegmentId) ?? null;
  const legacyMusicSegment = musicBlob && !musicSegments.length
    ? { id: "music-audio", start: musicStart, duration: musicDuration, sourceStart: 0, sourceDuration: musicDuration, playbackRate: 1, peaks: musicPeaks }
    : null;
  const selectedMusicSegment = (legacyMusicSegment?.id === selectedMusicSegmentId
    ? legacyMusicSegment
    : musicSegments.find((segment) => segment.id === selectedMusicSegmentId)) ?? null;
  const hasSelectedMusicSegment = Boolean(selectedMusicSegment);
  useEffect(() => {
    if (selectedMusicSegmentId && !hasSelectedMusicSegment) setSelectedMusicSegmentId("");
  }, [hasSelectedMusicSegment, selectedMusicSegmentId]);
  const selectedAudioToolTarget = selectedTrack === "audio" && selectedAudioSegmentId && selectedAudioSegment
    ? { ...selectedAudioSegment, segmentId: selectedAudioSegment.id, track: "audio", canChangeSpeed: true }
    : selectedTrack === "music" && musicBlob
      ? { ...(selectedMusicSegment ?? musicSegments[0] ?? legacyMusicSegment), blob: musicBlob, name: musicName || t("musicTrack"), segmentId: selectedMusicSegment?.id || musicSegments[0]?.id || "music-audio", track: "music", volume: selectedMusicSegment?.volume ?? musicSegments[0]?.volume ?? musicVolume, canChangeSpeed: true }
      : selectedTrack === "source" && sourceAudioBlob
        ? { ...(selectedSourceAudioPiece ?? {}), blob: sourceAudioBlob, url: sourceAudioUrl, peaks: selectedSourceAudioPiece ? sliceSourceAudioPeaks(sourceAudioPeaks, selectedSourceAudioPiece, sourceAudioDuration) : sourceAudioPeaks, name: sourceAudioName, start: selectedSourceAudioPiece?.start ?? sourceAudioStart, sourceStart: selectedSourceAudioPiece?.sourceStart ?? 0, duration: selectedSourceAudioPiece?.duration ?? sourceAudioDuration, sourceDuration: selectedSourceAudioPiece?.sourceDuration ?? sourceAudioDuration, playbackRate: selectedSourceAudioPiece?.playbackRate ?? 1, segmentId: selectedSourceAudioSegmentId || "source-audio", ...(selectedSourceAudioPiece ? { visualSegmentId: selectedSourceAudioPiece.id } : {}), track: "source", autoDuck: selectedSourceAudioPiece?.autoDuck ?? sourceAudioAutoDuck, volume: selectedSourceAudioPiece?.volume ?? sourceAudioVolume, spatialEffect: sourceAudioSpatialEffect, spatialAmount: sourceAudioSpatialAmount, canChangeStart: !sourceAudioLinked, canChangeSpeed: Boolean(sourceAudioLinked && selectedSourceAudioPiece), voiceColorOriginalBlob: sourceVoiceColorOriginalRef.current?.blob || null }
        : selectedTrack === "image" && selectedVisualSegment?.type === "video"
          ? { ...selectedVisualSegment, segmentId: selectedVisualSegment.id, track: "image", start: selectedVisualRange?.start ?? 0, canChangeStart: false, canChangeSpeed: false, embeddedVideo: true }
          : selectedTrack === "overlay" && selectedVisualOverlay?.type === "video"
            ? { ...selectedVisualOverlay, segmentId: selectedVisualOverlay.id, track: "overlay", canChangeStart: false, canChangeSpeed: false, embeddedVideo: true }
            : null;


  const {
    chooseInterfaceLanguage, clearAllVisionState, selectTool: selectEditorTool, toggleTrackLock,
    toggleTrackVisibility, useHistoryItem,
  } = createEditorCommandActions({
    notify, replaceAudio, script, selectedTrack, selectedVisualSegment, selectedVisualOverlay, setActiveTool, setAvatarPanelOpen, setCaptionSegments,
    setIntroClosing, setScript, setSelectedSegmentId, setSelectedTrack,
    setSelectedVoiceId, setTrackLocks, setTrackVisibility, setUiLanguage,
    setVisionJob, setVisionRecords, setVoiceTab, visionAbortControllerRef,
    visionJobGenerationRef, visionObjectUrlsRef,
  });

  const selectTool = (tool) => {
    showToolInspector();
    selectEditorTool(tool);
  };

  const {
    appendVisualAssetToTimeline, clearImageTrack, commitVisualSegments,
    getCurrentVisualAssetSnapshot, getVisualDurationForAsset, replaceVisualTimeline,
    setCurrentVisualAsset, updateVisualAssetInTimeline,
  } = createVisualTimelineActions({
    audioBlob, audioDuration, captionDuration, audioSegments, captionSegments, stickerSegments, setAudioSegments, setCaptionSegments, setStickerSegments, setScript,
    extractVideoSourceAudio: (...args) => extractVideoSourceAudio(...args),
    imageDuration, imageMeta, imageName, imageSrc, musicBlob, musicDuration, notify, rippleTimelineAfter,
    previewVisualSegment, script, seekTo: (...args) => seekTo(...args), setCurrentTime,
    setFitMode, setImageClipCount, setImageDuration, setImageMeta, setImageName,
    setImageSrc, setSelectedTrack, setSelectedVisualSegmentId, setVisualSegments,
    setTimelineZoom, setVisualType, sourceAudioBlob, sourceAudioDuration, sourceAudioStart, trackLocks,
    visualSegments, visualType,
  });

  const {
    addStickerAssetToTimeline, commitStickerSegments, getTimelineTimeFromDropPercent,
  } = createStickerTimelineActions({
    estimatedDuration, notify, seekTo: (...args) => seekTo(...args), setActiveTool,
    setSelectedStickerId, setSelectedStickerSegmentId, setSelectedTrack,
    setStickerSegments, stickerSegments, t, timelineDurationRef, trackLocks, visualSegments,
  });
  const selectedStickerSegment = stickerSegments.find((segment) => segment.id === selectedStickerSegmentId) ?? currentStickerSegment;
  const stickerVisualAssociation = makeTimedVisualAssociation(selectedStickerSegment,setStickerSegments,trackLocks.sticker);
  useEffect(() => {
    const normalized = normalizeTimedSegmentIds(stickerSegments, "sticker");
    if (normalized !== stickerSegments) setStickerSegments(normalized);
  }, [setStickerSegments, stickerSegments]);
  const updateSelectedStickerSegment = (change) => {
    if (!selectedStickerSegment?.id) return;
    setStickerSegments((segments) => segments.map((segment) => segment.id === selectedStickerSegment.id ? { ...segment, ...change } : segment));
  };
  const updateCanvasStickerSegment = (segmentId, change) => {
    if (!segmentId) return;
    setStickerSegments((segments) => segments.map((segment) => segment.id === segmentId ? { ...segment, ...change } : segment));
  };
  const selectCanvasStickerSegment = (segmentId) => {
    if (!segmentId) return;
    setSelectedStickerSegmentId(segmentId);
    selectTrackForInspector("sticker");
  };
  const deleteSelectedStickerSegment = () => {
    if (!selectedStickerSegment?.id) return;
    commitStickerSegments(stickerSegments.filter((segment) => segment.id !== selectedStickerSegment.id), "已删除贴纸片段");
  };

  const { generateAvatarAcceptanceFrame, openAvatarPanel } = useAvatarGeneration({
    audioBlob, audioDuration, avatarJob, avatarMotionCacheRef, avatarMotionWorkerRef,
    avatarRenderWorkerRef, imageDuration, imageUrlRefs, notify, previewVisualSegment,
    previewVisualSrc, previewVisualType, replaceVisualTimeline, setAvatarJob,
    setAvatarPanelOpen, setCurrentTime, setUserAssets, t,
  });
  const faceSwap = useFaceSwapGeneration({
    downloadBlob, imageDuration, imageUrlRefs, notify, previewVisualSegment, previewVisualSrc,
    previewVisualType, setActiveTool, setMediaTab, setSelectedLibraryAssetId,
    setUserAssets, t,
  });

  const { startVoiceRecording, stopVoiceRecording } = useVoiceRecorder({
    notify, recordingState, setActiveTool, setProgress,
    setRecordedVoices, setRecordingElapsed, setRecordingState,
    setStatus, setStatusText, setVoiceTab, t, voiceRecorderChunksRef,
    voiceRecorderRef, voiceRecorderStartedAtRef, voiceRecorderStreamRef,
    voiceRecorderTimerRef,
  });

  const generateVoiceover = useVoiceGeneration({
    addVoiceProfile, commitAudio, commitAudioBatch, notify, script, selectedVoice, setProgress, setStatus,
    setStatusText, setVoiceTab, speed, status, t, selectedVoiceProfile, volume,
  });

  const { deleteAudioSegment, toggleAudioSegmentReverse, updateAudioSegment } = createAudioClipActions({
    audioSegmentRefs, audioSegments, notify, setAudioSegments, setCaptionSegments,
    setSelectedAudioSegmentId, setTimelineHorizon, t, trackLocks,
  });
  const handleAnnaSpeechAssetReady = async ({blob,decoded,name,model}) => {
    const id=crypto.randomUUID(),src=URL.createObjectURL(blob);imageUrlRefs.current.add(src);
    const asset={id,type:"audio",kind:"voiceover",name,meta:`Anna · ${decoded.duration.toFixed(1)}s`,src,previewSrc:src,blob,duration:decoded.duration,peaks:decoded.peaks,generated:true,provider:model};
    setUserAssets(items=>[asset,...items]);setSelectedLibraryAssetId(id);return asset;
  };
  const handleVoiceColorAssetReady = async ({ blob, decoded, profileName, sourceName }) => {
    const id = crypto.randomUUID(); const src = URL.createObjectURL(blob); imageUrlRefs.current.add(src);
    const asset = { id, type: "audio", kind: "voiceover", name: `${sourceName || t("audioClip")} · ${profileName}`,
      meta: `${t("voiceColorTab", "音色")} · ${decoded.duration.toFixed(1)}s`, src, previewSrc: src, blob,
      duration: decoded.duration, peaks: decoded.peaks, generated: true, provider: "OpenVoice V2 · ONNX" };
    setUserAssets((items) => [asset, ...items]); setSelectedLibraryAssetId(id);
    notify(t("voiceColorSavedToAssets", "音色迁移结果已保存到我的素材")); return asset;
  };
  const applyVoiceColorToSelectedAudio = ({ blob, decoded, profileName, segment }) => {
    const url = URL.createObjectURL(blob); imageUrlRefs.current.add(url);
    const target = audioSegments.find((item) => item.id === segment.id);
    const targetTrack = segment.track || (target ? "audio" : selectedTrack);
    if (targetTrack === "audio") {
      if (!target) { URL.revokeObjectURL(url); imageUrlRefs.current.delete(url); notify(t("audioClipMissing")); return false; }
      audioSegmentRefs.current.get(segment.id)?.pause?.();
      if (target.voiceColorOriginalBlob && target.url && target.url !== target.voiceColorOriginalUrl) {
        URL.revokeObjectURL(target.url); imageUrlRefs.current.delete(target.url);
      }
      setAudioSegments((items) => items.map((item) => item.id === segment.id ? {
        ...item,
        voiceColorOriginalBlob: item.voiceColorOriginalBlob || item.blob,
        voiceColorOriginalUrl: item.voiceColorOriginalUrl || item.url,
        voiceColorOriginalPeaks: item.voiceColorOriginalPeaks || item.peaks,
        voiceColorOriginalName: item.voiceColorOriginalName || item.name,
        voiceColorOriginalSourceKind: item.voiceColorOriginalSourceKind || item.sourceKind,
        blob, url, peaks: decoded.peaks, name: `${item.voiceColorOriginalName || item.name} · ${profileName}`,
        voiceName: profileName, sourceKind: "cloned-voiceover", cloneVoiceProfileName: profileName,
      } : item));
    } else if (targetTrack === "source") {
      sourceAudioRef.current?.pause?.();
      if (!sourceVoiceColorOriginalRef.current) sourceVoiceColorOriginalRef.current = {
        blob: sourceAudioBlob, url: sourceAudioUrl, peaks: sourceAudioPeaks, name: sourceAudioName, duration: sourceAudioDuration,
      };
      else if (sourceAudioUrl && sourceAudioUrl !== sourceVoiceColorOriginalRef.current.url) {
        URL.revokeObjectURL(sourceAudioUrl); imageUrlRefs.current.delete(sourceAudioUrl);
      }
      sourceAudioUrlRef.current = url; setSourceAudioBlob(blob); setSourceAudioUrl(url); setSourceAudioPeaks(decoded.peaks);
      setSourceAudioName(`${sourceVoiceColorOriginalRef.current.name || t("sourceTrack")} · ${profileName}`);
    } else { URL.revokeObjectURL(url); imageUrlRefs.current.delete(url); return false; }
    notify(t("voiceColorClipReplaced", "已替换当前片段，可随时恢复原始声音"));
    return true;
  };
  const restoreSelectedAudioVoiceColor = (segment) => {
    const target = audioSegments.find((item) => item.id === segment.id);
    const targetTrack = segment.track || (target ? "audio" : selectedTrack);
    if (targetTrack === "audio") {
      if (!target?.voiceColorOriginalBlob) return false;
      audioSegmentRefs.current.get(segment.id)?.pause?.();
      if (target.url && target.url !== target.voiceColorOriginalUrl) {
        URL.revokeObjectURL(target.url); imageUrlRefs.current.delete(target.url);
      }
      setAudioSegments((items) => items.map((item) => item.id === segment.id ? {
        ...item, blob: item.voiceColorOriginalBlob, url: item.voiceColorOriginalUrl,
        peaks: item.voiceColorOriginalPeaks, name: item.voiceColorOriginalName,
        sourceKind: item.voiceColorOriginalSourceKind, voiceColorOriginalBlob: null,
        voiceColorOriginalUrl: "", voiceColorOriginalPeaks: null, voiceColorOriginalName: "", voiceColorOriginalSourceKind: "",
      } : item));
    } else if (targetTrack === "source" && sourceVoiceColorOriginalRef.current) {
      sourceAudioRef.current?.pause?.();
      const original = sourceVoiceColorOriginalRef.current; sourceAudioUrlRef.current = original.url;
      if (sourceAudioUrl && sourceAudioUrl !== original.url) { URL.revokeObjectURL(sourceAudioUrl); imageUrlRefs.current.delete(sourceAudioUrl); }
      setSourceAudioBlob(original.blob); setSourceAudioUrl(original.url); setSourceAudioPeaks(original.peaks);
      setSourceAudioName(original.name); setSourceAudioDuration(original.duration); sourceVoiceColorOriginalRef.current = null;
    } else return false;
    notify(t("voiceColorOriginalRestored", "已恢复原始声音"));
    return true;
  };
  let duckingVisualStart = 0;
  const duckingVisualClips = visualSegments.map(clip => { const start = duckingVisualStart; duckingVisualStart += clip.duration; return {...clip, start}; });
  const duckingVisibleAudioIds = new Set(filterTimedSegmentsByLaneVisibility(audioSegments,trackVisibility).map(clip=>clip.id));
  useAudioDucking([
    ...duckingVisualClips.filter(clip => clip.type === "video" && !clip.audioSeparated && !clip.sourceAudioDisabled).map(clip => ({...clip, detectSpeech: trackVisibility.image !== false})),
    ...visualOverlaySegments.filter(clip => clip.type === "video" && !clip.audioSeparated && !clip.sourceAudioDisabled).map(clip => ({...clip, detectSpeech: trackVisibility.overlay !== false})),
    ...audioSegments.map(clip => ({...clip, detectSpeech: duckingVisibleAudioIds.has(clip.id)})),
    ...(sourceAudioBlob ? (sourceAudioLinked ? linkedSourceAudioSegments : [{id:"source-audio", start:sourceAudioStart, duration:sourceAudioDuration, autoDuck:sourceAudioAutoDuck}]).map(clip => ({...clip, blob:sourceAudioBlob, volume:clip.volume ?? sourceAudioVolume, detectSpeech:trackVisibility.source !== false})) : []),
    ...musicSegments.map(clip => ({...clip, blob:musicBlob, detectSpeech:false})),
  ], activeLanguage);


  const updateMusicSegment = (id, patch) => {
    if (!musicBlob || trackLocks.music) return;
    const normalizedPatch = Number.isFinite(patch.volume)
      ? { ...patch, volume: Math.max(0, Math.min(4, patch.volume)) }
      : patch;
    setMusicSegments((segments) => {
      const source = segments.length ? segments : legacyMusicSegment ? [legacyMusicSegment] : segments;
      if (!source.some((segment) => segment.id === id)) return segments;
      const next = source.map((segment) => {
        if (segment.id !== id) return segment;
        const updated = Number.isFinite(normalizedPatch.playbackRate)
          ? updateAudioSegmentPlaybackRate(segment, normalizedPatch.playbackRate)
          : segment;
        return { ...updated, ...normalizedPatch };
      });
      if (Number.isFinite(normalizedPatch.start)) setMusicStart(Math.min(...next.map((segment) => segment.start)));
      return next;
    });
  };
  const updateSelectedTrackAudioSegment = (id, patch) => {
    if (["image", "overlay"].includes(selectedTrack)) {
      const lock = selectedTrack === "image" ? trackLocks.image : trackLocks.overlay;
      if (lock) return;
      const audioPatch = {};
      if (Number.isFinite(patch.volume)) audioPatch.volume = Math.max(0, Math.min(4, patch.volume));
      if (typeof patch.spatialEffect === "string") audioPatch.spatialEffect = patch.spatialEffect;
      if (patch.autoDuck) audioPatch.autoDuck = normalizeAutoDuck(patch.autoDuck);
      if (Number.isFinite(patch.spatialAmount)) audioPatch.spatialAmount = Math.max(0, Math.min(1, patch.spatialAmount));
      const update = selectedTrack === "image" ? setVisualSegments : setVisualOverlaySegments;
      update(items => items.map(item => item.id === id && item.type === "video" ? { ...item, ...audioPatch } : item));
      return;
    }
    if (selectedTrack === "audio") return updateAudioSegment(id, patch);
    if (selectedTrack === "music") return updateMusicSegment(id, patch);
    if (selectedTrack === "source") {
      if (patch.autoDuck && !trackLocks.source && !trackLocks.image) {
        if (sourceAudioLinked && id !== "source-audio") setVisualSegments(items => items.map(item => item.id === id ? {...item, sourceAudioAutoDuck: normalizeAutoDuck(patch.autoDuck)} : item));
        else setSourceAudioAutoDuck(normalizeAutoDuck(patch.autoDuck));
      }
      if (patch.blob instanceof Blob) {
        const lane = getSourceProcessingLane(audioSegments, trackLocks);
        if (lane === null) return false;
        const piece = linkedSourceAudioSegments.find(item => item.id === id);
        return moveSourceAudioToAudioLane({ segmentId: id, start: piece?.start ?? sourceAudioStart, lane, processingPatch: patch });
      }
      if (Number.isFinite(patch.volume)) {
        const volume = Math.max(0, Math.min(4, patch.volume));
        if (sourceAudioLinked && id !== "source-audio") setVisualSegments((items) => items.map((item) => item.id === id ? { ...item, sourceAudioVolume: volume } : item));
        else setSourceAudioVolume(volume);
      }
      if (typeof patch.spatialEffect === "string") setSourceAudioSpatialEffect(patch.spatialEffect);
      if (Number.isFinite(patch.spatialAmount)) setSourceAudioSpatialAmount(Math.max(0, Math.min(1, patch.spatialAmount)));
      if (!sourceAudioLinked && Number.isFinite(patch.start)) setSourceAudioStart(Math.max(0, patch.start));
      if (sourceAudioLinked && id !== "source-audio" && Number.isFinite(patch.playbackRate)) {
        setVisualSegments((segments) => {
          const next = segments.map((segment) => segment.id === id ? updateVisualSegmentPlaybackRate(segment, patch.playbackRate) : segment);
          const nextDuration = getVisualSegmentsTotal(next);
          setImageDuration(nextDuration);
          setImageClipCount(getImageThumbnailCount(nextDuration));
          return next;
        });
      }
    }
  };

  const { handleAddCaptionSegment, handleAddSegment, handleRemoveSegment } = createTimelineSegmentCountActions({
    captionSegments, clearImageTrack, commitCaptionSegments, commitStickerSegments,
    commitVisualSegments, currentStickerSegmentIndex, currentTime, captionStyle,
    currentVisualSegmentIndex, deleteCaptionSegment, focusedSegmentIndex,
    getCurrentVisualAssetSnapshot, getStickerDragAsset, imageClipCount,
    imageDuration, imageSrc, notify, rippleTimelineAfter, selectedSegmentId, selectedSegmentIndex,
    selectedSticker, selectedStickerSegmentId, selectedTrack,
    selectedVisualSegmentId, selectedVisualSegmentIndex, stickerSegments,
    t, trackLocks, visualSegments,
  });

  const adjustSelectedSegmentWeight = createTimelineDurationActions({
    uiLanguage,
    captionSegments, commitCaptionSegments, commitStickerSegments,
    commitVisualSegments, currentStickerSegmentIndex, currentVisualSegmentIndex,
    focusedSegmentIndex, getCurrentVisualAssetSnapshot, imageDuration, imageSrc,
    notify, selectedSegmentId, selectedSegmentIndex, selectedStickerSegmentId,
    selectedTrack, selectedVisualSegmentId, selectedVisualSegmentIndex,
    rippleTimelineAfter, stickerSegments, trackLocks, visualSegments,
  });

  const { handleDeleteTrack, handleDuplicateTrack } = createTimelineClipboardActions({
    effectClips, setEffectClips, selectedEffectClipId, setSelectedEffectClipId,
    audioBlob, audioSegments, captionSegments, clearImageTrack, clearMusicTrack, clearSourceAudioTrack,
    commitCaptionSegments, commitStickerSegments, commitVisualSegments,
    currentStickerSegmentIndex, currentVisualSegmentIndex, deleteAudioSegment,
    focusedSegmentIndex, getCurrentVisualAssetSnapshot, handleRemoveSegment,
    imageClipCount, imageDuration, imageMeta, imageName, imageSrc, musicBlob, musicDuration, musicName, musicPeaks, musicSegments, musicStart,
    notify, rippleTimelineAfter, selectedAudioSegment, selectedAudioSegmentId, selectedMusicSegmentId, selectedSegmentId,
    selectedSegmentIndex, selectedStickerSegmentId, selectedTrack,
    selectedVisualSegmentId, selectedVisualSegmentIndex, setAudioSegments,
    setCaptionSegments, setMusicSegments, setMusicStart, setSelectedAudioSegmentId, setSelectedMusicSegmentId, sourceAudioBlob,
    sourceAudioLinked, sourceAudioName, selectedSourceAudioSegmentId, linkedSourceAudioSegments,
    setSelectedSourceAudioSegmentId, stickerSegments, t, trackLocks, visualSegments, visualType,
    visualOverlaySegments, selectedVisualOverlayId, setVisualOverlaySegments, setSelectedVisualOverlayId,
  });

  useEditorLifecycle({
    effectClips, selectedEffectClipId,
    activeLanguage, audioSegments, audioUrlRef, autoRatioSourceKeyRef,
    avatarMotionWorkerRef, avatarRenderWorkerRef, captionSegments, currentVisualSegment, handleDeleteTrack,
    imageUrlRefs, musicBlob, musicUrlRef, notify, ratioId, replaceAudio,
    replaceVisualTimeline, selectedAudioSegmentId, selectedSegmentId,
    selectedStickerSegmentId, selectedTrack, selectedVisualSegmentId, setCurrentVisualAsset,
    selectedVisualOverlayId, visualOverlaySegments,
    setFitMode, setRatioId, setSelectedSegmentId, setSelectedVisualSegmentId,
    setUserAssets, setVisualSegments, sourceAudioBlob, sourceAudioUrlRef, stickerSegments,
    setSelectedVisualOverlayId,
    visionAbortControllerRef, visionObjectUrlsRef, visualSegments,
    voiceRecorderStreamRef, voiceRecorderTimerRef,
  });

  const { handleCutTrack } = createTimelineCutActions({
    effectClips, setEffectClips, selectedEffectClipId, setSelectedEffectClipId,
    audioSegments, captionSegments, captionTargetDuration, commitCaptionSegments, commitStickerSegments, commitVisualSegments,
    currentStickerSegmentIndex, currentTime, focusedSegmentIndex,
    getCurrentVisualAssetSnapshot, imageDuration, imageSrc, notify,
    musicBlob, musicDuration, musicPeaks, musicSegments, musicStart,
    selectedAudioSegmentId, selectedMusicSegmentId, selectedSegmentId, selectedSegmentIndex, selectedStickerSegmentId,
    setAudioSegments, setCaptionSegments, setMusicSegments, setSelectedAudioSegmentId, setSelectedMusicSegmentId,
    selectedTrack, stickerSegments, t, trackLocks, visualSegments,
    visualOverlaySegments, selectedVisualOverlayId, setVisualOverlaySegments, setSelectedVisualOverlayId,
  });

  const timelineScrubbingRef = useRef(false);
  const { getTimelineTimeFromClientX, handlePlayToggle, pauseTimelineMedia, seekTo, startTimelineSeek } = createPlaybackControls({
    timelineScrubbingRef, timelineMarkers, setSnapGuide,
    audioSegmentRefs, audioSegments, canPreview, currentTimeRef, currentVisualRange,
    estimatedDuration, isPlaying, musicDuration, musicSegments, musicRef, musicStart, musicUrl, notify,
    linkedSourceAudioSegments, previewVideoRef, previewVisualType, setCurrentTime, setIsPlaying, setPreviewVideoMediaTime, sourceAudioDuration,
    sourceAudioLinked,
    sourceAudioRef, sourceAudioStart, sourceAudioUrl, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioAutoDuck, sourceAudioFades, timelineDuration,
    timelineDurationRef, trackScrollRef, trackVisibility, visualSegments, visualTimeline, previewVisualSegment,
    visualPlaybackLastUpdateRef, visualPlaybackStartedAtRef, visualPlaybackStartTimeRef,
  });
  const pauseForTimelineEdit = () => {
    if (!isPlaying) return;
    pauseTimelineMedia();
    setIsPlaying(false);
  };

  useMediaSync({
    audioRef, audioSegmentRefs, audioSegments, currentTime, currentTimeRef, estimatedDuration, timelineScrubbingRef,
    previewVisualLocalTime,
    isPlaying, musicDuration, musicSegments, musicRef, musicStart, musicUrl, musicVolume, pauseTimelineMedia, previewVideoRef,
    previewVisualSegment, previewVisualSourceTime, previewVisualSrc: previewPlaybackSrc, previewVisualType,
    previewVisualRange, previewVisualKey: currentPreviewKey,
    linkedSourceAudioSegments, setCurrentTime, setIsPlaying, setPreviewVideoMediaTime, sourceAudioDuration,
    sourceAudioLinked,
    sourceAudioRef, sourceAudioStart, sourceAudioUrl, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioAutoDuck, sourceAudioFades, timelineDuration,
    trackVisibility, visualPlaybackFrameRef, visualPlaybackLastUpdateRef,
    visualPlaybackStartedAtRef, visualPlaybackStartTimeRef,
  });

  const { startAudioSegmentMove, startMusicMove, startSourceAudioMove, startStickerSegmentMove, startStickerSegmentResize } = createTimelineMoveControls({
    timelineMarkers, timelineDuration,
    audioSegments, captionSegments, captionTargetDuration, estimatedDuration, notify, seekTo, setActiveTool,
    setAudioSegments, setCaptionSegments, setSelectedAudioSegmentId, setSelectedStickerId,
    setSelectedStickerSegmentId, setSelectedTrack, setStickerSegments, setTimelineHorizon,
    setMusicStart, setSelectedMusicSegmentId, setSelectedSourceAudioSegmentId, setSourceAudioLinked, setSourceAudioStart, musicDuration, musicSegments, musicStart, setMusicSegments,
    linkedSourceAudioSegments, sourceAudioDuration, sourceAudioLinked, sourceAudioStart, stickerSegments, suppressTimelineClipClickRef, t, timelineDurationRef,
    trackLocks, trackVisibility, trackScrollRef, pauseForTimelineEdit, visualSegments, setVisualSegments, visualOverlaySegments, currentTime, setSnapGuide, commitStickerSegments,
    setStickerTimelineDrag, moveSourceAudioToAudioLane, setSourceAudioDragTargetLane,
  });

  const startImageResize = createImageResizeControl({
    timelineMarkers,
    audioBlob, audioDuration, captionDuration, getCurrentVisualAssetSnapshot,
    imageDuration, imageSrc, musicBlob, musicDuration, musicStart, notify, rippleTimelineAfter, script,
    setCurrentTime, setImageClipCount, setImageDuration, setSelectedTrack,
    setSelectedVisualSegmentId, setSnapGuide, setVisualSegments, sourceAudioBlob,
    sourceAudioDuration, sourceAudioStart, timelineDuration, timelineDurationRef,
    setTimelineHorizon, t, trackLocks, trackScrollRef, visualSegments, pauseForTimelineEdit,
  });

  const extractVideoSourceAudio = useSourceAudioExtraction({
    clearSourceAudioTrack, notify, replaceSourceAudio, setProgress, setStatus, setStatusText,
    replaceAudio, setVisualOverlaySegments, setVisualSegments, sourceAudioBlob, sourceAudioDuration, t,
  });

  const generateCaptionsFromSourceAudio = useAutoCaptions({
    notify, script, seekTo, setActiveTool, setCaptionSegments, captionStyle,
    setCaptionsEnabled, setProgress, setScript, setSelectedSegmentId,
    setSelectedTrack, setStatus, setStatusText, setTrackVisibility, sourceAudioBlob,
    sourceAudioStart, sourceAudioLinked, visualSegments, status, t, trackLocks, uiLanguage,
  });

  const projectEpoch = useRef(0);
  const handleFiles = useFileUpload({
    projectEpoch,
    appendVisualAssetToTimeline, imageUrlRefs, notify, setSelectedLibraryAssetId, setSelectedTrack, setUserAssets,
    updateVisualAssetInTimeline, visualSegments, t,
    onFirstVisualAutoAdded: requestFirstVisualGuide,
  });

  const { deleteUserAsset, selectAsset } = createAssetLibraryActions({
    projectEpoch,
    clearImageTrack, clearMusicTrack, clearSourceAudioTrack, commitVisualSegments,
    extractVideoSourceAudio, getVisualDurationForAsset, imageSrc, imageUrlRefs,
    musicBlob, notify, removeVisionRecordsForAsset, replaceMusic, replaceVisualTimeline,
    selectedLibraryAssetId, setSelectedLibraryAssetId, setUserAssets, sourceAudioBlob,
    userAssets, visualSegments,
  });

  const audioDropTracksRef = useRef({ trackLocks, trackVisibility });
  audioDropTracksRef.current = { trackLocks, trackVisibility };
  const { applyAssetToTrack, handleTrackAssetDrop, handleVisualStyleDrop } = createAssetDropActions({
    projectEpoch, audioDropTracksRef, resolveAudioDrop, setSnapGuide, checkpointHistory, pauseForTimelineEdit, replaceMusic, currentTimeRef,
    addStickerAssetToTimeline, addVisualOverlay: (...args) => addVisualOverlay(...args), appendVisualAssetToTimeline, canDropAssetOnTrack, clearImageTrack,
    draggedAssetIdRef, extractVideoSourceAudio, getDraggedAsset, getTimelineDropPercent, imageUrlRefs,
    notify, onFirstVisualDropped: requestFirstVisualGuide, replaceAudio, selectAsset, setActiveTool, setAssetDropPosition,
    setAssetDropTargetTrack, setDraggedAssetId, setSelectedFilterId,
    setSelectedLibraryAssetId, setSelectedTrack, setSelectedTransitionId,
    setSelectedVisualSegmentId, setVisualSegments, trackScrollRef, resolveVisualDropIntent, updateVisualAssetInTimeline,
    t, timelineDuration, triggerAssetDropPulse, visualSegments,
    language: activeLanguage,
    revealAudioSegment: (id, keepHorizontalPosition) => {
      setPlayheadRevealRequest({ track: "audio", id, keepHorizontalPosition });
      selectTrackForInspector("audio");
      if (isCompactViewport) changeMobilePanel("inspector");
    },
  });
  const addVisualOverlay = (asset, options = {}) => {
    if (!asset?.src || (asset.type !== "image" && asset.type !== "video")) return;
    const startTime = Number.isFinite(options.startTime)
      ? options.startTime
      : Number.isFinite(options.percent)
        ? options.percent / 100 * timelineDuration
        : currentTime;
    const targetLayer = Number.isFinite(Number(options.layer))
      ? Math.max(1, Number(options.layer))
      : visualOverlaySegments.length + 1;
    const overlay = createVisualOverlaySegment(asset, startTime, {
      layer: targetLayer,
      ...(Number.isFinite(Number(options.layer)) ? { lane: targetLayer - 1 } : {}),
    });
    setVisualOverlaySegments((items) => [...items, overlay]);
    setSelectedVisualOverlayId(overlay.id);
    setSelectedVisualSegmentId("");
    setSelectedTrack("overlay");
    notify("已添加为画中画，可在预览中拖动、缩放和旋转");
  };
  const updateVisualOverlayById = (overlayId, transform) => {
    if (!overlayId || trackLocks.overlay) return;
    setVisualOverlaySegments((items) => items.map((item) => {
      if (item.id !== overlayId) return item;
      const localTime = Math.max(0, currentTime - item.start);
      return item.keyframes?.length
        ? updateVisualOverlayTransform(item, localTime, transform)
        : { ...item, baseTransform: normalizeVisualTransform({ ...item.baseTransform, ...transform }) };
    }));
  };
  const updateSelectedVisualOverlay = (transform) => updateVisualOverlayById(selectedVisualOverlayId, transform);
  const updateSelectedVisualOverlayEffects = (change) => {
    const overlay = visualOverlaySegments.find((item) => item.id === selectedVisualOverlayId);
    if (!overlay || trackLocks.overlay) return;
    setVisualOverlaySegments((items) => items.map((item) => {
      if (item.id !== overlay.id) return item;
      if (Number.isFinite(change.playbackRate) && item.type === "video") return updateVisualSegmentPlaybackRate(item, change.playbackRate);
      if (change.baseTransform) return { ...item, baseTransform: normalizeVisualTransform({ ...item.baseTransform, ...change.baseTransform }) };
      if (change.keyframe) return { ...item, keyframes: upsertVisualKeyframe(item.keyframes, change.keyframe.time, change.keyframe) };
      if (change.propertyKeyframe) return { ...item, keyframes: upsertVisualPropertyKeyframe(item.keyframes, change.propertyKeyframe.time, change.propertyKeyframe.key, change.propertyKeyframe.value) };
      if (change.removePropertyKeyframe) return { ...item, keyframes: removeVisualPropertyKeyframe(item.keyframes, change.removePropertyKeyframe.time, change.removePropertyKeyframe.key) };
      if (Number.isFinite(change.removeKeyframeAt)) return { ...item, keyframes: (item.keyframes ?? []).filter((frame) => Math.abs(frame.time - change.removeKeyframeAt) > 0.04) };
      if (change.mask) return { ...item, mask: change.mask };
      if (change.animation) return { ...item, animation: change.animation };
      if (change.subjectEffect) return { ...item, subjectEffect: normalizeSubjectEffect(change.subjectEffect) };
      if (change.beatShake) return { ...item, beatShake: normalizeBeatShake(change.beatShake) };
      if (change.glitch) return { ...item, glitch: normalizeGlitch(change.glitch) };
      if (change.driftingHalo) return { ...item, driftingHalo: normalizeDriftingHalo(change.driftingHalo) };
      if (change.clickRipple) return { ...item, clickRipple: normalizeClickRippleEffect(change.clickRipple) };
      if (change.cinematicDepth) return { ...item, cinematicDepth: normalizeCinematicDepth(change.cinematicDepth) };
      if (change.photoParallax) return { ...item, photoParallax: normalizePhotoParallax(change.photoParallax) };
      if (change.timing) return { ...item, ...change.timing };
      if (typeof change.filterId === "string") return { ...item, filterId: change.filterId };
      return item;
    }));
  };

  const updateSelectedCinematicDepth = (nextEffect) => {
    const cinematicDepth = normalizeCinematicDepth(nextEffect);
    if (selectedTrack === "overlay" && selectedVisualOverlay) {
      updateSelectedVisualOverlayEffects({ cinematicDepth });
      return;
    }
    updateSelectedVisualEffects({ cinematicDepth });
  };
  const updateSelectedPhotoParallax = (nextEffect) => {
    const photoParallax = normalizePhotoParallax(nextEffect);
    if (selectedTrack === "overlay" && selectedVisualOverlay) {
      updateSelectedVisualOverlayEffects({ photoParallax });
      return;
    }
    updateSelectedVisualEffects({ photoParallax });
  };
  const depthTimelineStart = selectedTrack === "overlay" && selectedVisualOverlay
    ? selectedVisualOverlay.start || 0
    : selectedVisualRange?.start || 0;
  const cinematicDepth = useDepthOfFieldAnalysis({
    segment: selectedEffectSegment,
    depthRecords,
    setDepthRecords,
    isBlocked: () => webMcp.isAiRunning(),
    updateEffect: updateSelectedCinematicDepth,
    onAssetReady: handleDepthMapAssetReady,
    notify,
    setCurrentTime,
    timelineStart: depthTimelineStart,
    t,
  });
  const photoParallaxDepth = useDepthOfFieldAnalysis({
    segment: selectedEffectSegment,
    depthRecords,
    setDepthRecords,
    isBlocked: () => webMcp.isAiRunning(),
    updateEffect: updateSelectedPhotoParallax,
    effectField: "photoParallax",
    readyToastKey: "parallaxReadyToast",
    notify,
    setCurrentTime,
    timelineStart: depthTimelineStart,
    t,
  });
  const previewDepthRecord = previewVisionKey ? depthRecords[previewVisionKey] || null : null;
  const previewDepthAnalysis = resolveDepthAnalysisAtTime(previewDepthRecord, previewVisualSourceTime);
  const previewVisualOverlaysWithDepth = useMemo(() => previewVisualOverlays.map((overlay) => {
    const depthRecord = depthRecords[getVisionKey(overlay)];
    if (!depthRecord) return overlay;
    const localTime = Math.max(0, currentTime - (overlay.start || 0));
    const sourceTime = overlay.type === "video" ? getVisualSourceTime(overlay, localTime) : localTime;
    return { ...overlay, depthAnalysis: resolveDepthAnalysisAtTime(depthRecord, sourceTime) };
  }), [currentTime, depthRecords, previewVisualOverlays]);

  const { projectImportProgress, isProjectImporting, handleExportProject, handleImportProject, handleNewProject, getProjectSnapshot, createCurrentArchive, getSessionInput, captureSession, restoreSession, getProjectIntent } = useProjectFiles({
    onProjectReplaced: () => { projectEpoch.current++; },
    resetProjectHistory, setSelectedLibraryAssetId, sourceAudioPeaks, musicPeaks, setSourceAudioPeaks, setMusicPeaks,
    userAssets, setUserAssets, historyItems, setHistoryItems, recordedVoices, setRecordedVoices, favoriteVoiceIds, setFavoriteVoiceIds, rippleEditing, setRippleEditing,
    sourceVoiceColorOriginalRef, visionRecords, setVisionRecords, visionObjectUrlsRef, depthRecords, setDepthRecords,
    effectClips, setEffectClips,
    language: activeLanguage, pauseTimelineMedia, setIsPlaying,
    timelineMarkers, setTimelineMarkers,
    audioBlob, audioDuration, audioSegments, captionPlacement, captionPosition, captionSegments, captionSize,
    captionStyle, captionStylePresetId, captionStylePresets, captionsEnabled, captionStyleFallback: captionStyle, clearAllVisionState,
    clearAudioTrack, clearImageTrack, clearMusicTrack, clearSourceAudioTrack, fitMode,
    imageUrlRefs, musicBlob, musicDuration, musicName, musicSegments, musicStart, musicVolume, notify, projectFileInputRef,
    ratioId, replaceAudio, replaceMusic, replaceSourceAudio, script, selectedFilterId,
    selectedStickerId, selectedTransitionId, selectedVoiceId, setCaptionPlacement,
    setCaptionPosition, setCaptionSegments, setCaptionSize, setCaptionStyle, setCaptionStylePresetId, setCaptionStylePresets, setCaptionsEnabled,
    setAudioSegments, setCurrentTime, setFitMode, setImageClipCount, setImageDuration, setMusicSegments, setMusicStart, setMusicVolume, setSelectedAudioSegmentId,
    setRatioId, setScript, setSelectedFilterId, setSelectedSegmentId, setSelectedStickerId,
    setSelectedStickerSegmentId, setSelectedTransitionId, setSelectedVoiceId, setShowFileMenu,
    setSourceAudioAssetId, setSourceAudioLinked, setSourceAudioVolume, setSourceAudioSpatialEffect, setSourceAudioSpatialAmount, setSourceAudioAutoDuck, setSourceAudioFades, setSpeed, setStickerSegments, setTimelineZoom, setTrackLocks, setTrackVisibility,
    setTimelineHorizon,
    setVisualSegments, setVisualOverlaySegments, setSelectedVisualOverlayId, setVolume, setCurrentVisualAsset, sourceAudioBlob, sourceAudioDuration,
    markTimelineViewRestored: (hasContent) => { timelineImportRestoreRef.current = hasContent; },
    sourceAudioAssetId, sourceAudioLinked, sourceAudioName, sourceAudioStart, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioAutoDuck, sourceAudioFades, speed, stickerSegments,
    timelineZoom, trackLocks, trackVisibility, visualSegments, visualOverlaySegments, volume,
  });

  const {
    activeTimelineClipDrag, audioClipPercent, displayedCaptionSegments,
    displayedCaptionTimeline, displayedVisualSegments, exportPercent, musicClipPercent, musicStartPercent,
    playheadPercent, previewFrameStyle, previewRatio, progressPercent,
    renderedVisualSegments, renderedVisualTimeline, showStickerTrack,
    sourceAudioClipPercent, sourceAudioStartPercent,
  } = useTimelineViewModel({
    assetDragPreview, assetDropTargetTrack, audioBlob, audioDuration, captionSegments,
    captionTargetDuration, captionTimeline, currentTime, draggedAssetId, exportProgress,
    findAssetById, getCurrentVisualAssetSnapshot, imageDuration, imageSrc, musicBlob,
    musicDuration, musicStart, previewFrameSize, progress, ratio, selectedTrack, sourceAudioBlob,
    linkedSourceAudioSegments, sourceAudioDuration, sourceAudioLinked, sourceAudioStart, stickerSegments, timelineClipDrag,
    timelineDuration, visualSegments,
  });
  const exportContentDuration = useMemo(() => getExportContentDuration({
    visualDuration: imageDuration,
    voiceDuration: voiceTrackDuration,
    captionDuration,
    sourceAudioDuration: sourceAudioBlob ? sourceAudioTimelineEnd : 0,
    musicDuration: musicBlob ? musicTimelineEnd : 0,
    stickerDuration,
    overlaySegments: visualOverlaySegments,
  }), [
    captionDuration, imageDuration, musicBlob, musicTimelineEnd, sourceAudioBlob,
    sourceAudioTimelineEnd, stickerDuration, visualOverlaySegments, voiceTrackDuration,
  ]);
  const videoCompositionContext = {
    effectClips, timelineMarkers,
    audioSegments, captionDuration, captionPlacement, captionPosition, captionSegments, captionTargetDuration,
    captionSize, captionStyle, captionsEnabled, exporting, exportAbortControllerRef, exportStartRef, fitMode,
    imageDuration, imageSrc, musicBlob, musicDuration, musicSegments, musicStart, musicTimelineEnd, musicVolume, notify,
    previewFrameSize, ratio, renderedVisualSegments, script, selectedFilter,
    selectedSticker, selectedTransitionId, setExporting, setExportError, setExportPhase,
    setExportProgress, setStatus, setStatusText, sourceAudioBlob, sourceAudioDuration,
    linkedSourceAudioSegments, sourceAudioAssetId, sourceAudioLinked, sourceAudioStart, sourceAudioTimelineEnd, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioAutoDuck, sourceAudioFades, stickerDuration, stickerSegments,
    trackVisibility, visionRecords, depthRecords, visualType, voiceTrackDuration, volume, exportSettings: {
      ...exportSettings,
      ...getExportDimensions(ratio, Number(exportSettings.resolution)),
      videoBitsPerSecond: getEffectiveExportBitrate(exportSettings),
    },
    visualOverlaySegments, t, language: activeLanguage,
  };
  const handleExportVideo = useVideoExport(videoCompositionContext);
  const handleExportClip = (track, id) => {
    if (exporting || exportAbortControllerRef.current || clipExportBatchRef.current) return;
    const settings = getClipExportSettings(exportSettings, track, id, renderedVisualSegments, visualOverlaySegments);
    if (!settings) return notify(t("exportRangeInvalid"));
    pauseForTimelineEdit();
    setShowExportMenu(false);
    void handleExportVideo({ settings });
  };
  const handleExportSelectedClips = async (selected) => {
    if (exporting || exportAbortControllerRef.current || clipExportBatchRef.current) return;
    const jobs = getSelectedClipExportJobs(exportSettings, selected, renderedVisualSegments, visualOverlaySegments);
    if (!jobs.length) return notify(t("exportRangeInvalid"));
    const controller = new AbortController();
    clipExportBatchRef.current = controller;
    pauseForTimelineEdit();
    setShowExportMenu(false);
    try {
      const result = await exportClipJobs(jobs, handleExportVideo, { signal: controller.signal, onStart: setClipExportBatch });
      if (result.status === "success") notify(t("exportSelectedClipsDone").replace("{count}", result.completed));
      else if (result.status === "canceled") notify(t("exportCanceled"));
    } finally {
      clipExportBatchRef.current = null;
      setClipExportBatch(null);
    }
  };
  const { startCaptionResize, startTimelineClipDrag } = createTimelineReorderControls({
    timelineMarkers,
    audioSegments, captionSegments, captionTargetDuration, commitCaptionSegments, commitVisualSegments, setAudioSegments,
    notify, renderedVisualSegments, seekTo, setSelectedSegmentId, setSelectedTrack,
    setSelectedVisualSegmentId, setTimelineClipDrag, suppressTimelineClipClickRef,
    timelineClipDragRef, timelineDuration, trackLocks, visualSegments, pauseForTimelineEdit,
    setTimelineHorizon,
    stickerSegments, sourceAudioDuration, sourceAudioStart, musicDuration, musicStart, musicSegments, currentTime, setSnapGuide,
    visualOverlaySegments, setVisualOverlaySegments, setSelectedVisualOverlayId, trackScrollRef,
  });

  const anna = useAnnaEditor({
    language: activeLanguage, visualSegments, rippleEditing, getProjectSnapshot,
    getSessionInput, captureSession, restoreSession, getProjectIntent, projectImportProgress, isProjectImporting,
    createArchive: createCurrentArchive, importProject: handleImportProject, newProject: handleNewProject,
    hasMusic: Boolean(musicBlob), hasSourceAudio: Boolean(sourceAudioBlob),
    renderVideo: handleExportVideo, exportSettings, exporting,
    applyReview: (review) => {
      if (!review.hasChanges) throw Object.assign(new Error(), { code: "ANNA_NO_CHANGES" });
      const firstChanged = review.rows.find((row) => row.changed);
      const next = review.project;
      const nextVisuals = restoreAnnaVisualMedia(next.visualSegments, visualSegments);
      const nextAudio = restoreAnnaVisualMedia(next.audioSegments, audioSegments);
      const nextOverlays = restoreAnnaVisualMedia(next.visualOverlaySegments, visualOverlaySegments);
      checkpointHistory();
      setIsPlaying(false);
      setAudioSegments(nextAudio);
      setEffectClips(next.effectClips || []);
      setCaptionSegments(next.captionSegments);
      setVisualOverlaySegments(nextOverlays);
      setStickerSegments(next.stickerSegments);
      setMusicSegments(next.musicSegments);
      setMusicStart(next.musicStart);
      setSourceAudioStart(next.sourceAudioStart);
      commitVisualSegments(nextVisuals, anna.t("applied"), firstChanged?.index ?? 0);
      setCurrentTime(firstChanged?.start ?? 0);
    },
  });

  // Browser agents use the live editor action and normal undo history.
  const getBrowserRuntimeProject = () => ({
    ...getProjectSnapshot(), visualSegments, visualOverlaySegments, audioSegments, musicSegments,
    musicBlob, musicUrl, musicPeaks, sourceAudioBlob, sourceAudioUrl, audioBlob, depthRecords,
  });
  const applyBrowserReview = (review, message) => {
    if (!review.hasChanges) throw Object.assign(new Error(), { code: "NO_CHANGES" });
    const snapshot = getProjectSnapshot();
    const runtime = getBrowserRuntimeProject();
    if (review.fingerprint !== browserProjectFingerprint(snapshot, rippleEditing, visualSegments, runtime)) {
      throw Object.assign(new Error(), { code: "BROWSER_EDIT_STALE_PLAN" });
    }
    const firstChanged = review.rows?.find((row) => row.changed);
    const templateMedia = review.templateMedia;
    if (templateMedia) {
      // Prepared clips stay private to the reviewed transaction. Create the
      // personalized intro's object URL only when the user applies it.
      const added = templateMedia.visuals.map((clip) => {
        if (clip.id !== templateMedia.personalizedIntroId) return clip;
        const src = URL.createObjectURL(clip.blob);
        imageUrlRefs.current.add(src);
        return { ...clip, src };
      });
      runtime.visualSegments = [...runtime.visualSegments, ...added];
      runtime.visualOverlaySegments = [...runtime.visualOverlaySegments, ...templateMedia.overlays];
      runtime.audioSegments = [...runtime.audioSegments, ...attachTemplateAudio(templateMedia.audio || [])];
      if (templateMedia.music) {
        runtime.musicSegments = review.project.musicSegments.map((clip) => ({ ...clip, peaks: templateMedia.music.peaks }));
        runtime.musicBlob = templateMedia.music.blob;
        runtime.musicUrl = "";
        runtime.musicPeaks = templateMedia.music.peaks;
      }
    }
    const next = restoreBrowserProjectMedia(review.project, runtime, review.mediaOrigins, [...userAssets, ...webMcp.aiAssets().filter(asset => !userAssets.some(existing => (existing.assetId || existing.id) === (asset.assetId || asset.id)))]);
    const generated = webMcp.aiAssets().filter(asset => Object.values(review.mediaOrigins || {}).some(origin => origin.kind === "replacement" && origin.id === asset.id));
    if (generated.length) setUserAssets(items => [...generated.filter(asset => !items.some(item => item.id === asset.id)), ...items]);
    const nextVisuals = next.visualSegments;
    const visualsChanged = JSON.stringify(snapshot.visualSegments) !== JSON.stringify(review.project.visualSegments);
    checkpointHistory();
    // Reordering existing media keeps the reviewed canvas ratio. Auto-detection
    // remains available when the user uploads a new first source later.
    const ratioSource = nextVisuals.find((clip) => clip.width > 0 && clip.height > 0);
    if (ratioSource) autoRatioSourceKeyRef.current = `${ratioSource.assetId || ratioSource.id}:${ratioSource.width}x${ratioSource.height}`;
    pauseTimelineMedia();
    setIsPlaying(false);
    setScript(next.script);
    if (next.ratioId && next.ratioId !== snapshot.ratioId) setRatioId(next.ratioId);
    if (next.fitMode && next.fitMode !== snapshot.fitMode) setFitMode(next.fitMode);
    if (next.captionStyle) setCaptionStyle(next.captionStyle);
    if (next.captionStylePresetId) setCaptionStylePresetId(next.captionStylePresetId);
    if (Number.isFinite(next.captionSize)) setCaptionSize(next.captionSize);
    if (next.captionPlacement) setCaptionPlacement(next.captionPlacement);
    if (next.captionPosition) setCaptionPosition(next.captionPosition);
    setAudioSegments(next.audioSegments);
    setCaptionSegments(next.captionSegments);
    setTimelineMarkers(next.timelineMarkers);
    setEffectClips(next.effectClips || []);
    setCaptionsEnabled(next.captionsEnabled);
    setVisualOverlaySegments(next.visualOverlaySegments);
    setStickerSegments(next.stickerSegments);
    setMusicSegments(next.musicSegments);
    setMusicStart(next.musicStart);
    setMusicVolume(next.musicVolume);
    setMusicName(next.musicName || "");
    setMusicDuration(next.musicDuration || 0);
    if (next.musicBlob !== musicBlob) {
      const nextMusicUrl = next.musicUrl || (next.musicBlob ? URL.createObjectURL(next.musicBlob) : "");
      musicUrlRef.current = nextMusicUrl;
      setMusicBlob(next.musicBlob);
      setMusicUrl(nextMusicUrl);
      setMusicPeaks(next.musicPeaks || []);
    }
    setSourceAudioStart(next.sourceAudioStart);
    setTrackVisibility(next.trackVisibility);
    if (visualsChanged) {
      if (nextVisuals.length) {
        const selectedIndex = templateMedia ? getVisualSegmentIndexAtTime(nextVisuals, review.focusTime) : firstChanged?.index ?? 0;
        commitVisualSegments(nextVisuals, message, selectedIndex, [], { timedTracksReviewed: Boolean(review.captionImpact) });
      }
      else clearImageTrack(message);
    } else notify(message);
    const focusTime = Number.isFinite(review.focusTime) ? review.focusTime : firstChanged?.start ?? currentTime;
    const nextTime = Math.min(Math.max(0, focusTime), Math.max(0, review.duration));
    currentTimeRef.current = nextTime;
    setCurrentTime(nextTime);
  };
  const [speechBusy, setSpeechBusy] = useState(false);
  const [speechClipId, setSpeechClipId] = useState("");
  const speechProjectId = anna.session?.state?.projectId || "local";
  // Recognition follows the recording, not the language of the editor.
  const [speechLocale, setSpeechLocale] = useState(null);
  const speechTargets = useMemo(() => anna.enabled ? buildCaptionTargets(timelineSpeechMedia({
    visualSegments, visualOverlaySegments, audioSegments, musicSegments, musicBlob, musicStart, musicDuration,
    musicName, sourceAudioAssetId, sourceAudioBlob, sourceAudioDuration, sourceAudioLinked, sourceAudioName,
    sourceAudioStart,
  }, userAssets), userAssets, captionSegments) : null, [
    anna.enabled, visualSegments, visualOverlaySegments, audioSegments, musicSegments, musicBlob, musicStart,
    musicDuration, musicName, sourceAudioAssetId, sourceAudioBlob, sourceAudioDuration, sourceAudioLinked,
    sourceAudioName, sourceAudioStart, userAssets, captionSegments,
  ]);
  const silenceRemoval = useSilenceRemoval({
    projectId: speechProjectId, speechTargets: speechTargets?.visuals, captionSegments, captionTimeline, audioSegments, trackLocks, isPlaying, pauseForTimelineEdit,
    afterSentenceCut: review => {
      const cues = review.project.captionSegments;
      setSelectedSegmentId((cues.find(cue => cue.start >= review.focusTime - 1e-6) ?? cues.at(-1))?.id || "");
      setSelectedTrack("caption");
    },
    language: activeLanguage, selectedSegment: selectedTrack === "image" ? selectedVisualSegment : null, visualSegments, projectVersion: historySignature,
    locked: Boolean(trackLocks.image || sourceAudioBlob && sourceAudioLinked !== false && trackLocks.source),
    getSnapshot: getProjectSnapshot, getRuntime: getBrowserRuntimeProject,
    applyReview: applyBrowserReview, rippleEditing, setRippleEditing, seekTo, t,
  });
  const revealInspector = tool => {
    selectTool(tool);
    setMobileInspectorSection("");
    if (isCompactViewport) changeMobilePanel("inspector");
  };
  const speech = anna.enabled ? {
    language: activeLanguage, t, projectId: speechProjectId, targets: speechTargets, tool: silenceRemoval,
    initialClipId: speechClipId, audioId: selectedAudioToolTarget?.segmentId,
    speechLanguage: speechLocale?.projectId === speechProjectId ? speechLocale.language : activeLanguage,
    setSpeechLanguage: language => setSpeechLocale({ projectId: speechProjectId, language }),
    locked: Boolean(trackLocks.caption), setBusy: setSpeechBusy, busy: speechBusy || status === "captioning" || exporting,
    importMedia: () => fileInputRef.current?.click(),
    editCaptions: () => revealInspector("caption"),
    undo: () => { pauseTimelineMedia(); undo(); },
    open: (mode, clipId = "") => {
      setSpeechClipId(clipId);
      if (mode !== smartMode) silenceRemoval.reset();
      setSmartMode(mode);
      revealInspector("smart");
    },
    commit: cues => {
      if (trackLocks.caption) throw Object.assign(new Error(), { code: "stale" });
      // Freeze implicit cue times before adding explicit timings. A manual
      // edit keeps its text, style, ID, voice link and original position.
      const existing = captionSegments.map((cue, i) => ({ ...cue, start: captionTimeline[i].start, end: captionTimeline[i].end }));
      const merged = mergeRecognizedCaptions(existing, cues);
      const added = merged.length - existing.length;
      if (!added) return 0;
      checkpointHistory();
      pauseForTimelineEdit();
      setCaptionSegments(merged);
      if (!script.trim() || script === getCaptionScript(existing)) setScript(getCaptionScript(merged));
      setCaptionsEnabled(true);
      setTrackVisibility(state => ({ ...state, caption: true }));
      setSelectedTrack("caption");
      const oldIds = new Set(existing.map(cue => cue.id));
      const first = merged.find(cue => !oldIds.has(cue.id));
      setSelectedSegmentId(first.id);
      seekTo(first.start, { immediate: true });
      return added;
    },
  } : null;
  const agentAi = useTimelineAiProcessor({ imageUrlRefs, voiceBusy: status === "generating" });
  const [confirmTranscription, transcriptionDialog] = useAnnaTranscriptionApproval(activeLanguage);
  const webMcp = useWebMcpEditor({
    confirmTranscription: anna.enabled ? confirmTranscription : undefined,
    deferReview: anna.enabled && activeTool === "smart" && smartMode === "chatcut",
    selectedTrack, selectedVisualSegmentId, selectedVisualOverlayId,
    language: activeLanguage, voiceCatalog: agentAi.voiceCatalog, generateAnimation: agentAi.generateAnimation, generateImage: agentAi.generateImage, generateVideo: agentAi.generateVideo, commitAiAssets: ids => setUserAssets(items => [...webMcp.aiAssets().filter(asset => ids.includes(asset.id) && !items.some(item => item.id === asset.id)), ...items]), processAi: agentAi.process, discardAiAsset: agentAi.discard, prepareAi: agentAi.prepare, releaseAi: agentAi.release, aiSupport: agentAi.supports, visualSegments, visualOverlaySegments, audioSegments, musicSegments,
    sourceAudioBlob, musicBlob, audioBlob, rippleEditing, getProjectSnapshot,
    assets: userAssets, getRuntimeProject: getBrowserRuntimeProject,
    currentTime, duration: exportContentDuration, historySignature,
    createArchive: createCurrentArchive, download: downloadBlob, notify,
    exportVideo: handleExportVideo, exportSettings, exportContentDuration, ratio, exporting,
    applyReview: applyBrowserReview,
    sampleMedia: (input, options) => sampleEditorMedia(videoCompositionContext, input, options),
    runDepthTask: (request, execution) => cinematicDepth.analyze({
      output: request.kind === "depth-map" ? "depth-map" : "relight", quality: request.quality,
      inverted: request.inverted ?? false, reanalyze: request.reanalyze,
    }, { ...execution, onAssetReady: (draft) => {
      execution.validateSource();
      // Agent output stays in My assets until a separate reviewed insertion.
      const asset = handleDepthMapAssetReady(draft);
      return { id: asset.id, duration: asset.duration, width: asset.width, height: asset.height };
    } }),
    commitAiVoiceAssets: ({ items }, { signal } = {}) => {
      if (signal?.aborted) throw Object.assign(new Error("CANCELLED"), { name: "AbortError" });
      const assets = items.map((item) => {
        const id = crypto.randomUUID(); const src = URL.createObjectURL(item.blob);
        imageUrlRefs.current.add(src);
        return { id, type: "audio", kind: "voiceover", name: item.name, text: item.text,
          voiceId: item.voiceId, blob: item.blob, src, previewSrc: src, generated: true,
          duration: item.decoded.duration, peaks: item.decoded.peaks };
      });
      setUserAssets((current) => [...assets, ...current]);
      setActiveTool("media"); setMediaTab("mine");
      if (assets[0]) setSelectedLibraryAssetId(assets[0].id);
      return assets.map(({ id, duration }) => ({ id, duration }));
    },
    undo: () => { pauseTimelineMedia(); undo(); },
    seek: (time) => { pauseTimelineMedia(); setIsPlaying(false); seekTo(time, { immediate: true }); },
    isBusy: () => Boolean(isProjectImporting() || projectImportProgress || anna.job || anna.draft?.busy || anna.session?.busy || exporting || timelineClipDragRef.current || pointerAssetDragRef.current ||
      isDragging || draggedAssetId || visualSegments.some((clip) => clip.preparing) ||
      visualOverlaySegments.some((clip) => clip.preparing) || visionJob.running || avatarJob.running || autoEdit.job.running || speechBusy || silenceRemoval.job.running),
  });

  const whenLocalAiIdle = action => (...args) => {
    if (webMcp.isAiRunning()) return notify(webMcp.t("busy"));
    return action(...args);
  };
  const voiceEditor = createVoiceEditor(webMcp, () => ({
    activeTool, mediaTab, voiceTab, smartMode, selectedTrack,
    selectedClipId: ({image: selectedVisualSegmentId, overlay: selectedVisualOverlayId, caption: selectedSegmentId, audio: selectedAudioSegmentId, sticker: selectedStickerSegmentId, music: selectedMusicSegmentId, source: selectedSourceAudioSegmentId})[selectedTrack] || null,
    playhead: currentTime, language: activeLanguage,
  }), (destination, [tool, tab]) => {
    if (tool === "settings") { setShowSettings(true); return; }
    if (tool === "export") { setShowExportMenu(true); return; }
    setActiveTool(tool);
    if (tool === "media" && tab) setMediaTab(tab);
    if (tool === "audio" && tab) { setVoiceTab(tab); setSelectedTrack(""); setMobilePanelOrigin(""); setMobileInspectorSection(""); }
    if (tool === "smart" && tab) setSmartMode(tab);
    if (isCompactViewport) changeMobilePanel("inspector");
  }, action => {
    if (action === "undo") { pauseTimelineMedia(); undo(); }
    else if (action === "redo") { pauseTimelineMedia(); redo(); }
    else if (action === "play" && !isPlaying || action === "pause" && isPlaying) handlePlayToggle();
  });

  const chatCutActive = anna.enabled && activeTool === "smart" && smartMode === "chatcut";
  const [chatCutRetained, setChatCutRetained] = useState(false);
  useEffect(() => {
    if (chatCutActive) { setChatCutRetained(true); return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setChatCutRetained(false); return; }
    const timer = window.setTimeout(() => setChatCutRetained(false), 180);
    return () => window.clearTimeout(timer);
  }, [chatCutActive]);
  const chatCutVisible = chatCutActive || chatCutRetained;
  const chatCutClosing = !chatCutActive && chatCutRetained;

  const desktopSelectionId = ({ image: selectedVisualSegmentId, overlay: selectedVisualOverlayId, caption: selectedSegmentId, audio: selectedAudioSegmentId, sticker: selectedStickerSegmentId, source: selectedSourceAudioSegmentId, music: selectedMusicSegmentId })[selectedTrack];
  const templateTracksBlocked = selectedTemplate?.requiredTracks.some(
    (track) => trackLocks[track] || trackVisibility[track] === false,
  );
  const shouldAppendTemplate = (mainAsset) => {
    if (!visualSegments.length) return false;
    return visualSegments.length !== 1
      || !isUntouchedTemplateSource(visualSegments[0], mainAsset)
      || Boolean(visualOverlaySegments.length || effectClips.length || timelineMarkers.length
        || captionSegments.length || stickerSegments.length || audioSegments.length || sourceAudioBlob
        || musicBlob || script.trim() || selectedFilterId !== "none"
        || Object.keys(visionRecords).length || Object.keys(depthRecords).length);
  };
  function attachTemplateAudio(clips) {
    return clips.map((clip) => {
      const url = URL.createObjectURL(clip.blob);
      imageUrlRefs.current.add(url);
      return { ...clip, url };
    });
  }
  const applyTimelineTemplate = ({ assets, bpm, music, builtInMusic, intro }) => {
    if (!selectedTemplate || templateTracksBlocked) return;
    const copy = templateCopy(activeLanguage);
    const isCard = selectedTemplate.id === CARD_ROTATION_ID;
    const previous = shouldAppendTemplate(assets.main) ? visualSegments : [];
    const start = getVisualSegmentsTotal(previous);
    if (start + selectedTemplate.getDuration(bpm) > MAX_TIMELINE_DURATION_SECONDS) {
      notify(copy.tooLong);
      return;
    }
    if (intro?.personalized) {
      const src = URL.createObjectURL(intro.blob);
      imageUrlRefs.current.add(src);
      intro = { ...intro, src };
    }
    const targetRatio = !previous.length && (selectedTemplate.aspectRatio || ((!visualSegments.length || isCard) ? "1:1" : null));
    const canAddMusic = !musicBlob && !trackLocks.music && trackVisibility.music !== false;
    const result = createTemplateComposition(selectedTemplate, {
      assets, bpm, intro, language: activeLanguage, start, ratio, targetRatio,
      overlays: visualOverlaySegments, markers: timelineMarkers, builtInMusic: canAddMusic && builtInMusic,
      audioSegments, trackLocks, trackVisibility,
    });
    music = result.music || music;
    checkpointHistory();
    pauseForTimelineEdit();
    if (targetRatio) {
      autoRatioSourceKeyRef.current = getAutoRatioSourceKey(result.visualSegments);
      setRatioId(targetRatio);
    }
    if (music && canAddMusic) {
      replaceMusic(music.blob, music.duration, music.peaks || [], music.name, "", { start, focusAudio: false });
      setMusicSegments((items) => items.map((item) => {
        const duration = Math.min(item.duration, result.duration);
        return { ...item, duration, sourceDuration: duration, ...(builtInMusic ? { volume: music.volume } : {}) };
      }));
    }
    setTimelineMarkers((items) => [...items, ...result.markers]);
    setVisualOverlaySegments((items) => [...items, ...result.overlays]);
    setEffectClips((items) => [...items, ...result.effects]);
    if (result.audio.length) {
      const clips = attachTemplateAudio(result.audio);
      setAudioSegments((items) => [...items, ...clips]);
    }
    const selectedIndex = getVisualSegmentIndexAtTime(result.visualSegments, result.previewTime - start);
    commitVisualSegments([...previous, ...result.visualSegments], result.message, previous.length + selectedIndex);
    // Publish the new clock and the clips together. seekTo still sees the
    // old timeline until React commits, and would clamp a newly appended time.
    currentTimeRef.current = result.previewTime;
    setCurrentTime(result.previewTime);
    setPlayheadRevealRequest(result.visualSegments[0].id);
    setShowFirstVisualGuide(false);
    changeMobilePanel("");
  };
  const canReplaceVisual = (track, id) => {
    if (trackLocks[track] || (track !== "image" && track !== "overlay")) return false;
    if (track === "image") return visualSegments.some((item) => item.id === id && !item.preparing);
    const lanes = packTimedSegmentsIntoLanes(visualOverlaySegments, { preferredLaneKey: "lane" });
    const lane = lanes.findIndex((row) => row.some((item) => item.id === id && !item.preparing));
    return lane >= 0 && !trackLocks[`overlay-${lane}`];
  };
  const openVisualReplacement = (track, id) => {
    if (!canReplaceVisual(track, id)) return;
    pauseForTimelineEdit();
    setVisualReplacement({ track, id });
  };
  const replacementClip = visualReplacement && (visualReplacement.track === "overlay" ? visualOverlaySegments : visualSegments)
    .find((clip) => clip.id === visualReplacement.id);
  const applyVisualReplacement = (asset, timing) => {
    if (!replacementClip || !canReplaceVisual(visualReplacement.track, replacementClip.id)) return;
    const overlay = visualReplacement.track === "overlay";
    const keepSourceAudio = !overlay && linkedSourceAudioSegments.some((item) => item.id === replacementClip.id);
    const next = replaceVisualClipMedia(replacementClip, asset, timing, { frame: ratio, overlay, keepSourceAudio });
    const message = replacementCopy(activeLanguage).done;
    const index = visualSegments.findIndex((item) => item.id === next.id);
    const start = overlay ? next.start : visualTimeline[index].start;
    const preview = currentTime >= start && currentTime < start + next.duration
      ? currentTime : start + next.duration / 2;
    checkpointHistory();
    pauseForTimelineEdit();
    if (overlay) {
      setVisualOverlaySegments((items) => items.map((item) => item.id === next.id ? next : item));
      setSelectedVisualOverlayId(next.id);
      setSelectedTrack("overlay");
      notify(message);
    } else {
      const items = visualSegments.map((item) => item.id === next.id ? next : item);
      autoRatioSourceKeyRef.current = getAutoRatioSourceKey(items);
      commitVisualSegments(items, message, index);
    }
    currentTimeRef.current = preview;
    setCurrentTime(preview);
    setPlayheadRevealRequest(crypto.randomUUID());
    setSelectedTemplateId("");
    setVisualReplacement(null);
  };
  const desktopSelectionLocked = Boolean(trackLocks[selectedTrack]
    || (selectedTrack === "audio" && isTimedSegmentLaneLocked(audioSegments, selectedAudioSegmentId, trackLocks))
    || (selectedTrack === "overlay" && isTimedSegmentLaneLocked(visualOverlaySegments, selectedVisualOverlayId, trackLocks, "overlay")));
  const audioWorkspace = activeTool === "audio" ? (() => {
    const visualChoices = [
      ...visualSegments.flatMap((clip, index) => clip.type === "video"
        ? [{ ...clip, track: "image", start: visualTimeline[index]?.start ?? 0 }] : []),
      ...visualOverlaySegments.filter(clip => clip.type === "video").map(clip => ({ ...clip, track: "overlay" })),
    ];
    const pictureAudio = picture => {
      if (!picture) return null;
      const source = picture.track === "image" && linkedSourceAudioSegments.find(piece => piece.id === picture.id);
      const routed = audioSegments.find(piece => piece.id === picture.sourceAudioRoutedToAudioSegmentId);
      const identity = { visualId: picture.id, visualTrack: picture.track };
      if (source) return { ...source, ...identity, track: "source", name: picture.name,
        blob: sourceAudioBlob, peaks: sourceAudioPeaks, peaksDuration: sourceAudioDuration };
      if (routed) return { ...routed, ...identity, track: "audio" };
      return { ...picture, ...identity };
    };
    const selectedPicture = visualChoices.find(clip => clip.track === selectedTrack && clip.id ===
      (selectedTrack === "image" ? selectedVisualSegmentId : selectedVisualOverlayId));
    const voiceovers = audioSegments.filter(clip => clip.voiceId || /voice|narration|record/.test(clip.sourceKind || ""))
      .map(clip => ({ ...clip, track: "audio", isVoice: true }));
    const selected = pictureAudio(selectedPicture) || (selectedAudioToolTarget && {
      ...selectedAudioToolTarget, id: selectedAudioToolTarget.segmentId,
      isVoice: selectedTrack === "audio" && voiceovers.some(clip => clip.id === selectedAudioToolTarget.segmentId),
    });
    const audioAtPlayhead = audioSegments.find(clip => currentTime >= clip.start && currentTime < clip.start + clip.duration)
      || audioSegments[0];
    const musicAtPlayhead = musicSegments.find(clip => currentTime >= clip.start && currentTime < clip.start + clip.duration)
      || musicSegments[0];
    const fallback = pictureAudio(visualChoices.find(clip => clip.track === "image" && clip.id === previewVisualSegment?.id) || visualChoices[0])
      || (sourceAudioBlob && { id: "source-audio", track: "source", name: sourceAudioName, blob: sourceAudioBlob,
        start: sourceAudioStart, duration: sourceAudioDuration, peaks: sourceAudioPeaks })
      || (audioAtPlayhead && { ...audioAtPlayhead, track: "audio",
        isVoice: voiceovers.some(clip => clip.id === audioAtPlayhead.id) })
      || (musicBlob && {
        ...(musicAtPlayhead || { id: "music-audio", start: musicStart, duration: musicDuration, peaks: musicPeaks }),
        track: "music", blob: musicBlob, name: musicName || t("musicTrack"),
      });
    return {
      selected, fallback, visualChoices, voiceovers, currentTime, playing: isPlaying,
      onImport: () => fileInputRef.current?.click(),
      onSelect: clip => {
        setSelectedTrack(clip.track);
        if (clip.track === "image") setSelectedVisualSegmentId(clip.id);
        else setSelectedVisualOverlayId(clip.id);
        seekTo(clip.start);
      },
      onSelectVoice: id => {
        setSelectedTrack("audio");
        setSelectedAudioSegmentId(id);
      },
      onPlay: clip => {
        const start = clip.start || 0;
        if (!isPlaying && (currentTimeRef.current < start || currentTimeRef.current >= start + clip.duration)) {
          seekTo(start, { immediate: true });
        }
        handlePlayToggle();
      },
    };
  })() : null;

  return (
    <main className={`app-shell ${chatCutVisible ? "is-chatcut" : ""} ${chatCutClosing ? "is-chatcut-closing" : ""} ${isCompactViewport ? "is-compact-workspace" : ""} ${mobilePanel ? `mobile-panel-${mobilePanel}` : ""} ${isCompactViewport && mobileInspectorSection ? `mobile-section-${mobileInspectorSection}` : ""} ${isCompactViewport && mobileInspectorSection === "mask" && (selectedVisualOverlay || selectedVisualSegment)?.mask?.type && (selectedVisualOverlay || selectedVisualSegment).mask.type !== "none" ? "mobile-mask-active" : ""} ${mobilePanelClosing ? "is-mobile-panel-closing" : ""}`} lang={activeLanguage} onDragOver={(event) => {
      if (event.dataTransfer?.types?.includes("Files")) event.preventDefault();
    }} onDrop={async (event) => {
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      const target = event.target.closest?.("[data-asset-drop-track]");
      const track = target?.dataset.assetDropTrack;
      if (files.length === 1 && getMediaFileKind(files[0]) === "audio" && ["music", "audio", "source"].includes(track)) {
        const audio = { type: "audio" };
        const destination = resolveAssetDropTrack(audio, track);
        if (!canDropAssetOnTrack(audio, destination)) { notify(t("assetTrackMismatch")); return; }
        // Read the drop point now. A long decode must not move it to the
        // playhead or reset it to zero, nor override a newly locked track.
        const placement = resolveAudioDrop(event, audio, target, destination);
        handleFiles(files, {
          autoAdd: false, quiet: true,
          onAudioReady: asset => applyAssetToTrack(asset, destination, placement),
        });
        return;
      }
      handleFiles(files);
    }}>
      {generationPlugins.generatedVideoPreview && <ChatCutMediaPreview
        asset={generationPlugins.generatedVideoPreview} language={activeLanguage}
        autoPlay onClose={generationPlugins.closeGeneratedVideoPreview}
      />}
      {activeTool === "workflow" && ["canvas", "storyboard", "blockout"].includes(smartMode) && <WorkflowWorkspace
        key={`${smartMode}:${anna.session?.state?.projectId || "local"}`}
        kind={smartMode} language={activeLanguage} projectId={anna.session?.state?.projectId || "local"}
        anna={anna.enabled} assets={userAssets} editor={webMcp} generationPlugins={generationPlugins}
        onCommitAssets={assets => { for (const asset of assets) imageUrlRefs.current.add(asset.src); setUserAssets(items => [...assets.filter(asset => !items.some(item => item.id === asset.id)), ...items]); }}
        onClose={() => setSmartMode("auto-edit")}
      />}
      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime,video/x-matroska,.mkv,.mka,audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/ogg,audio/flac,.ac3"
        multiple
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = "";
          event.target.blur();
        }}
      />
      <Topbar
        voiceCall={anna.enabled ? <AnnaVoiceCall speechEditor={speech} language={activeLanguage} projectId={anna.session?.state?.projectId} editor={voiceEditor} inspectMedia={(input, options) => sampleChatCutMedia(userAssets, input, options)} /> : null}
        proxySource={previewVisualType === "video" ? previewVisualSrc : ""}
        proxyPlaybackSrc={previewPlaybackSrc}
        desktopActions={{
          importMedia: () => fileInputRef.current?.click(),
          duplicate: handleDuplicateTrack, delete: handleDeleteTrack, split: handleCutTrack,
          hasClips: Boolean(visualSegments.length || visualOverlaySegments.length || captionSegments.length || audioSegments.length || stickerSegments.length || musicSegments.length || sourceAudioBlob),
          hasSelection: Boolean(desktopSelectionId),
          selectionLocked: desktopSelectionLocked,
          canMainEdit: Boolean(imageSrc && !trackLocks.image),
          canSplit: Boolean(imageSrc || desktopSelectionId) && !(desktopSelectionId ? desktopSelectionLocked : trackLocks.image),
          canSpeedEdit: selectedTrack === "image" && selectedVisualSegment?.type === "video" && !trackLocks.image,
          canVideoEdit: Boolean((selectedTrack === "overlay" ? selectedVisualOverlay : selectedTrack === "image" ? selectedVisualSegment : null)?.type === "video" && !desktopSelectionLocked),
          canLink: !trackLocks.caption && captionSegments.some(caption => audioSegments.some(audio => audio.id === caption.detachedAudioSegmentId)),
          canUnlink: !trackLocks.caption && captionSegments.some(caption => audioSegments.some(audio => audio.id === caption.audioSegmentId)),
          speed: () => {
            const segment = selectedTrack === "overlay" ? selectedVisualOverlay : selectedVisualSegment;
            if (!segment || trackLocks[selectedTrack]) return;
            setActiveTool("media");
            setDesktopInspectorRequest({ segmentId: segment.id, tab: "speedCurve", revision: Date.now() });
          },
        }}
        t={t}
        compactRail={compactRail}
        setCompactRail={setCompactRail}
        lastSaved={lastSaved}
        annaSession={anna.enabled ? anna.session : null}
        undo={undo}
        redo={redo}
        ratio={ratio}
        ratioId={ratioId}
        showRatioMenu={showRatioMenu}
        setShowRatioMenu={setShowRatioMenu}
        setRatioId={(nextRatioId) => {
          setRatioId(nextRatioId);
          setFitModeFromUser("contain");
        }}
        notify={notify}
        isPlaying={isPlaying}
        handlePlayToggle={handlePlayToggle}
        imageSrc={imageSrc}
        exporting={exporting}
        handleExportVideo={handleExportVideo}
        showExportMenu={showExportMenu}
        setShowExportMenu={setShowExportMenu}
        exportSettings={exportSettings}
        setExportSettings={setExportSettings}
        timelineDuration={exportContentDuration}
        captionOverrun={showExportMenu ? getCaptionOverrun(captionSegments, captionTimeline, imageDuration,
          captionsEnabled && trackVisibility.caption !== false && trackVisibility.image !== false && visualSegments.length
          && exportSettings.captions !== "none", Number(exportSettings.frameRate) || 30) : null}
        onReviewCaption={cue => {
          revealInspector("caption"); setSelectedSegmentId(cue.id); seekTo(cue.start);
        }}
        showSettings={showSettings}
        setShowSettings={setShowSettings}
        activeLanguage={activeLanguage}
        setUiLanguage={setUiLanguage}
        captionsEnabled={captionsEnabled}
        setCaptionsEnabled={setCaptionsEnabled}
        trackVisibility={trackVisibility}
        toggleTrackVisibility={toggleTrackVisibility}
        showFileMenu={showFileMenu}
        setShowFileMenu={setShowFileMenu}
        handleNewProject={handleNewProject}
        handleExportProject={handleExportProject}
        handleImportProject={handleImportProject}
        projectFileInputRef={projectFileInputRef}
      />

      {chatCutVisible && <ChatCut
        montageTemplate={montageTemplate?.projectId === anna.session?.state?.projectId ? montageTemplate : null}
        montageSourceIds={visualSegments.map(item => item.assetId || item.id)}
        montageMusicBlob={musicBlob}
        onClearMontage={() => setMontageTemplate(null)}
        onStartMontage={id => setMontageTemplate(value => value?.requestId === id ? { ...value, requestId: null } : value)}
        speechEditor={speech} generationPlugins={generationPlugins} closing={chatCutClosing} projectId={anna.session?.state?.projectId} key={anna.session?.state?.projectId || "startup"} language={activeLanguage} editor={webMcp} assets={userAssets} onPasteFiles={files => handleFiles(files, { autoAdd: false })} onAssetPointerDown={handleAssetPointerDown} onImport={() => fileInputRef.current?.click()} inspectMedia={(input, options) => sampleChatCutMedia(userAssets, input, options)} hasMedia={exportContentDuration > 0} onClose={() => { setSpeechClipId(""); setSmartMode("browser-captions"); }} captureFrame={() => {
        try {
          const source = previewVisualType === "video" ? previewVideoRef.current : previewCanvasRef.current?.querySelector(".visual-media-layer > img:not(.smart-frame-fill-background)");
          const width = source?.videoWidth || source?.naturalWidth;
          const height = source?.videoHeight || source?.naturalHeight;
          if (!width || !height || !trackVisibility.image || source?.seeking || (previewVisualType === "video" && source.readyState < 2)) return null;
          const canvas = document.createElement("canvas");
          const scale = Math.min(1, 960 / Math.max(width, height));
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));
          canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL("image/jpeg", 0.8);
        } catch { return null; }
      }} />}
      {transcriptionDialog}
      <WebMcpReview agent={webMcp.reviewAgent} language={activeLanguage} />
      <ProjectImportOverlay progress={projectImportProgress} language={activeLanguage} />
      {anna.enabled && anna.session.state.recovery && !shouldShowLanguageIntro ? <AnnaRecoveryDialog session={anna.session} language={activeLanguage} /> : null}
      <section className={`editor-grid ${compactRail ? "is-compact-rail" : ""}`}>
        <EditorSidebar model={{
          trackLocks, activeLanguage, activeTool, anna, speech, analyzeCurrentVisual, analyzeEffectVisual, audioBlob, audioDuration,
          builtInAssets, captionPosition, captionSegments, captionSize, captionStyle,
          captionStylePresetId, captionStylePresets,
          captionTargetDuration, captionsEnabled, clearMusicTrack, clearSourceAudioTrack,
          compactRail, currentSegmentIndex, deleteCaptionSegment,
          deleteUserAsset, downloadBlob, draggedAssetId,
          estimatedDuration, fileInputRef, generateCaptionsFromSourceAudio: whenLocalAiIdle(generateCaptionsFromSourceAudio), handleAssetClick,
          handleAssetPointerDown, handleCaptionPositionChange, handleFiles, handleStickerClick, confirmStickerSelection,
          onMontageTemplate: template => {
            setMontageTemplate({ ...template, requestId: template.id === "custom" ? null : crypto.randomUUID(),
              projectId: anna.session?.state?.projectId });
            setActiveTool("smart");
            setSmartMode("chatcut");
          },
          setSmartMode: (mode) => {
            showToolInspector();
            setSmartMode(mode);
          },
          imageSrc, isDragging, mediaTab, musicBlob, musicDuration, musicName, musicVolume,
          libraryType, libraryQuery, setLibraryQuery, selectLibraryType, libraryStatus, libraryError, retryLibrary, libraryProvider,
          assetDownloadStates, prefetchLibraryAsset,
          notify, openAvatarPanel, previewVisionAnalysis, previewVisionKey, smartMode,
          openVoiceSynthesis: () => {
            showToolInspector();
            setSelectedAudioSegmentId("");
            setSelectedTrack("");
            setVoiceTab("synthesis");
            setMobilePanelOrigin("");
            setMobileInspectorSection("");
            if (isCompactViewport) changeMobilePanel("inspector");
          },
          previewVisionOptions, previewVisualSrc, previewVisualType, progress, script,
          seekTo, segments, selectTool, selectedCaptionSegment, selectedFilterId,
          selectedLibraryAssetId, selectedSegmentId, selectedStickerId, selectedTransitionId,
          selectedVoice: selectedVoiceProfile ? { ...selectedVoice, name: selectedVoiceProfile.name } : selectedVoice,
          setCaptionSegments, setCaptionSize, setCaptionStyle, setCaptionStylePresetId, setCaptionStylePresets, setCaptionsEnabled, setIsDragging,
          setMediaTab, setSelectedAudioSegmentId, setSelectedFilterId, setSelectedSegmentId,
          setSelectedStickerId, setSelectedTrack, setSelectedTransitionId, setVoiceTab,
          sourceAudioBlob, sourceAudioDuration, sourceAudioName, sourceAudioVolume, setSourceAudioVolume, setMusicVolume, status, t,
          selectedAudioToolTarget, audioWorkspace, vocalSeparationJob,
          syncCaptionPositions, toggleCaptionSegmentHidden, trOption, updateCaptionSegmentText,
          updateScript, userAssets, visionJob, aiMusic, smartFrame,
          selectedVisualSegment, selectedEffectSegment, effectAnalysis, effectRunning, effectProgress, effectPhase,
          effectsPanelMode,
          setEffectsPanelMode: (mode) => {
            showToolInspector();
            setEffectsPanelMode(mode);
          },
          cinematicDepth, photoParallaxDepth,
          effectClips, setEffectClips, selectedEffectClipId, setSelectedEffectClipId, currentTime,
          selectedTemplateId,
          selectTemplate: (id) => {
            showToolInspector();
            setSelectedTemplateId(id);
            if (isCompactViewport) changeMobilePanel("inspector");
          },
          visualLocalTime, updateSelectedVisualEffects, updateSelectedSubjectEffect, updateSelectedClickRipple, updateSelectedDriftingHalo, updateSelectedGlitch, updateSelectedBeatShake, removeSelectedSubjectEffect, miganRepair, hdRestoration, smartDenoise,
          mobilePanel, setMobilePanel: changeMobilePanel, applyAssetToTrack, handleGeneratedVector, generationPlugins, trackVisibility, isPlaying, pauseForTimelineEdit,
          showPluginInspector: () => {
            showToolInspector();
            if (isCompactViewport) changeMobilePanel("inspector");
          },
        }} />

        <PreviewStage
          timelineMarkers={timelineMarkers}
          effectClips={trackVisibility.effects === false ? [] : faceAttachments.previewClips}
          effectVision={previewVisionAnalysis}
          workflow={speech && {
            chat: () => { setSmartMode("chatcut"); selectTool("smart"); if (isCompactViewport) changeMobilePanel("tools"); },
            chatLabel: getChatCutCopy(activeLanguage).title,
            captions: () => speech.open("browser-captions"),
          }}
          alignmentPrimaryRange={previewVisualRange}
          alignmentMainRange={previewVisualSegment?.type === "video" ? previewVisualRange : null}
          alignmentLocks={trackLocks}
          alignmentReference={validPreviewFrameReference}
          onPreviewAlignment={({ track, segment: target, time, frame, box, action }) => {
            const segment = (track === "image" ? visualSegments : visualOverlaySegments).find(item => item.id === target.id);
            if (!segment) return;
            const start = track === "image" ? visualTimeline.find(item => item.id === segment.id)?.start : segment.start;
            if (action === "mark") {
              setPreviewFrameReference(capturePreviewFrame(segment, track, start, time));
              notify(t("previewReferenceSaved"));
              return;
            }
            if (action.startsWith("split-")) {
              const primary = trackVisibility.image && previewVisualSegment && previewVisualRange
                && time >= previewVisualRange.start && time < previewVisualRange.end ? previewVisualSegment : null;
              const overlays = trackVisibility.overlay ? visualOverlaySegments.filter(item => time >= item.start && time < item.start + item.duration)
                .sort((a, b) => (a.layer || 1) - (b.layer || 1)) : [];
              if ((primary && trackLocks.image) || (overlays.length && trackLocks.overlay)) return;
              const targets = [...(primary ? [{ ...primary, start: previewVisualRange.start }] : []), ...overlays];
              if (targets.length < 2) return;
              const arranged = arrangeSplitScreen(targets, targets.map(item => item.id), action.slice(6), frame, time);
              const updates = new Map(arranged.map(item => [item.id, item]));
              checkpointHistory();
              if (primary) setVisualSegments(items => items.map(item => item.id === primary.id ? { ...item,
                baseTransform: updates.get(item.id).baseTransform, keyframes: updates.get(item.id).keyframes,
                splitScreenRect: updates.get(item.id).splitScreenRect } : item));
              setVisualOverlaySegments(items => items.map(item => updates.get(item.id) || item));
              return;
            }
            if (trackLocks[track]) return;
            if (["start", "end", "playhead", "reference"].includes(action)) {
              if (track !== "overlay") return;
              const nextStart = alignedOverlayStart(action, segment, previewVisualSegment?.type === "video" ? previewVisualRange : null, time, validPreviewFrameReference);
              if (nextStart == null || Math.abs(nextStart - segment.start) < 1e-7) return;
              checkpointHistory();
              setVisualOverlaySegments(items => moveAlignedOverlay(items, segment.id, nextStart));
              seekTo(action === "reference" ? validPreviewFrameReference.time : Math.max(nextStart, Math.min(time, nextStart + segment.duration - 0.001)));
            } else {
              const changeFit = track === "image" && ["fit", "fill"].includes(action);
              const nextFit = action === "fit" ? "contain" : "cover";
              const aligned = alignPreviewSegment(segment, Math.max(0, time - start), action, frame,
                changeFit ? { x: 0, y: 0, width: frame.width, height: frame.height } : box);
              if (JSON.stringify(aligned) === JSON.stringify(segment) && (!changeFit || fitMode === nextFit)) return;
              checkpointHistory();
              if (changeFit) setFitMode(nextFit);
              (track === "image" ? setVisualSegments : setVisualOverlaySegments)(items => items.map(item => item.id === segment.id ? aligned : item));
            }
          }}
          t={t}
          previewShellRef={previewShellRef}
          previewCanvasRef={previewCanvasRef}
          previewVideoRef={previewVideoRef}
          timelineScrubbingRef={timelineScrubbingRef}
          onPreviewVideoTimeUpdate={previewVisionBaseAnalysis?.kind === "video-timeline" ? setPreviewVideoMediaTime : undefined}
          previewVisualSrc={previewVisualSrc}
          previewPlaybackSrc={previewPlaybackSrc}
          proxyAssets={previewProxyAssets}
          proxyBusy={isPlaying || exporting}
          previewVisualSegment={previewVisualSegment}
          primaryPreviewKey={currentPreviewKey}
          nextPreviewVideo={nextPreviewVideo}
          nextPreviewKey={nextPreviewKey}
          overlayPreviewQueue={overlayPreviewQueue}
          previewVisualRenderSrc={previewVisualRenderSrc}
          previewVisionMaskUrl={previewVisionMaskUrl}
          previewVisualType={previewVisualType}
          previewVisualMuted={shouldMuteEmbeddedVideoAudio(previewVisualSegment, {
            sourceAudioBlob,
            sourceAudioAssetId,
            sourceAudioLinked,
            linkedSegments: linkedSourceAudioSegments,
          })}
          previewTransition={previewTransition}
          visualEffects={visualAnimationPreview?.segmentId && visualAnimationPreview.segmentId === previewVisualSegment?.id
            ? { ...previewVisualSegment, animation: visualAnimationPreview.animation }
            : previewVisualSegment}
          subjectEffect={previewVisualSegment?.subjectEffect}
          subjectCutoutUrl={previewVisionAnalysis?.cutoutUrl || ""}
          cinematicDepth={previewVisualSegment?.cinematicDepth}
          photoParallax={previewVisualSegment?.photoParallax}
          depthAnalysis={previewDepthAnalysis}
          visualLocalTime={visualAnimationPreview?.segmentId && visualAnimationPreview.segmentId === previewVisualSegment?.id
            ? visualAnimationPreview.localTime
            : previewVisualLocalTime}
          visualMaskEditable={selectedTrack === "image" && Boolean(selectedVisualSegment) && visualCanvasEditMode === "mask"}
          onUpdateVisualMask={(mask) => updateSelectedVisualEffects({ mask })}
          timelineVisualSelected={selectedTrack === "image" && selectedVisualSegmentId === previewVisualSegment?.id
            && previewVisualFocus === `timeline:${selectedVisualSegmentId}`}
          visualTransformEditable={previewVisualFocus === `visual:${previewVisualSegment?.id ?? ""}` && visualCanvasEditMode !== "mask" && !isPlaying}
          onSelectVisual={() => {
            if (!previewVisualSegment?.id) return;
            setSelectedVisualSegmentId(previewVisualSegment.id);
            setSelectedVisualOverlayId("");
            selectTrackForInspector("image");
            setPreviewVisualFocus(`visual:${previewVisualSegment.id}`);
          }}
          onDeselectVisuals={() => {
            setPreviewVisualFocus("");
          }}
          onUpdateVisualTransform={(transform) => updateSelectedVisualEffects({ baseTransform: transform })}
          previewRatio={previewRatio}
          previewFrameStyle={previewFrameStyle}
          previewFrameSize={previewFrameSize}
          trackVisibility={trackVisibility}
          fileInputRef={fileInputRef}
          selectedFilter={activePreviewFilter}
          fitMode={previewVisualSegment?.fitMode || fitMode}
          ratioId={ratioId}
          setRatioId={(nextRatioId) => {
            setRatioId(nextRatioId);
            setFitModeFromUser("contain");
          }}
          visualObjectFit={previewVisualObjectFit}
          visualObjectPosition={previewVisualObjectPosition}
          backgroundRemoved={
            previewVisionOptions.removeBackground &&
            Boolean(previewVisionAnalysis?.cutoutUrl)
          }
          smartCropActive={Boolean(previewSmartCropRect)}
          smartFramePresentation={previewSmartCropRect?.presentation}
          smartFrameBackgroundPosition={previewSmartBackgroundPosition}
          setFitMode={(value) => {
            if (!previewVisualSegment?.fitMode) return setFitModeFromUser(value);
            if (trackLocks.image) return;
            const clipId = previewVisualSegment.id;
            setVisualSegments((items) => items.map((clip) => clip.id === clipId
              ? { ...clip, fitMode: typeof value === "function" ? value(clip.fitMode) : value }
              : clip));
          }}
          captionsEnabled={captionsEnabled}
          currentCaption={currentCaption}
          currentCaptions={currentCaptions}
          captionSize={captionSize}
          captionStyle={captionStyle}
          captionPlacement={effectiveCaptionPlacement}
          startCaptionDrag={startCaptionDrag}
          setActiveTool={setActiveTool}
          selectedSticker={previewSticker}
          stickers={previewStickers}
          selectedStickerId={selectedStickerSegment?.id ?? ""}
          stickerEditable
          onSelectSticker={selectCanvasStickerSegment}
          onUpdateSticker={updateCanvasStickerSegment}
          isPlaying={isPlaying}
          canPreview={canPreview}
          handlePlayToggle={handlePlayToggle}
          estimatedDuration={estimatedDuration}
          currentTime={currentTime}
          seekTo={seekTo}
          notify={notify}
          getDraggedAsset={getDraggedAsset}
          applyAssetToTrack={applyAssetToTrack}
          addVisualOverlay={addVisualOverlay}
          visualOverlays={previewVisualOverlaysWithDepth}
          timelineSelectedOverlayId={selectedTrack === "overlay" && previewVisualFocus === `timeline:${selectedVisualOverlayId}`
            ? selectedVisualOverlayId : ""}
          selectedVisualOverlayId={previewVisualFocus === `overlay:${selectedVisualOverlayId}` ? selectedVisualOverlayId : ""}
          onSelectVisualOverlay={(id) => {
            setSelectedVisualOverlayId(id);
            setSelectedVisualSegmentId("");
            selectTrackForInspector("overlay");
            setPreviewVisualFocus(`overlay:${id}`);
          }}
          onUpdateVisualOverlay={updateVisualOverlayById}
          visualOverlayMaskEditable={visualCanvasEditMode === "mask"}
          onUpdateVisualOverlayMask={(mask) => updateSelectedVisualOverlayEffects({ mask })}
          onReorderVisualOverlay={(id, direction) => setVisualOverlaySegments((items) => {
            const ordered = [...items].sort((a, b) => (a.layer || 1) - (b.layer || 1));
            const index = ordered.findIndex((item) => item.id === id);
            const target = Math.max(0, Math.min(ordered.length - 1, index + direction));
            if (index < 0 || index === target) return items;
            [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
            return ordered.map((item, layer) => ({ ...item, layer: layer + 1 }));
          })}
        />

        {speech && activeTool === "smart" && ["browser-captions", "remove-pauses", "fillers"].includes(smartMode)
          ? <aside className="voice-panel speech-inspector">
              <SpeechWorkspace speech={speech} mode={smartMode} onMode={speech.open}
                onBack={speech.editCaptions} backLabel={t("editCues")} />
            </aside> : inspectorTool === "templates" && selectedTemplate ? (
          <TemplateInspector key={selectedTemplateId} template={selectedTemplate} language={activeLanguage} closeLabel={t("close")} cancelLabel={t("cancel")}
            onClose={() => setSelectedTemplateId("")}
            draft={templateDrafts[selectedTemplateId] || {}}
            setDraft={(update) => setTemplateDrafts((drafts) => ({ ...drafts, [selectedTemplateId]: update(drafts[selectedTemplateId] || {}) }))}
            visualSegments={visualSegments} userAssets={userAssets}
            shouldAppend={shouldAppendTemplate} hasMusic={Boolean(musicBlob)}
            musicLocked={trackLocks.music || trackVisibility.music === false} blocked={templateTracksBlocked}
            onUpload={handleFiles} onApply={applyTimelineTemplate} />
        ) : inspectorTool === "specialEffects" ? (
        <TimelineEffectInspector onAlignmentStart={() => { if (isPlaying) { pauseTimelineMedia(); setIsPlaying(false); } }} visualSegments={visualSegments} currentTime={currentTime} onSeek={(time) => { pauseTimelineMedia(); setIsPlaying(false); seekTo(time, { immediate: true }); }} hasVisual={visualSegments.length>0} faceAttachments={faceAttachments} clips={effectClips} setClips={setEffectClips} selectedId={selectedTrack === "effects" ? selectedEffectClipId : ""} language={activeLanguage} t={t} locked={trackLocks.effects} onClose={() => setSelectedEffectClipId("")} />
        ) : <VoicePanel
          speech={speech}          captionHighlightDisabled={trackLocks.caption}
          t={t}
          activeTool={inspectorTool}
          captionVoiceFocusRequest={captionVoiceFocusRequest}
          status={status}
          statusText={statusText}
          voiceTab={voiceTab}
          setVoiceTab={setVoiceTab}
          script={script}
          updateScript={updateScript}
          selectedVoiceId={selectedVoiceId}
          setSelectedVoiceId={setSelectedVoiceId}
          selectedVoice={selectedVoice}
          filteredVoices={filteredVoices}
          voiceFilter={voiceFilter}
          setVoiceFilter={setVoiceFilter}
          showVoiceFilter={showVoiceFilter}
          setShowVoiceFilter={setShowVoiceFilter}
          speed={speed}
          setSpeed={setSpeed}
          volume={volume}
          setVolume={setVolume}
          progressPercent={progressPercent}
          audioBlob={audioBlob}
          generateVoiceover={whenLocalAiIdle(generateVoiceover)}
          downloadBlob={downloadBlob}
          favoriteVoiceIds={favoriteVoiceIds}
          setFavoriteVoiceIds={setFavoriteVoiceIds}
          voiceProfiles={voiceProfiles}
          addVoiceProfile={addVoiceProfile}
          removeVoiceProfile={removeVoiceProfile}
          toggleVoiceProfileFavorite={toggleVoiceProfileFavorite}
          selectedVoiceProfileId={selectedVoiceProfileId}
          setSelectedVoiceProfileId={setSelectedVoiceProfileId}
          recordedVoices={recordedVoices}
          recordingState={recordingState}
          recordingElapsed={recordingElapsed}
          startVoiceRecording={startVoiceRecording}
          stopVoiceRecording={stopVoiceRecording}
          historyItems={historyItems}
          useHistoryItem={useHistoryItem}
          setHistoryItems={setHistoryItems}
          notify={notify}
          audioUrl={audioUrl}
          audioSegments={audioSegments}
          captionSegments={captionSegments}
          selectedCaptionSegment={selectedCaptionSegment}
          captionVisualLinkDisabled={Boolean(trackLocks.caption || (!selectedCaptionSegment?.visualSegmentId && !captionVisualTarget))}
          toggleCaptionVisualLink={toggleCaptionVisualLink}
          audioVisualAssociation={audioVisualAssociation}
          stickerVisualAssociation={stickerVisualAssociation}
          selectedSegmentId={selectedSegmentId}
          setSelectedSegmentId={setSelectedSegmentId}
          currentSegmentIndex={currentSegmentIndex}
          captionTargetDuration={captionTargetDuration}
          updateCaptionSegmentText={updateCaptionSegmentText}
          alignCaptionToAudio={alignCaptionToAudio}
          linkCaptionAudio={linkCaptionAudio}
          unlinkCaptionAudio={unlinkCaptionAudio}
          toggleCaptionSegmentHidden={toggleCaptionSegmentHidden}
          deleteCaptionSegment={deleteCaptionSegment}
          importCaptionSegments={importCaptionSegments}
          addCaptionSegment={handleAddCaptionSegment}
          currentTime={currentTime}
          seekTo={seekTo}
          sourceAudioBlob={sourceAudioBlob}
          sourceAudioLinked={sourceAudioLinked}
          generateCaptionsFromSourceAudio={whenLocalAiIdle(generateCaptionsFromSourceAudio)}
          isGeneratingCaptions={status === "captioning"}
          automaticCaptionProgress={status === "captioning" ? progress : 0}
          avatarPanelOpen={avatarPanelOpen}
          smartMode={smartMode}
          aiMusic={aiMusic}
          autoEdit={autoEdit}
          anna={anna}
          uiLanguage={activeLanguage}
          captionStyle={captionStyle}
          setCaptionStyle={setCaptionStyle}
          setCaptionSegments={setCaptionSegments}
          smartFrame={smartFrame}
          analyzeCurrentVisual={analyzeCurrentVisual}
          analyzeEffectVisual={analyzeEffectVisual}
          hasVisual={Boolean(previewVisualSrc)}
          visualType={previewVisualType}
          audioDuration={audioDuration}
          avatarJob={avatarJob}
          generateAvatarAcceptanceFrame={generateAvatarAcceptanceFrame}
          faceSwap={faceSwap}
          selectedTrack={selectedTrack}
          selectedAudioSegment={selectedAudioSegment}
          selectedTrackAudioSegment={selectedAudioToolTarget}
          audioDuckingDisabled={selectedTrack === "music" ? Boolean(trackLocks.music) : selectedTrack === "source" ? Boolean(trackLocks.source || trackLocks.image) : selectedTrack === "image" ? Boolean(trackLocks.image) : selectedTrack === "overlay" ? Boolean(trackLocks.overlay) : isTimedSegmentLaneLocked(audioSegments, selectedAudioSegmentId, trackLocks)}
          audioProcessingDisabled={selectedTrack === "source" ? Boolean(trackLocks.source || trackLocks.audio || trackLocks.image) : selectedTrack !== "audio" || isTimedSegmentLaneLocked(audioSegments, selectedAudioSegmentId, trackLocks)}
          registerAudioProcessingUrl={url => imageUrlRefs.current.add(url)}
          mobileInspectorOrigin={mobilePanel === "inspector" ? mobilePanelOrigin : ""}
          desktopInspectorRequest={!isCompactViewport ? desktopInspectorRequest : null}
          mobileInspectorSection={isCompactViewport && mobilePanel === "inspector" ? mobileInspectorSection : ""}
          onCloseMobileInspector={() => changeMobilePanel("")}
          updateSelectedTrackAudioSegment={updateSelectedTrackAudioSegment}
          deleteSelectedTrackAudioSegment={() => handleDeleteTrack()}
          updateAudioSegment={updateAudioSegment}
          toggleAudioSegmentReverse={toggleAudioSegmentReverse}
          deleteAudioSegment={deleteAudioSegment}
          onAnnaSpeechAssetReady={handleAnnaSpeechAssetReady}
          onVoiceColorAssetReady={handleVoiceColorAssetReady}
          onApplyVoiceColor={applyVoiceColorToSelectedAudio}
          onRestoreVoiceColor={restoreSelectedAudioVoiceColor}
          selectedVisualSegment={selectedVisualSegment}
          getColorScopeSource={(clipId) => {
            if (!trackVisibility.image || previewVisualSegment?.id !== clipId) return null;
            return previewVisualType === "video" ? previewVideoRef.current
              : previewCanvasRef.current?.querySelector(".visual-media-layer > img:not(.smart-frame-fill-background)");
          }}
          selectedStickerSegment={selectedStickerSegment}
          updateStickerSegment={updateSelectedStickerSegment}
          deleteStickerSegment={deleteSelectedStickerSegment}
          visualLocalTime={visualLocalTime}
          visualTimelineStart={selectedVisualRange?.start ?? 0}
          updateSelectedVisualEffects={updateSelectedVisualEffects}
          miganRepair={miganRepair}
          hdRestoration={hdRestoration}
          smartDenoise={smartDenoise}
          onPreviewAnimation={setVisualAnimationPreview}
          selectedFilterId={selectedFilterId}
          setSelectedFilterId={setSelectedFilterId}
          trOption={trOption}
          selectedVisualOverlay={selectedVisualOverlay}
          updateVisualOverlaySegment={(patch) => setVisualOverlaySegments((items) => items.map((item) => item.id === selectedVisualOverlayId ? { ...item, ...patch } : item))}
          updateVisualOverlayEffects={updateSelectedVisualOverlayEffects}
          setVisualCanvasEditMode={setVisualCanvasEditMode}
          deleteVisualOverlay={() => handleDeleteTrack()}
          applyVisualOverlayPreset={(id) => {
            const preset = getVisualOverlayPreset(id);
            if (preset) updateSelectedVisualOverlay(preset);
          }}
          effectSegment={selectedEffectSegment}
          effectAnalysis={effectAnalysis}
          effectRunning={effectRunning}
          effectProgress={effectProgress}
          effectPhase={effectPhase}
          effectsPanelMode={effectsPanelMode}
          cinematicDepth={cinematicDepth}
          updateSelectedCinematicDepth={updateSelectedCinematicDepth}
          photoParallaxDepth={photoParallaxDepth}
          updateSelectedPhotoParallax={updateSelectedPhotoParallax}
          updateSelectedSubjectEffect={updateSelectedSubjectEffect}
          updateSelectedClickRipple={updateSelectedClickRipple}
          updateSelectedBeatShake={updateSelectedBeatShake}
          updateSelectedGlitch={updateSelectedGlitch}
          updateSelectedDriftingHalo={updateSelectedDriftingHalo}
          removeSelectedSubjectEffect={removeSelectedSubjectEffect}
          lineArtLocalTime={Math.max(0, currentTime - depthTimelineStart)}
          onLineArtAssetReady={(draft) => { const asset = handleDepthMapAssetReady(draft); notify(t("lineArtAssetReady")); return asset; }}
          onOpticalFlowAssetReady={handleOpticalFlowAssetReady}
          generationPlugins={generationPlugins}
          generationAssets={userAssets}
          importReference={files => handleFiles(files, { autoAdd: false, quiet: true })}
        />}
      </section>

      <Timeline
        playheadRevealRequest={playheadRevealRequest}
        canReplaceVisual={canReplaceVisual}
        onReplaceVisual={openVisualReplacement}
        exportClip={handleExportClip}
        exportSelectedClips={handleExportSelectedClips}
        exporting={exporting}
        audioProcessingLabel={getAudioProcessingCopy(uiLanguage).processing}
        effectClips={effectClips} setEffectClips={setEffectClips} selectedEffectClipId={selectedTrack === "effects" ? selectedEffectClipId : ""} onSelectEffectClip={(id) => { setSelectedEffectClipId(id); selectTrackForInspector("effects"); setActiveTool("specialEffects"); changeMobilePanel("inspector"); }} effectLanguage={activeLanguage}
        timelineMarkers={timelineMarkers}
        setTimelineMarkers={setTimelineMarkers}
        t={t}
        trOption={trOption}
        notify={notify}
        undo={undo}
        redo={redo}
        handleDeleteTrack={handleDeleteTrack}
        handleDuplicateTrack={handleDuplicateTrack}
        handleCutTrack={handleCutTrack}
        rippleEditing={rippleEditing}
        setRippleEditing={setRippleEditing}
        canPreview={canPreview}
        handlePlayToggle={handlePlayToggle}
        isPlaying={isPlaying}
        handleAddSegment={handleAddSegment}
        handleRemoveSegment={handleRemoveSegment}
        adjustSelectedSegmentWeight={adjustSelectedSegmentWeight}
        timelineZoom={timelineZoom}
        setTimelineZoom={setTimelineZoom}
        selectedTrack={selectedTrack}
        setSelectedTrack={selectTrackForInspector}
        setActiveTool={tool => {
          // Timeline focus must not replace an open ChatCut conversation panel.
          if (!chatCutActive) setActiveTool(tool);
        }}
        openMobileInspector={(track, section = "") => {
          setMobilePanelOrigin(getMobileClipPanelOrigin(track));
          setMobileInspectorSection(section);
          changeMobilePanel("inspector");
        }}
        openMobileTools={() => changeMobilePanel("tools")}
        openMobileFilePicker={() => fileInputRef.current?.click()}
        requestCaptionVoiceFocus={() => setCaptionVoiceFocusRequest((request) => request + 1)}
        alignCaptionToAudio={alignCaptionToAudio}
        linkCaptionAudio={linkCaptionAudio}
        unlinkCaptionAudio={unlinkCaptionAudio}
        linkAllCaptionAudio={linkAllCaptionAudio}
        unlinkAllCaptionAudio={unlinkAllCaptionAudio}
        alignAudioCaptions={alignAudioCaptions}
        linkAudioToCaption={linkAudioToCaption}
        unlinkAudioCaptions={unlinkAudioCaptions}
        trackVisibility={trackVisibility}
        toggleTrackVisibility={toggleTrackVisibility}
        trackLocks={trackLocks}
        toggleTrackLock={toggleTrackLock}
        trackScrollRef={trackScrollRef}
        startTimelineSeek={startTimelineSeek}
        onMoveVisualKeyframe={(track, id, from, to) => {
          const overlay = track === "overlay";
          const segments = overlay ? visualOverlaySegments : visualSegments;
          const segment = segments.find((item) => item.id === id);
          if (!segment || trackLocks[track]) return;
          if (overlay) {
            const lane = packTimedSegmentsIntoLanes(segments, { preferredLaneKey: "lane" })
              .findIndex((items) => items.some((item) => item.id === id));
            if (trackLocks[`overlay-${lane}`]) return;
          }
          const keyframes = moveVisualKeyframe(segment.keyframes, from, to, segment.duration);
          if (keyframes === segment.keyframes) return;
          checkpointHistory();
          const update = overlay ? setVisualOverlaySegments : setVisualSegments;
          update((items) => items.map((item) => item.id === id
            ? { ...item, keyframes: moveVisualKeyframe(item.keyframes, from, to, item.duration) } : item));
        }}
        timelineDuration={timelineDuration}
        timelineContentDuration={Math.max(estimatedDuration, timelineHorizon, timelineMarkerEnd)}
        setTimelineHorizon={setTimelineHorizon}
        currentTime={currentTime}
        currentTimeRef={currentTimeRef}
        visualPlaybackStartTimeRef={visualPlaybackStartTimeRef}
        visualPlaybackStartedAtRef={visualPlaybackStartedAtRef}
        playbackDuration={estimatedDuration}
        previewVideoMediaTime={previewVideoMediaTime}
        playheadPercent={playheadPercent}
        snapGuide={snapGuide}
        setSnapGuide={setSnapGuide}
        assetDropTargetTrack={assetDropTargetTrack}
        assetDropPosition={assetDropPosition}
        assetDropPulseTrack={assetDropPulseTrack}
        assetDragPreview={assetDragPreview}
        draggedAssetType={getActiveDraggedAsset()?.type || assetDragPreview?.type || ""}
        draggedAssetDuration={getActiveDraggedAsset()?.duration || assetDragPreview?.duration || 0}
        handleTrackAssetDragOver={handleTrackAssetDragOver}
        handleTrackAssetDragLeave={handleTrackAssetDragLeave}
        handleTrackAssetDrop={handleTrackAssetDrop}
        handleVisualStyleDrop={handleVisualStyleDrop}
        activeTimelineClipDrag={activeTimelineClipDrag}
        showStickerTrack={showStickerTrack}
        stickerSegments={stickerSegments}
        setStickerSegments={setStickerSegments}
        currentStickerSegment={currentStickerSegment}
        selectedStickerSegmentId={selectedStickerSegmentId}
        setSelectedStickerSegmentId={setSelectedStickerSegmentId}
        stickerTimelineDrag={stickerTimelineDrag}
        imageSrc={imageSrc}
        displayedVisualSegments={displayedVisualSegments}
        setVisualSegments={setVisualSegments}
        renderedVisualTimeline={renderedVisualTimeline}
        visualType={visualType}
        currentVisualSegment={currentVisualSegment}
        selectedVisualSegmentId={selectedVisualSegmentId}
        currentVisualSegmentIndex={currentVisualSegmentIndex}
        visualOverlaySegments={visualOverlaySegments}
        selectedVisualOverlayId={selectedVisualOverlayId}
        setSelectedVisualOverlayId={setSelectedVisualOverlayId}
        setVisualOverlaySegments={setVisualOverlaySegments}
        builtInImageCaptionAvailable={autoEdit.support.availability === "available"}
        generateImageCaption={autoEdit.generateImageCaption}
        extractVideoSourceAudio={extractVideoSourceAudio}
        generateCaptionsFromAudioClip={speech ? ({ clip }) => speech.open("browser-captions", clip.id) : whenLocalAiIdle(generateCaptionsFromSourceAudio)}
        captionGenerationUnavailableLabel={""}
        separateAudioClipVocals={separateAudioClipVocals}
        audioProcessingBusy={vocalSeparationJob.running || status === "captioning"}
        setSelectedVisualSegmentId={setSelectedVisualSegmentId}
        seekTo={seekTo}
        suppressTimelineClipClickRef={suppressTimelineClipClickRef}
        startTimelineClipDrag={startTimelineClipDrag}
        startCaptionResize={startCaptionResize}
        startImageResize={startImageResize}
        startStickerSegmentMove={startStickerSegmentMove}
        startStickerSegmentResize={startStickerSegmentResize}
        displayedCaptionSegments={displayedCaptionSegments}
        displayedCaptionTimeline={displayedCaptionTimeline}
        setCaptionSegments={setCaptionSegments}
        currentCaptionSegment={currentCaptionSegment}
        selectedSegmentId={selectedSegmentId}
        setSelectedSegmentId={setSelectedSegmentId}
        captionTargetDuration={captionTargetDuration}
        sourceAudioVolume={sourceAudioVolume}
        sourceAudioAutoDuck={sourceAudioAutoDuck}
        onChangeAudioFade={(track, id, field, value) => {
          checkpointHistory();
          if (track === "source") {
            if (sourceAudioLinked && id !== "source-audio") {
              const key = field === "fadeIn" ? "sourceAudioFadeIn" : "sourceAudioFadeOut";
              setVisualSegments(items => items.map(item => item.id === id ? { ...item, [key]: value } : item));
            } else setSourceAudioFades(fades => ({ ...fades, [field]: value }));
          } else if (track === "image" || track === "overlay") {
            const update = track === "image" ? setVisualSegments : setVisualOverlaySegments;
            update(items => items.map(item => item.id === id ? { ...item, [field]: value } : item));
          } else if (track === "music") updateMusicSegment(id, { [field]: value });
          else updateAudioSegment(id, { [field]: value });
        }}
        sourceAudioFades={sourceAudioFades}
        audioFadeLanguage={activeLanguage}
        setSourceAudioVolume={setSourceAudioVolume}
        musicVolume={musicVolume}
        setMusicVolume={setMusicVolume}
        sourceAudioLinked={sourceAudioLinked}
        linkedSourceAudioSegments={linkedSourceAudioSegments}
        sourceAudioBlob={sourceAudioBlob}
        sourceAudioPeaks={sourceAudioPeaks}
        sourceAudioClipPercent={sourceAudioClipPercent}
        sourceAudioStartPercent={sourceAudioStartPercent}
        sourceAudioDuration={sourceAudioDuration}
        sourceAudioDragTargetLane={sourceAudioDragTargetLane}
        setSourceAudioStart={setSourceAudioStart}
        selectedSourceAudioSegmentId={selectedSourceAudioSegmentId}
        setSelectedSourceAudioSegmentId={setSelectedSourceAudioSegmentId}
        audioBlob={audioBlob}
        peaks={peaks}
        audioClipPercent={audioClipPercent}
        audioDuration={audioDuration}
        audioSegments={audioSegments}
        setAudioSegments={setAudioSegments}
        selectedAudioSegmentId={selectedAudioSegmentId}
        setSelectedAudioSegmentId={setSelectedAudioSegmentId}
        startAudioSegmentMove={startAudioSegmentMove}
        startSourceAudioMove={startSourceAudioMove}
        musicBlob={musicBlob}
        musicSegments={musicSegments}
        setMusicSegments={setMusicSegments}
        setMusicStart={setMusicStart}
        selectedMusicSegmentId={selectedMusicSegmentId}
        setSelectedMusicSegmentId={setSelectedMusicSegmentId}
        musicPeaks={musicPeaks}
        musicStartPercent={musicStartPercent}
        musicDuration={musicDuration}
        startMusicMove={startMusicMove}
      />

      {mobilePanel && !(mobilePanel === "inspector" && isCompactViewport && mobileInspectorSection) ? (
        <header className="mobile-sheet-nav">
          <strong>{({
            transform: t("visualTabTransform"),
            mask: t("visualTabMask"),
            filters: t("visualTabEffects"),
            animation: t("visualTabAnimation"),
            speed: t("visualTabSpeed"),
            vector: t("vectorProperties", "矢量"),
            timing: t("overlayTiming", "层级与时长"),
            repair: t("repairTab"),
            effects: t("effects"),
            caption: t("caption"),
            voice: t("aiVoice"),
            audio: t("mobileClipAudio"),
            fade: t("mobileClipFade"),
            "voice-color": t("voiceColorTab", "音色"),
            processing: getAudioProcessingCopy(uiLanguage).processing,
            sticker: t("stickerProperties"),
          }[mobileInspectorSection]) || (mobilePanelOrigin === "audio-clip"
            ? t("audioClipProperties")
            : mobilePanelOrigin === "sticker-clip"
              ? t("stickerProperties")
              : mobilePanelOrigin === "visual-clip"
                ? t("visualPanelTitle")
                : mobilePanelOrigin === "overlay-clip"
                  ? t("pictureInPicture", "画中画")
                  : mobilePanelOrigin === "caption-clip"
                    ? t("caption")
                    : activeTool === "specialEffects" ? SPECIAL_EFFECTS_LABELS[activeLanguage] : activeTool === "templates" ? templateCopy(activeLanguage).title : t(activeTool))}</strong>
          <div className="mobile-sheet-nav-actions">
            {!mobilePanelOrigin.endsWith("-clip") ? <div className="mobile-sheet-tabs" role="tablist" aria-label={t("mobilePanelView")}>
              <button className={mobilePanel === "tools" ? "is-active" : ""} type="button" role="tab" aria-selected={mobilePanel === "tools"} onClick={() => changeMobilePanel("tools")}>{t("mobileDrawerTools")}</button>
              <button className={mobilePanel === "inspector" ? "is-active" : ""} type="button" role="tab" aria-selected={mobilePanel === "inspector"} onClick={() => changeMobilePanel("inspector")}>{t("properties")}</button>
            </div> : null}
            <button className="mobile-sheet-close" type="button" aria-label={t("close", "关闭")} onClick={() => changeMobilePanel("")}><X size={20} /></button>
          </div>
        </header>
      ) : null}
      {mobilePanel ? <button className="mobile-sheet-backdrop" type="button" aria-label={t("close", "关闭")} onClick={() => changeMobilePanel("")} /> : null}

      {replacementClip ? <VisualReplacementDialog key={replacementClip.id} language={activeLanguage} t={t}
        clip={replacementClip}
        assets={[...new Map([...getTimelineVisualAssets([...visualSegments, ...visualOverlaySegments]), ...userAssets]
          .filter((asset) => asset.type === "image" || asset.type === "video")
          .map((asset) => [asset.id, asset])).values()]}
        onUpload={handleFiles} onClose={() => setVisualReplacement(null)} onReplace={applyVisualReplacement} /> : null}
      <AssetDragPreview preview={assetDragPreview} t={t} />
      <MiganRepairDialog
        repair={miganRepair}
        segment={selectedVisualSegment}
        t={t}
        onApplied={() => changeMobilePanel("")}
      />
      <DetailRestorationDialog
        restoration={hdRestoration}
        segment={hdRestoration.sourceSegment || selectedVisualSegment}
        t={t}
        onApplied={() => changeMobilePanel("")}
      />
      <SmartDenoiseDialog
        denoise={smartDenoise}
        segment={smartDenoise.sourceSegment || selectedVisualSegment}
        t={t}
        onApplied={() => changeMobilePanel("")}
      />
      <ExportProgressOverlay
        exporting={exporting || Boolean(clipExportBatch)}
        error={exportError}
        language={activeLanguage}
        onClose={() => setExportError(null)}
        onRetry={() => { if (exportError?.settings) void handleExportVideo({ settings: exportError.settings }); }}
        percent={exportPercent}
        phase={clipExportBatch ? `${t("exportSelectedClipsProgress").replace("{current}", clipExportBatch.current).replace("{total}", clipExportBatch.total)} · ${exportPhase}` : exportPhase}
        elapsedSeconds={exportElapsedSeconds}
        onCancel={handleCancelExport}
        canceling={exportPhase === t("exportCanceling")}
        t={t}
      />
      {showFirstVisualGuide && !shouldShowLanguageIntro ? (
        <FirstVisualGuide
          language={activeLanguage}
          onClose={() => setShowFirstVisualGuide(false)}
          onComplete={() => {
            markFirstVisualGuideSeen();
            setShowFirstVisualGuide(false);
          }}
        />
      ) : null}
      {shouldShowLanguageIntro ? (
        <LanguageIntro t={t} closing={introClosing} onChoose={chooseInterfaceLanguage} />
      ) : null}
      {toast ? <div className="toast">{toast}</div> : null}
      {audioSegments.map((segment) => (
        <audio
          key={`${segment.id}:${segment.url}`}
          ref={(node) => {
            if (node) audioSegmentRefs.current.set(segment.id, node);
            else audioSegmentRefs.current.delete(segment.id);
            if (segment.id === audioSegments.at(-1)?.id) audioRef.current = node;
          }}
          src={segment.url}
        />
      ))}
      {sourceAudioUrl ? (
        <audio
          key={sourceAudioUrl}
          data-track="source-audio"
          ref={sourceAudioRef}
          src={sourceAudioUrl}
        />
      ) : null}
      {musicUrl ? (
        <audio
          ref={musicRef}
          src={musicUrl}
        />
      ) : null}
    </main>
  );
}
