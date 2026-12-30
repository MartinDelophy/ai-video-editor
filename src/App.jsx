import { AnalyticsConsent } from "./components/AnalyticsConsent.jsx";
import { editorAnalytics } from "./lib/editorAnalytics.js";
import { StudioTabs } from "./components/StudioTabs.jsx";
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
import { getAvailableAudioLane, isTimedSegmentLaneLocked } from "./lib/timeline.js";
import { getMediaFileKind } from "./lib/mediaCompatibility.js";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRelightColorPreview, RelightColorContext } from "./lib/relightColorPreview.js";
import { X } from "@phosphor-icons/react";

import { LanguageIntro } from "./components/LanguageIntro.jsx";
import { PreviewStage } from "./components/PreviewStage.jsx";
import { VoicePanel } from "./components/VoicePanel.jsx";
import { Timeline } from "./components/Timeline.jsx";
import { WorkspaceDividers } from "./components/WorkspaceDividers.jsx";
import { Topbar } from "./components/Topbar.jsx";
import { HostServicePanel } from "./components/HostServicePanel.jsx";
import { AssetDragPreview, ExportProgressOverlay } from "./components/EditorOverlays.jsx";
import { EditorSidebar } from "./components/EditorSidebar.jsx";
import { VisualReplacementDialog } from "./components/VisualReplacementDialog.jsx";
import { TemplateInspector } from "./components/TemplateLibrary.jsx";
import { FirstVisualGuide } from "./components/FirstVisualGuide.jsx";
import { MiganRepairDialog } from "./components/MiganRepairDialog.jsx";
import { DetailRestorationDialog } from "./components/DetailRestorationDialog.jsx";
import { SmartDenoiseDialog } from "./components/SmartDenoiseDialog.jsx";
import { WebMcpReview, WebMcpAiStatus } from "./components/WebMcpReview.jsx";
import { ClaudeChat } from "./components/ClaudeChat.jsx";
import { useLocalAutosave } from "./hooks/useLocalAutosave.js";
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
import { downloadProjectArchive, useProjectFiles } from "./hooks/useProjectFiles.js";
import { useCompleteProject } from "./hooks/useCompleteProject.js";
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
import { useSilenceRemoval } from "./hooks/useSilenceRemoval.js";
import { useWebMcpEditor } from "./hooks/useWebMcpEditor.js";
import { sampleEditorMedia } from "./lib/webMcpMediaSample.js";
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
import { createAssetDragControls, resolveVisualDropIntent } from "./lib/assetDragControls.js";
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
import { decodeWaveform, downloadBlob } from "./lib/media.js";
import { useAiMusicGeneration } from "./hooks/useAiMusicGeneration.js";
import { useMiganRepair } from "./hooks/useMiganRepair.js";
import { useDetailRestoration } from "./hooks/useDetailRestoration.js";
import { useSmartDenoise } from "./hooks/useSmartDenoise.js";
import { getPluginCopy } from "./components/GenerationPlugins.jsx";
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
  hasExportVisuals,
  getEffectiveExportBitrate,
  loadExportSettings,
  saveExportSettings,
} from "./lib/exportSettings.js";
import { createVisualOverlaySegment, getVisualOverlayPreset, updateVisualOverlayTransform } from "./lib/visualOverlayTimeline.js";
import { getMobileClipPanelOrigin } from "./lib/mobileClipActions.js";
import { getVisualPropertyTabIds } from "./lib/visualPropertyTabs.js";
import { applyTimelineRipple } from "./lib/timelineRipple.js";
import { MAX_TIMELINE_DURATION_SECONDS, MIN_VISUAL_SEGMENT_SECONDS, COMPACT_WORKSPACE_QUERY } from "./config/editor.js";
import { arrangeSplitScreen, alignPreviewSegment, alignedOverlayStart, capturePreviewFrame, moveAlignedOverlay, previewTimingFingerprint } from "./lib/previewAlignment.js";

export function App({ hostSession = null }) {
  const [relightPreview] = useState(createRelightColorPreview);
  const [uiLanguage, setUiLanguage] = useState(() => getStoredLanguage());
  const [mobilePanel, setMobilePanel] = useState("");
  const [mobilePanelClosing, setMobilePanelClosing] = useState(false);
  const mobilePanelTimerRef = useRef(null);
  const workspaceLayoutRef = useRef(null);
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
  useEffect(() => {
    if (showExportMenu) editorAnalytics.track("export_panel_opened");
  }, [showExportMenu]);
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
    setSourceAudioUrl, setSourceAudioVolume, setSourceAudioSpatialEffect, setSourceAudioSpatialAmount, setSourceAudioFades, setSpeed, setTimelineHorizon, setVolume,
    sourceAudioAssetId, sourceAudioBlob, sourceAudioDuration, sourceAudioLinked, sourceAudioName, sourceAudioPeaks,
    sourceAudioStart, sourceAudioUrl, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioFades, speed, timelineHorizon, volume,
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
  const timelineScrubbingRef = useRef(false);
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
  const [returnToAvatar, setReturnToAvatar] = useState(false);
  const projectSessionRef = useRef(0);
  const spokenVideoRef = useRef(null);
  const spokenVideoMode = useRef("caption");
  const [smartMode, setSmartMode] = useState("auto-edit");
  const [avatarJob, setAvatarJob] = useState({ running: false, progress: 0, phase: "" });
  const lastSaved = useAutosaveTimestamp([
    script, imageSrc, visualType, imageDuration, captionPlacement, selectedVoiceId, speed,
    volume, musicName, musicDuration, musicStart, musicVolume, sourceAudioName, sourceAudioDuration,
    sourceAudioStart, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioFades, ratioId, fitMode, selectedFilterId, selectedStickerId,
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
  const { redo, undo, checkpoint: checkpointHistory, signature: historySignature, reset: resetHistory } = useEditorHistory({
    autoRatioSourceKeyRef,
    effectClips, setEffectClips,
    timelineMarkers, setTimelineMarkers, ratioId, setRatioId,
    captionStylePresetId, captionStylePresets, setCaptionStylePresetId, setCaptionStylePresets,
    audioSegments, captionPlacement, captionPosition, captionSegments, captionSize,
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
    editorAnalytics.track("guide_shown");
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
  const selectedVisualSegment = visualSegments[selectedVisualSegmentIndex] ?? previewVisualSegment ?? null;
  const selectedVisualOverlay = visualOverlaySegments.find((item) => item.id === selectedVisualOverlayId) ?? null;
  const selectedEffectSegment = selectedTrack === "overlay" && selectedVisualOverlay
    ? selectedVisualOverlay
    : selectedVisualSegment;
  const trackingOverlay = Boolean(selectedTrack === "overlay" && selectedVisualOverlay);
  const effectVisionKey = getVisionKey(selectedEffectSegment);
  const effectVisionRecord = effectVisionKey ? visionRecords[effectVisionKey] ?? null : null;
  const effectAnalysis = effectVisionRecord?.analysis ?? null;
  const effectRunning = visionJob.running && visionJob.key === effectVisionKey;
  const effectProgress = visionJob.key === effectVisionKey ? visionJob.progress : (effectAnalysis?.complete ? 100 : 0);
  const effectPhase = visionJob.key === effectVisionKey ? visionJob.phase : "";
  const selectedVisualRange = visualTimeline[selectedVisualSegmentIndex] ?? previewVisualRange;
  const setSmartFrameRatio = useCallback((nextRatioId) => {
    setRatioId(nextRatioId);
    if (nextRatioId !== ratioId) setFitMode("contain");
  }, [ratioId, setRatioId, setFitMode]);
  const smartFrame = useSmartFrame({
    selectedSegment: selectedVisualSegment,
    ratioId,
    setRatioId: setSmartFrameRatio,
    setVisualSegments,
    trackLocked: Boolean(trackLocks.image),
    notify, t, currentTime, checkpointHistory,
    timelineStart: selectedVisualRange?.start || 0,
    onSeek: time => seekTo(time, { pause: true }),
    markers: timelineMarkers, captions: captionSegments, captionTimeline,
  });
  const framingEditor = smartMode === "smart-frame" && (inspectorTool === "smart" || (mobilePanel === "inspector" && mobilePanelOrigin === "smart"));
  const framingPreview = framingEditor && previewVisualSegment?.id === smartFrame.segment?.id;
  const framingOverride = framingPreview ? smartFrame.previewOverride : undefined;
  const canvasRatio = framingPreview && smartFrame.dirty ? smartFrame.previewRatio : ratio;
  const [previewFrameSize, attachInlinePreview] = usePreviewFrameSize(previewShellRef, canvasRatio.width / canvasRatio.height);
  const previewEffects = framingOverride === undefined || !previewVisualSegment
    ? previewVisualSegment
    : { ...previewVisualSegment, smartFrame: framingOverride || null };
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
      if (target?.closest(".preview-frame, .workspace-divider")) return;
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
  const exportElapsedSeconds = useExportElapsed(exporting, exportStartRef);
  const {
    effectiveCaptionPlacement, previewSmartCropRect, previewVisionAnalysis,
    previewVisionMaskUrl, previewVisionOptions,
    previewVisualObjectFit, previewVisualObjectPosition,
    previewVisualRenderSrc,
  } = usePreviewModel({
    captionPlacement, captionSize, captionStyle, currentCaption, fitMode, previewFrameSize,
    previewVideoMediaTime, previewVisionBaseAnalysis, previewVisionRecord,
    previewVisualSourceTime, previewVisualSrc, previewVisualType, ratio: canvasRatio,
    previewVisualSegment, previewSmartFrameOverride: framingOverride,
  });

  const { builtInAssets, filteredVoices, libraryType, libraryQuery, setLibraryQuery,
    selectLibraryType, libraryStatus, libraryError, libraryProvider, assetDownloadStates, prefetchLibraryAsset } = useEditorCatalog(voiceFilter, activeLanguage);
  const generationPlugins = useGenerationPlugins({
    userAssets,
    imageUrlRefs,
    onSaved: () => notify(getPluginCopy(activeLanguage).resultSaved),
    onOpenAssets: () => {
      setActiveTool("media");
      setMediaTab("mine");
      if (isCompactViewport) {
        showToolInspector();
        changeMobilePanel("tools");
      }
    },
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
    linkAllCaptionAudio, linkAudioToCaption, linkCaptionAudio, replaceAllCaptionText,
    startCaptionDrag, syncCaptionPositions, toggleCaptionSegmentHidden,
    unlinkAllCaptionAudio, unlinkAudioCaptions, unlinkCaptionAudio, updateCaptionSegmentText, updateScript,
  } = createCaptionEditingActions({
    audioSegments, captionPlacement, captionSegments, captionStyle, checkpointHistory, currentCaptionSegment, focusedSegmentIndex,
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
    if (!trackLocks.caption) editorAnalytics.track("timeline_action", { feature: "import-subtitles" });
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
    setSourceAudioPeaks, setSourceAudioStart, setSourceAudioUrl, setSourceAudioVolume, setSourceAudioSpatialEffect, setSourceAudioSpatialAmount, setSourceAudioFades,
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
        ? { ...(selectedSourceAudioPiece ?? {}), blob: sourceAudioBlob, url: sourceAudioUrl, peaks: selectedSourceAudioPiece ? sliceSourceAudioPeaks(sourceAudioPeaks, selectedSourceAudioPiece, sourceAudioDuration) : sourceAudioPeaks, name: sourceAudioName, start: selectedSourceAudioPiece?.start ?? sourceAudioStart, sourceStart: selectedSourceAudioPiece?.sourceStart ?? 0, duration: selectedSourceAudioPiece?.duration ?? sourceAudioDuration, sourceDuration: selectedSourceAudioPiece?.sourceDuration ?? sourceAudioDuration, playbackRate: selectedSourceAudioPiece?.playbackRate ?? 1, segmentId: selectedSourceAudioSegmentId || "source-audio", track: "source", volume: selectedSourceAudioPiece?.volume ?? sourceAudioVolume, spatialEffect: sourceAudioSpatialEffect, spatialAmount: sourceAudioSpatialAmount, canChangeStart: !sourceAudioLinked, canChangeSpeed: Boolean(sourceAudioLinked && selectedSourceAudioPiece), voiceColorOriginalBlob: sourceVoiceColorOriginalRef.current?.blob || null }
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
    setReturnToAvatar(false);
    showToolInspector();
    selectEditorTool(tool);
    editorAnalytics.track("tool_opened", { feature: tool });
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

  const { generateAvatar, openAvatarPanel, cancelAvatar, hasPortrait: hasAvatarPortrait } = useAvatarGeneration({
    audioBlob, audioDuration, avatarJob, avatarMotionCacheRef, avatarMotionWorkerRef,
    avatarRenderWorkerRef, imageUrlRefs, notify, previewVisualSegment, selectedAudioSegment,
    previewVisualRange, previewVisualSegmentIndex, trackLocks, visualSegments, commitVisualSegments, uiLanguage: activeLanguage,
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
      setAudioSegments((items) => items.map((item) => {
        if (item.id !== segment.id) return item;
        const bindings = { ...item.projectMedia?.bindings };
        delete bindings.voiceColorOriginalBlob; delete bindings.voiceColorOriginalUrl;
        return {
          ...item, ...(item.projectMedia ? { projectMedia: { ...item.projectMedia, bindings } } : {}),
          blob: item.voiceColorOriginalBlob, url: item.voiceColorOriginalUrl,
          peaks: item.voiceColorOriginalPeaks, name: item.voiceColorOriginalName,
          sourceKind: item.voiceColorOriginalSourceKind, voiceColorOriginalBlob: null,
          voiceColorOriginalUrl: "", voiceColorOriginalPeaks: null, voiceColorOriginalName: "", voiceColorOriginalSourceKind: "",
        };
      }));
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
      if (Number.isFinite(patch.spatialAmount)) audioPatch.spatialAmount = Math.max(0, Math.min(1, patch.spatialAmount));
      const update = selectedTrack === "image" ? setVisualSegments : setVisualOverlaySegments;
      update(items => items.map(item => item.id === id && item.type === "video" ? { ...item, ...audioPatch } : item));
      return;
    }
    if (selectedTrack === "audio") return updateAudioSegment(id, patch);
    if (selectedTrack === "music") return updateMusicSegment(id, patch);
    if (selectedTrack === "source") {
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

  const { getTimelineTimeFromClientX, handlePlayToggle, pauseTimelineMedia, seekTo, startTimelineSeek } = createPlaybackControls({
    timelineMarkers, setSnapGuide, timelineScrubbingRef,
    audioSegmentRefs, audioSegments, canPreview, currentTimeRef, currentVisualRange,
    estimatedDuration, isPlaying, musicDuration, musicSegments, musicRef, musicStart, musicUrl, notify,
    linkedSourceAudioSegments, previewVideoRef, previewVisualType, setCurrentTime, setIsPlaying, setPreviewVideoMediaTime, sourceAudioDuration,
    sourceAudioLinked,
    sourceAudioRef, sourceAudioStart, sourceAudioUrl, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioFades, timelineDuration,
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
    sourceAudioRef, sourceAudioStart, sourceAudioUrl, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioFades, timelineDuration,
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
    sourceAudioStart, status, t, trackLocks, uiLanguage,
  });

  const handleFiles = useFileUpload({
    appendVisualAssetToTimeline, imageUrlRefs, notify, setSelectedLibraryAssetId, setSelectedTrack, setUserAssets,
    updateVisualAssetInTimeline, visualSegments, t,
    onFirstVisualAutoAdded: requestFirstVisualGuide,
  });

  const openInspector = (tool, mode) => {
    selectTool(tool);
    if (mode) {
      setSmartMode(mode);
      editorAnalytics.track("smart_tool_opened", { feature: mode });
    }
    if (mode === "avatar") openAvatarPanel();
    if (isCompactViewport) changeMobilePanel("inspector");
  };
  const changeCanvasRatio = (nextRatioId) => {
    if (nextRatioId !== ratioId) editorAnalytics.track("canvas_ratio_changed", { ratio: nextRatioId });
    setRatioId(nextRatioId);
    setFitModeFromUser("contain");
  };
  const workflow = {
    captions: () => openInspector("caption"),
    pauses: () => openInspector("smart", "remove-pauses"),
    avatar: () => openInspector("smart", "avatar"),
    templates: () => {
      selectTool("templates");
      if (isCompactViewport) changeMobilePanel("tools");
    },
    templateLabel: templateCopy(activeLanguage).title,
    uploadVideo: () => { spokenVideoMode.current = "caption"; spokenVideoRef.current?.click(); },
    uploadForPauses: () => { spokenVideoMode.current = "remove-pauses"; spokenVideoRef.current?.click(); },
    voice: () => {
      openInspector("audio");
      setSelectedAudioSegmentId("");
      setSelectedTrack("");
      setVoiceTab("synthesis");
      setReturnToAvatar(true);
    },
    returnToAvatar: returnToAvatar && activeTool === "audio",
    visualTrackBlocked: Boolean(trackLocks.image || trackVisibility.image === false),
    visualTrackFull: MAX_TIMELINE_DURATION_SECONDS - (visualTimeline.at(-1)?.end ?? (imageSrc ? imageDuration : 0)) < MIN_VISUAL_SEGMENT_SECONDS,
    avatarAudioBlocked: Boolean(trackLocks.audio || trackVisibility.audio === false),
    hasVisuals: visualSegments.length > 0,
    getProjectSession: () => projectSessionRef.current,
    targetClipId: previewVisualSegment?.id,
    version: historySignature,
    addAvatarFile: (file, metadata) => {
      pauseForTimelineEdit();
      const [asset] = handleFiles([file], { insertFirstVisual: false, quiet: true, decodedMedia: { file, ...metadata } }) || [];
      if (!asset) return false;
      checkpointHistory();
      if (asset.type === "image") return Boolean(appendVisualAssetToTimeline(asset, { message: t("avatarCurrentPortrait") }));
      const { duration, peaks } = asset;
      const start = previewVisualRange?.start ?? 0;
      replaceAudio(file, duration, peaks, t("avatarAudio"), {
        assetId: asset.id, name: file.name, start,
        getLane: (segments) => getAvailableAudioLane(segments, { start, duration }, trackLocks, trackVisibility),
      });
      return true;
    },
  };

  const { deleteUserAsset, selectAsset } = createAssetLibraryActions({
    clearImageTrack, clearMusicTrack, clearSourceAudioTrack, commitVisualSegments,
    extractVideoSourceAudio, getVisualDurationForAsset, imageSrc, imageUrlRefs,
    musicBlob, notify, removeVisionRecordsForAsset, replaceMusic, replaceVisualTimeline,
    selectedLibraryAssetId, setSelectedLibraryAssetId, setUserAssets, sourceAudioBlob,
    userAssets, visualSegments,
  });

  const audioDropTracksRef = useRef(null);
  audioDropTracksRef.current = { trackLocks, trackVisibility };
  const { applyAssetToTrack, handleTrackAssetDrop, handleVisualStyleDrop } = createAssetDropActions({
    addStickerAssetToTimeline, addVisualOverlay: (...args) => addVisualOverlay(...args), appendVisualAssetToTimeline, canDropAssetOnTrack, clearImageTrack,
    draggedAssetIdRef, extractVideoSourceAudio, getDraggedAsset, getTimelineDropPercent, imageUrlRefs,
    notify, onFirstVisualDropped: requestFirstVisualGuide, replaceAudio, selectAsset, setActiveTool, setAssetDropPosition,
    setAssetDropTargetTrack, setDraggedAssetId, setSelectedFilterId,
    setSelectedLibraryAssetId, setSelectedTrack, setSelectedTransitionId,
    setSelectedVisualSegmentId, setVisualSegments, trackScrollRef, resolveVisualDropIntent, updateVisualAssetInTimeline,
    t, timelineDuration, triggerAssetDropPulse, visualSegments,
    checkpointHistory, currentTimeRef, language: activeLanguage, pauseForTimelineEdit, resolveAudioDrop,
    setSnapGuide, audioDropTracksRef,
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
    editorAnalytics.track("timeline_action", { feature: "add-overlay" });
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
      if (change.clickRipple) return { ...item, clickRipple: normalizeClickRippleEffect(change.clickRipple) };
      if (change.cinematicDepth) return { ...item, cinematicDepth: normalizeCinematicDepth(change.cinematicDepth) };
      if (change.photoParallax) return { ...item, photoParallax: normalizePhotoParallax(change.photoParallax) };
      if (change.timing) return { ...item, ...change.timing };
      if (typeof change.filterId === "string") return { ...item, filterId: change.filterId };
      return item;
    }));
  };

  // An analysis may finish after a track was locked or its source replaced.
  // Check the original target against the latest timeline, not the new selection.
  const depthTargets = useRef(null);
  useLayoutEffect(() => {
    depthTargets.current = { image: visualSegments, overlay: visualOverlaySegments, trackLocks };
  }, [visualSegments, visualOverlaySegments, trackLocks]);
  const updateSelectedCinematicDepth = (nextEffect) => {
    const track = trackingOverlay ? "overlay" : "image";
    const targets = depthTargets.current;
    const live = targets[track].find(clip => clip.id === selectedEffectSegment?.id);
    if (!live || targets.trackLocks[track] || getVisionKey(live) !== effectVisionKey) return;
    const cinematicDepth = normalizeCinematicDepth(nextEffect);
    if (trackingOverlay) {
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
    updateEffect: updateSelectedCinematicDepth,
    onAssetReady: handleDepthMapAssetReady,
    isBlocked: () => { const blocked = webMcp.isAiRunning(); if (blocked) notify(webMcp.t("busy")); return blocked; },
    notify,
    setCurrentTime,
    timelineStart: depthTimelineStart,
    t,
  });
  const photoParallaxDepth = useDepthOfFieldAnalysis({
    segment: selectedEffectSegment,
    depthRecords,
    setDepthRecords,
    updateEffect: updateSelectedPhotoParallax,
    effectField: "photoParallax",
    isBlocked: () => { const blocked = webMcp.isAiRunning(); if (blocked) notify(webMcp.t("busy")); return blocked; },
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

  const { projectImportProgress, getProjectSnapshot, createCurrentArchive, handleExportProject, handleImportProject, handleNewProject, captureCompleteProject, prepareCompleteProject } = useProjectFiles({
    onProjectReplaced: () => { projectSessionRef.current += 1; setReturnToAvatar(false); },
    sourceVoiceColorOriginalRef, autoRatioSourceKeyRef, effectClips, setEffectClips,
    language: activeLanguage, pauseTimelineMedia, setIsPlaying,
    imageSrc, imageName, imageMeta, visualType, imageDuration, imageClipCount,
    audioUrl, musicUrl, sourceAudioUrl, userAssets, timelineHorizon, currentTime,
    selectedTrack, selectedSegmentId, selectedVisualSegmentId, selectedVisualOverlayId, selectedStickerSegmentId, selectedAudioSegmentId,
    captionStylePresetId, captionStylePresets,
    setCaptionStylePresetId, setCaptionStylePresets, setUserAssets, setSelectedTrack, setSelectedVisualSegmentId,
    setImageSrc, setImageName, setImageMeta, setVisualType, resetHistory, musicUrlRef, sourceAudioUrlRef,
    setMusicBlob, setMusicUrl, setMusicName, setMusicDuration, setMusicPeaks,
    setSourceAudioBlob, setSourceAudioUrl, setSourceAudioName, setSourceAudioDuration, setSourceAudioPeaks, setSourceAudioStart,
    timelineMarkers, setTimelineMarkers,
    audioBlob, audioDuration, audioSegments, captionPlacement, captionPosition, captionSegments, captionSize,
    captionStyle, captionsEnabled, captionStyleFallback: captionStyle, clearAllVisionState,
    clearAudioTrack, clearImageTrack, clearMusicTrack, clearSourceAudioTrack, fitMode,
    imageUrlRefs, musicBlob, musicDuration, musicName, musicSegments, musicStart, musicVolume, notify, projectFileInputRef,
    ratioId, replaceAudio, replaceMusic, replaceSourceAudio, script, selectedFilterId,
    selectedStickerId, selectedTransitionId, selectedVoiceId, setCaptionPlacement,
    setCaptionPosition, setCaptionSegments, setCaptionSize, setCaptionStyle, setCaptionsEnabled,
    setAudioSegments, setCurrentTime, setFitMode, setImageClipCount, setImageDuration, setMusicSegments, setMusicStart, setMusicVolume, setSelectedAudioSegmentId,
    setRatioId, setScript, setSelectedFilterId, setSelectedSegmentId, setSelectedStickerId,
    setSelectedStickerSegmentId, setSelectedTransitionId, setSelectedVoiceId, setShowFileMenu,
    setSourceAudioAssetId, setSourceAudioLinked, setSourceAudioVolume, setSourceAudioSpatialEffect, setSourceAudioSpatialAmount, setSourceAudioFades, setSpeed, setStickerSegments, setTimelineZoom, setTrackLocks, setTrackVisibility,
    setTimelineHorizon,
    setVisualSegments, setVisualOverlaySegments, setSelectedVisualOverlayId, setVolume, setCurrentVisualAsset, sourceAudioBlob, sourceAudioDuration,
    markTimelineViewRestored: (hasContent) => { timelineImportRestoreRef.current = hasContent; },
    sourceAudioAssetId, sourceAudioLinked, sourceAudioName, sourceAudioStart, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioFades, speed, stickerSegments,
    timelineZoom, trackLocks, trackVisibility, visualSegments, visualOverlaySegments, volume,
  });
  const completeProject = useCompleteProject({ hostSession, language: activeLanguage, captureCompleteProject, prepareCompleteProject, handleNewProject, handleImportProject, projectFileInputRef, notify,
    isAnalysisBusy: () => isEditorBusy() || webMcp.isAiRunning() || (webMcp.execution.busy || webMcp.execution.hasPending) || generationPlugins.job.running,
    isEditorBusy: () => isEditorBusy() || webMcp.isAiRunning() || (webMcp.execution.busy || webMcp.execution.hasPending) || generationPlugins.job.running });
  // Browser-only mode: keep the project and My assets across reloads (IndexedDB).
  useLocalAutosave({ enabled: !hostSession, captureCompleteProject, prepareCompleteProject,
    visualSegments, visualOverlaySegments,
    isEditorBusy: () => isEditorBusy() || webMcp.isAiRunning() || (webMcp.execution.busy || webMcp.execution.hasPending) || generationPlugins.job.running,
    onRestored: () => notify(activeLanguage === "id" ? "Proyek terakhir dipulihkan" : "Last project restored"),
    onError: (error) => { console.warn("Autosave:", error); notify(activeLanguage === "id" ? "Autosave gagal: " + (error?.message || error) : "Autosave failed: " + (error?.message || error)); } });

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
    musicDuration, musicStart, previewFrameSize, progress, ratio: canvasRatio, selectedTrack, sourceAudioBlob,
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
    linkedSourceAudioSegments, sourceAudioAssetId, sourceAudioLinked, sourceAudioStart, sourceAudioTimelineEnd, sourceAudioVolume, sourceAudioSpatialEffect, sourceAudioSpatialAmount, sourceAudioFades, stickerDuration, stickerSegments,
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
      editorAnalytics.track("clip_batch_started");
      const result = await exportClipJobs(jobs, handleExportVideo, { signal: controller.signal, onStart: setClipExportBatch });
      if (result.status === "success") editorAnalytics.track("clip_batch_completed");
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
    const next = restoreBrowserProjectMedia(review.project, runtime, review.mediaOrigins, userAssets);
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
    setAudioSegments(next.audioSegments);
    setCaptionSegments(next.captionSegments);
    setTimelineMarkers(next.timelineMarkers);
    setEffectClips(next.effectClips || []);
    setCaptionsEnabled(next.captionsEnabled);
    setCaptionStyle(next.captionStyle);
    setCaptionSize(next.captionSize);
    setCaptionStylePresetId(next.captionStylePresetId);
    setCaptionPlacement(next.captionPlacement);
    setCaptionPosition(next.captionPosition);
    setRatioId(next.ratioId);
    setFitMode(next.fitMode);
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
  const silenceRemoval = useSilenceRemoval({
    language: activeLanguage, selectedSegment: selectedVisualSegment, visualSegments, projectVersion: historySignature,
    captionSegments, captionTimeline, audioSegments, trackLocks, isPlaying, pauseForTimelineEdit,
    afterSentenceCut: (review) => {
      const captions = review.project.captionSegments;
      setSelectedSegmentId((captions.find((cue) => cue.start >= review.focusTime - 0.000001) ?? captions.at(-1))?.id || "");
      setSelectedTrack("caption");
    },
    locked: Boolean(trackLocks.image || sourceAudioBlob && sourceAudioLinked !== false && trackLocks.source),
    getSnapshot: getProjectSnapshot, getRuntime: getBrowserRuntimeProject,
    applyReview: applyBrowserReview, rippleEditing, setRippleEditing, seekTo, t,
  });
  const isEditorBusy = () => Boolean(projectImportProgress || exporting || timelineClipDragRef.current || pointerAssetDragRef.current ||
    isDragging || draggedAssetId || ["generating", "captioning"].includes(status) || visualSegments.some((clip) => clip.preparing) ||
    visualOverlaySegments.some((clip) => clip.preparing) || visionJob.running || avatarJob.running || autoEdit.job.running || cinematicDepth.job.running || photoParallaxDepth.job.running);
  const webMcp = useWebMcpEditor({
    language: activeLanguage, visualSegments, visualOverlaySegments, audioSegments, musicSegments,
    sourceAudioBlob, musicBlob, audioBlob, rippleEditing, getProjectSnapshot,
    assets: userAssets, getRuntimeProject: getBrowserRuntimeProject,
    scriptReview: completeProject?.scriptReview, completeProject,
    bindExecutionAsset: (id, mediaRef, projectId) => setUserAssets(items => items.map(item => item.id === id ? {
      ...item, assetId: mediaRef.entityId, projectMedia: { projectId, bindings: { blob: mediaRef } },
    } : item)),
    addExecutionAssets: items => {
      const assets = items.map(item => { const src = URL.createObjectURL(item.blob); imageUrlRefs.current.add(src); return { ...item, src, previewSrc: src }; });
      setUserAssets(current => [...assets, ...current]);
    },
    currentTime, duration: exportContentDuration, historySignature,
    createArchive: createCurrentArchive, download: downloadProjectArchive, notify,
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
    isBusy: isEditorBusy,
  });

  const guardAgentAi = (action) => (...args) => {
    if (webMcp.isAiRunning()) { notify(webMcp.t("busy")); return; }
    return action(...args);
  };
  const generateVoiceoverWhenIdle = guardAgentAi(generateVoiceover);
  const generateCaptionsWhenIdle = guardAgentAi(generateCaptionsFromSourceAudio);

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
      editorAnalytics.track("template_blocked", { feature: selectedTemplate.id, issue: "timeline_limit" });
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
    editorAnalytics.track("template_applied", { feature: selectedTemplate.id });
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
    editorAnalytics.track("timeline_action", { feature: "replace-visual" });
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
    <RelightColorContext.Provider value={relightPreview}>
    <main className={`app-shell ${isCompactViewport ? "is-compact-workspace" : ""} ${mobilePanel ? `mobile-panel-${mobilePanel}` : ""} ${isCompactViewport && mobileInspectorSection ? `mobile-section-${mobileInspectorSection}` : ""} ${isCompactViewport && mobileInspectorSection === "mask" && (selectedVisualOverlay || selectedVisualSegment)?.mask?.type && (selectedVisualOverlay || selectedVisualSegment).mask.type !== "none" ? "mobile-mask-active" : ""} ${mobilePanelClosing ? "is-mobile-panel-closing" : ""}`} lang={activeLanguage} onDragOver={(event) => {
      if (event.dataTransfer?.types?.includes("Files")) event.preventDefault();
    }} onDrop={async (event) => {
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      const audioFile = files.find((file) => file.type.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg)$/i.test(file.name));
      const targetTrack = event.target.closest?.("[data-asset-drop-track]")?.dataset.assetDropTrack;
      if (audioFile && targetTrack === "music") {
        try {
          editorAnalytics.track("media_import_started", { kind: "audio" });
          const decoded = await decodeWaveform(audioFile, 96);
          replaceMusic(audioFile, decoded.duration, decoded.peaks, audioFile.name, "音乐已安全加入时间线");
          editorAnalytics.track("media_imported", { kind: "audio" });
        } catch (error) {
          editorAnalytics.track("media_import_failed", { kind: "audio", issue: "decode" });
          notify(error instanceof Error ? `无法读取该音频：${error.message}` : "无法读取该音频文件");
        }
        return;
      }
      handleFiles(files);
    }}>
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
      <input type="file" ref={spokenVideoRef} hidden accept="video/*,.mkv,.mov" onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (getMediaFileKind(file) !== "video") return notify(t("importVideo"));
        if (workflow.visualTrackBlocked) return notify(t("workflowTrackBlocked"));
        pauseForTimelineEdit();
        const [asset] = handleFiles([file], { insertFirstVisual: false, quiet: true }) || [];
        const pauses = spokenVideoMode.current === "remove-pauses";
        const tracking = spokenVideoMode.current === "motion-tracking";
        if (asset && appendVisualAssetToTimeline(asset, { message: t(tracking ? "trackingTitle" : pauses ? "pauseTitle" : "captionStart") })) {
          if (tracking) openInspector("smart", "motion-tracking");
          else if (pauses) workflow.pauses();
          else workflow.captions();
        }
      }} />
      <Topbar
        proxySource={previewVisualType === "video" ? previewVisualSrc : ""}
        proxyPlaybackSrc={previewPlaybackSrc}
        desktopActions={{
          resetLayout: isCompactViewport ? null : () => {
            workspaceLayoutRef.current?.reset();
            setCompactRail(false);
          },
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
        completeProject={completeProject}
        hostService={hostSession ? <HostServicePanel client={hostSession} completeProject={completeProject} execution={webMcp.execution} language={activeLanguage}
          isBusy={() => isEditorBusy() || webMcp.isAiRunning() || webMcp.execution.busy || webMcp.execution.hasPending || generationPlugins.job.running || completeProject?.busy()} /> : null}
        t={t}
        compactRail={compactRail}
        setCompactRail={setCompactRail}
        lastSaved={lastSaved}
        undo={undo}
        redo={redo}
        ratio={ratio}
        ratioId={ratioId}
        showRatioMenu={showRatioMenu}
        setShowRatioMenu={setShowRatioMenu}
        setRatioId={changeCanvasRatio}
        notify={notify}
        isPlaying={isPlaying}
        handlePlayToggle={handlePlayToggle}
        hasVisuals={hasExportVisuals(imageSrc, visualOverlaySegments, trackVisibility)}
        exporting={exporting}
        handleExportVideo={handleExportVideo}
        showExportMenu={showExportMenu}
        setShowExportMenu={setShowExportMenu}
        exportSettings={exportSettings}
        setExportSettings={setExportSettings}
        timelineDuration={exportContentDuration}
        captionOverrun={showExportMenu ? getCaptionOverrun(captionSegments, captionTimeline, imageDuration,
          captionsEnabled && trackVisibility.caption && trackVisibility.image && visualSegments.length) : null}
        onReviewCaption={(cue) => {
          pauseForTimelineEdit();
          selectTool("caption");
          setSelectedSegmentId(cue.id);
          seekTo(cue.start);
          if (isCompactViewport) changeMobilePanel("inspector");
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
        handleNewProject={completeProject ? () => { void completeProject.newProject(); } : handleNewProject}
        handleExportProject={handleExportProject}
        handleImportProject={completeProject ? completeProject.importPortable : handleImportProject}
        projectFileInputRef={projectFileInputRef}
      />

      <WebMcpReview agent={webMcp} language={activeLanguage} />
      <ClaudeChat language={activeLanguage} agent={webMcp} generation={generationPlugins} assets={userAssets} />
      <div hidden>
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
      </div>
      <WebMcpAiStatus agent={webMcp} />
      <ProjectImportOverlay progress={projectImportProgress} language={activeLanguage} />
      <section className={`editor-grid ${compactRail ? "is-compact-rail" : ""}`}>
        <EditorSidebar model={{
          trackLocks, activeLanguage, activeTool, analyzeCurrentVisual, analyzeEffectVisual, audioBlob, audioDuration,
          builtInAssets, captionPosition, captionSegments, captionSize, captionStyle,
          captionStylePresetId, captionStylePresets,
          captionTargetDuration, captionsEnabled, clearMusicTrack, clearSourceAudioTrack,
          compactRail, currentSegmentIndex, deleteCaptionSegment,
          deleteUserAsset, downloadBlob, draggedAssetId,
          estimatedDuration, fileInputRef, generateCaptionsFromSourceAudio: generateCaptionsWhenIdle, handleAssetClick,
          handleAssetPointerDown, handleCaptionPositionChange, handleFiles, handleStickerClick, confirmStickerSelection,
          setSmartMode: (mode) => {
            showToolInspector();
            setSmartMode(mode);
            editorAnalytics.track("smart_tool_opened", { feature: mode });
          },
          imageSrc, isDragging, mediaTab, musicBlob, musicDuration, musicName, musicVolume,
          libraryType, libraryQuery, setLibraryQuery, selectLibraryType, libraryStatus, libraryError, libraryProvider,
          assetDownloadStates, prefetchLibraryAsset,
          notify, openAvatarPanel, previewVisionAnalysis, previewVisionKey, smartMode,
          openVoiceSynthesis: () => {
            showToolInspector();
            setSelectedAudioSegmentId("");
            setSelectedTrack("");
            setVoiceTab("synthesis");
            if (window.matchMedia?.(COMPACT_WORKSPACE_QUERY).matches) changeMobilePanel("inspector");
          },
          previewVisionOptions, previewVisualSrc, previewVisualType, progress, script,
          seekTo, segments, selectTool, selectedCaptionSegment, selectedFilterId,
          selectedLibraryAssetId, selectedSegmentId, selectedStickerId, selectedTransitionId,
          selectedVoice: selectedVoiceProfile ? { ...selectedVoice, name: selectedVoiceProfile.name } : selectedVoice,
          setCaptionSegments, setCaptionSize, setCaptionStyle, setCaptionStylePresetId, setCaptionStylePresets, setCaptionsEnabled, setIsDragging,
          setMediaTab, setSelectedAudioSegmentId, setSelectedFilterId, setSelectedSegmentId,
          setSelectedStickerId, setSelectedTrack, setSelectedTransitionId, setVoiceTab,
          sourceAudioBlob, sourceAudioDuration, sourceAudioName, status, t,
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
            editorAnalytics.track("template_selected", { feature: id });
            if (isCompactViewport) changeMobilePanel("inspector");
          },
          visualLocalTime, updateSelectedVisualEffects, updateSelectedSubjectEffect, updateSelectedClickRipple, removeSelectedSubjectEffect, miganRepair, hdRestoration, smartDenoise,
          mobilePanel, setMobilePanel: changeMobilePanel, applyAssetToTrack, handleGeneratedVector, generationPlugins, trackVisibility, isPlaying, pauseForTimelineEdit,
          showPluginInspector: () => {
            showToolInspector();
            if (isCompactViewport) changeMobilePanel("inspector");
          },
        }} />

        <PreviewStage
          workflow={workflow}
          timelineMarkers={timelineMarkers}
          timelineScrubbingRef={timelineScrubbingRef}
          effectClips={trackVisibility.effects === false ? [] : faceAttachments.previewClips}
          effectVision={previewVisionAnalysis}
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
          attachInlinePreview={attachInlinePreview}
          previewCanvasRef={previewCanvasRef}
          previewVideoRef={previewVideoRef}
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
            ? { ...previewEffects, animation: visualAnimationPreview.animation }
            : previewEffects}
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
          setRatioId={changeCanvasRatio}
          visualObjectFit={previewVisualObjectFit}
          visualObjectPosition={previewVisualObjectPosition}
          backgroundRemoved={
            previewVisionOptions.removeBackground &&
            Boolean(previewVisionAnalysis?.cutoutUrl)
          }
          smartCropActive={Boolean(previewSmartCropRect)}
          smartFramePresentation={previewSmartCropRect?.presentation}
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

        {inspectorTool === "templates" && selectedTemplate ? (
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
          workflow={workflow}
          ratioId={ratioId}
          onCanvasRatioChange={changeCanvasRatio}
          captionHighlightDisabled={trackLocks.caption}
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
          generateVoiceover={generateVoiceoverWhenIdle}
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
          replaceAllCaptionText={replaceAllCaptionText}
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
          generateCaptionsFromSourceAudio={generateCaptionsWhenIdle}
          cancelAutomaticCaptions={generateCaptionsFromSourceAudio.cancel}
          captionAudioTarget={selectedAudioToolTarget?.blob ? selectedAudioToolTarget
            : !sourceAudioBlob && previewVisualSegment?.type === "video" && previewVisualSegment.blob
              ? { ...previewVisualSegment, start: previewVisualRange?.start ?? 0 }
              : null}
          isGeneratingCaptions={status === "captioning"}
          automaticCaptionProgress={status === "captioning" ? progress : 0}
          avatarPanelOpen={avatarPanelOpen}
          smartMode={smartMode}
          aiMusic={aiMusic}
          autoEdit={autoEdit}
          silenceRemoval={silenceRemoval}
          tracking={{
            segment: selectedEffectSegment,
            locked: Boolean(trackLocks[trackingOverlay ? "overlay" : "image"]),
            localTime: Math.max(0, currentTime - ((trackingOverlay ? selectedVisualOverlay.start : selectedVisualRange?.start) || 0)),
            pause: pauseForTimelineEdit,
            upload: () => { spokenVideoMode.current = "motion-tracking"; spokenVideoRef.current?.click(); },
            apply: (patch) => {
              if (!selectedEffectSegment || trackLocks[trackingOverlay ? "overlay" : "image"]) return notify(t("effectClipLocked"));
              const setSegments = trackingOverlay ? setVisualOverlaySegments : setVisualSegments;
              setSegments(items => items.map(item => item.id === selectedEffectSegment.id && item.src === selectedEffectSegment.src
                ? { ...item, ...patch } : item));
            },
          }}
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
          cancelAvatar={cancelAvatar}
          hasAvatarPortrait={hasAvatarPortrait}
          generateAvatar={generateAvatar}
          faceSwap={faceSwap}
          selectedTrack={selectedTrack}
          selectedAudioSegment={selectedAudioSegment}
          selectedTrackAudioSegment={selectedAudioToolTarget}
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
          onVoiceColorAssetReady={handleVoiceColorAssetReady}
          onApplyVoiceColor={applyVoiceColorToSelectedAudio}
          onRestoreVoiceColor={restoreSelectedAudioVoiceColor}
          selectedVisualSegment={selectedVisualSegment}
          getColorScopeSource={(clipId) => {
            if (!trackVisibility.image || previewVisualSegment?.id !== clipId) return null;
            return previewVisualType === "video" ? previewVideoRef.current
              : previewCanvasRef.current?.querySelector(".visual-media-layer > img");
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
          updateSelectedCinematicDepth={effectsPanelMode === "relight" && trackLocks[trackingOverlay ? "overlay" : "image"]
            ? null : updateSelectedCinematicDepth}
          photoParallaxDepth={photoParallaxDepth}
          updateSelectedPhotoParallax={updateSelectedPhotoParallax}
          updateSelectedSubjectEffect={updateSelectedSubjectEffect}
          updateSelectedClickRipple={updateSelectedClickRipple}
          removeSelectedSubjectEffect={removeSelectedSubjectEffect}
          lineArtLocalTime={Math.max(0, currentTime - depthTimelineStart)}
          onLineArtAssetReady={(draft) => { const asset = handleDepthMapAssetReady(draft); notify(t("lineArtAssetReady")); return asset; }}
          onOpticalFlowAssetReady={handleOpticalFlowAssetReady}
          generationPlugins={generationPlugins}
        />}
        {!isCompactViewport && <WorkspaceDividers ref={workspaceLayoutRef} t={t} compactRail={compactRail} />}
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
        setActiveTool={setActiveTool}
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
        generateCaptionsFromAudioClip={generateCaptionsWhenIdle}
        separateAudioClipVocals={(clip) => separateAudioClipVocals(clip, () => {
          const mute = (items, patch) => items.map(item => item.id === clip.segmentId ? { ...item, ...patch } : item);
          if (clip.track === "image") setVisualSegments(items => mute(items, { sourceAudioDisabled: true }));
          if (clip.track === "overlay") setVisualOverlaySegments(items => mute(items, { muted: true }));
          if (clip.track === "source") {
            if (sourceAudioLinked) setVisualSegments(items => mute(items, { sourceAudioVolume: 0 }));
            else setSourceAudioVolume(0);
          }
        })}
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
            {!mobilePanelOrigin.endsWith("-clip") ? (
              <StudioTabs
                className="mobile-sheet-tabs"
                label={t("mobilePanelView")}
                value={mobilePanel}
                onChange={changeMobilePanel}
                tabs={[["tools", t("mobileDrawerTools")], ["inspector", t("properties")]]}
              />
            ) : null}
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
          onClose={() => { editorAnalytics.track("guide_dismissed"); setShowFirstVisualGuide(false); }}
          onComplete={() => {
            markFirstVisualGuideSeen();
            editorAnalytics.track("guide_completed");
            setShowFirstVisualGuide(false);
          }}
        />
      ) : null}
      {!hostSession && (
        <AnalyticsConsent
          language={activeLanguage}
          hidden={shouldShowLanguageIntro || showFirstVisualGuide || showSettings || exporting || Boolean(imageSrc) || userAssets.length > 0}
        />
      )}
      {shouldShowLanguageIntro ? (
        <LanguageIntro closing={introClosing} onChoose={chooseInterfaceLanguage} />
      ) : null}
      {toast ? <div className="toast">{toast}</div> : null}
    </main>
    </RelightColorContext.Provider>
  );
}
