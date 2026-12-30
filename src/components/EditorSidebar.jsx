import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { CaretDown, CaretUp } from "@phosphor-icons/react";
import { COMPACT_WORKSPACE_QUERY, TOOL_RAIL } from "../config/editor.js";
import { SPECIAL_EFFECTS_LABELS } from "../i18nEffectClips.js";
import { TimelineEffectCatalog } from "./TimelineEffects.jsx";
import { templateCopy } from "../i18nTemplates.js";
import { TemplateLibrary } from "./TemplateLibrary.jsx";
import { createEffectClip } from "../lib/timelineEffects.js";
import { MediaPanel, ToolPanel } from "./panels.jsx";
import { PluginCatalogPanel } from "./GenerationPlugins.jsx";

// Only the selected tool owns a lens. Reuse three wave fronts so fast
// pointer movement never queues work or triggers editor renders.
function RailGlass({ pendingPress }) {
  const lens = useRef(null);
  useLayoutEffect(() => {
    const surface = lens.current;
    const button = surface.parentElement;
    const quiet = window.matchMedia(
      "(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (forced-colors: active)",
    );
    const waves = Array.from(surface.children);
    let next = 0;
    let last = null;

    function reset() {
      last = null;
      button.style.removeProperty("--rail-light-x");
      button.style.removeProperty("--rail-light-y");
    }
    function stop() {
      reset();
      for (const wave of waves) wave.getAnimations().forEach((animation) => animation.cancel());
    }
    function ripple(event) {
      const press = event.type === "pointerdown";
      if (quiet.matches || (event.pointerType === "touch" && !press)) return;
      const box = button.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = Math.min(box.width, Math.max(0, event.clientX - box.left));
      const y = Math.min(box.height, Math.max(0, event.clientY - box.top));
      const left = `${Math.round((100 * x) / box.width)}%`;
      const top = `${Math.round((100 * y) / box.height)}%`;
      button.style.setProperty("--rail-light-x", left);
      button.style.setProperty("--rail-light-y", top);

      const now = performance.now();
      if (last && !press) {
        const distance = Math.hypot(x - last.x, y - last.y);
        if (distance < 13 || (now - last.time < 112 && distance < 32)) return;
      }
      const strength = press || !last ? 1 : 0.56;
      last = { x, y, time: now };
      const wave = waves[next];
      next = (next + 1) % waves.length;
      wave.getAnimations().forEach((animation) => animation.cancel());
      wave.style.left = left;
      wave.style.top = top;
      // Fade out just past the far corner. Only the highlights expand.
      const farEdge = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
      const reach = (2.6 * farEdge) / box.width;
      wave.animate(
        [
          { scale: "0.08", opacity: 0 },
          { scale: String(reach * 0.14), opacity: strength, offset: 0.11 },
          { scale: String(reach * 0.57), opacity: strength * 0.55, offset: 0.52 },
          { scale: String(reach), opacity: 0 },
        ],
        { duration: press ? 580 : 780, easing: "cubic-bezier(.25,.32,.55,1)" },
      );
    }

    // A click on an inactive tool occurs before its glass is mounted.
    if (pendingPress.current?.button === button) ripple(pendingPress.current);
    pendingPress.current = null;
    const events = ["pointerenter", "pointermove", "pointerdown"];
    events.forEach((type) => button.addEventListener(type, ripple, { passive: true }));
    button.addEventListener("pointerleave", reset);
    button.addEventListener("pointercancel", stop);
    quiet.addEventListener("change", stop);
    return () => {
      events.forEach((type) => button.removeEventListener(type, ripple));
      button.removeEventListener("pointerleave", reset);
      button.removeEventListener("pointercancel", stop);
      quiet.removeEventListener("change", stop);
      stop();
    };
  }, [pendingPress]);

  return (
    <i className="rail-glass" ref={lens} aria-hidden="true">
      <i /><i /><i />
    </i>
  );
}

export function EditorSidebar({ model: d }) {
  const toolRailRef = useRef(null);
  const pendingPress = useRef(null);
  const toolLabel = (id, label) => {
    if (id === "specialEffects") return SPECIAL_EFFECTS_LABELS[d.activeLanguage] || SPECIAL_EFFECTS_LABELS.en;
    if (id === "templates") return templateCopy(d.activeLanguage).title;
    return d.t(id, label);
  };
  const [visibleRows, setVisibleRows] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  const updateRailDirection = useCallback(() => {
    const rail = toolRailRef.current;
    if (rail) setAtEnd(rail.scrollTop + rail.clientHeight >= rail.scrollHeight - 2);
  }, []);

  useLayoutEffect(() => {
    const rail = toolRailRef.current;
    const shell = rail?.parentElement;
    if (!shell) return;
    function measure() {
      if (window.matchMedia("(max-width: 760px)").matches) return setVisibleRows(0);
      const style = getComputedStyle(rail);
      const gap = parseFloat(style.rowGap);
      const available = shell.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      // Measure content independently of the current row count. Translations
      // may need two lines, and the collapsed toolbar uses icons only.
      const buttons = Array.from(rail.children);
      const rowHeight = Math.max(...buttons.map((button) => {
        const buttonStyle = getComputedStyle(button);
        const text = button.querySelector("span")?.offsetHeight || 0;
        const icon = button.querySelector("svg").clientHeight;
        return Math.max(parseFloat(buttonStyle.minHeight), icon + (text ? parseFloat(buttonStyle.rowGap) + text + 8 : 0));
      }));
      const footer = parseFloat(style.getPropertyValue("--rail-nav-height"));
      const fits = available + gap >= buttons.length * (rowHeight + gap);
      setVisibleRows(fits ? 0 : Math.max(1, Math.floor((available - footer + gap) / (rowHeight + gap))));
    }
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(shell);
    rail.querySelectorAll("span").forEach((label) => observer?.observe(label));
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [d.compactRail, d.activeLanguage]);

  useLayoutEffect(() => {
    const rail = toolRailRef.current;
    if (visibleRows) rail?.querySelector(".is-active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    updateRailDirection();
  }, [d.activeTool, visibleRows, updateRailDirection]);

  return (
    <>
      <div className="tool-rail-shell">
        <aside
          ref={toolRailRef}
          id="editor-tool-rail"
          className={`tool-rail ${d.compactRail ? "is-compact" : ""} ${visibleRows ? "has-overflow" : ""}`}
          aria-label={d.t("toolbar")}
          style={visibleRows ? { "--rail-rows": visibleRows } : undefined}
          onScroll={updateRailDirection}
        >
          {TOOL_RAIL.map(({ id, label, icon: Icon }) => (
            <button
              className={`rail-tool ${d.activeTool === id ? "is-active" : ""}`}
              type="button"
              key={id}
              data-tool={id}
              title={toolLabel(id, label)}
              aria-pressed={d.activeTool === id}
              aria-label={toolLabel(id, label)}
              onClick={(event) => {
                pendingPress.current = event.detail && d.activeTool !== id
                  ? { button: event.currentTarget, type: "pointerdown", clientX: event.clientX, clientY: event.clientY }
                  : null;
                d.selectTool(id);
                if (window.matchMedia?.(COMPACT_WORKSPACE_QUERY).matches) {
                  const defaultPanel = id === "caption" ? "inspector" : "tools";
                  d.setMobilePanel?.(d.mobilePanel === defaultPanel && d.activeTool === id ? "" : defaultPanel);
                }
              }}
            >
              {d.activeTool === id ? <RailGlass pendingPress={pendingPress} /> : null}
              <Icon size={23} />
              <span>{toolLabel(id, label)}</span>
            </button>
          ))}
        </aside>
        {visibleRows > 0 ? (
          <button
            className="tool-rail-more"
            type="button"
            aria-label={d.t(atEnd ? "firstTools" : "nextTools")}
            aria-controls="editor-tool-rail"
            onClick={() => {
              const rail = toolRailRef.current;
              rail?.scrollTo({
                top: atEnd ? 0 : rail.scrollTop + rail.clientHeight,
                behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
              });
            }}
          >
            {atEnd ? <CaretUp size={18} weight="bold" /> : <CaretDown size={18} weight="bold" />}
          </button>
        ) : null}
      </div>

      <aside className={`media-panel ${d.mobilePanel === "tools" && d.selectedLibraryAssetId ? "has-mobile-asset-actions" : ""} ${d.mobilePanel === "tools" && d.activeTool === "stickers" ? "has-mobile-sticker-actions" : ""}`}>
        {d.activeTool === "media" ? (
          <MediaPanel
            t={d.t}
            mediaTab={d.mediaTab}
            setMediaTab={d.setMediaTab}
            isDragging={d.isDragging}
            setIsDragging={d.setIsDragging}
            fileInputRef={d.fileInputRef}
            handleFiles={d.handleFiles}
            imageSrc={d.imageSrc}
            builtInAssets={d.builtInAssets}
            libraryType={d.libraryType}
            libraryQuery={d.libraryQuery}
            setLibraryQuery={d.setLibraryQuery}
            selectLibraryType={d.selectLibraryType}
            libraryStatus={d.libraryStatus}
            libraryError={d.libraryError}
            libraryProvider={d.libraryProvider}
            assetDownloadStates={d.assetDownloadStates}
            prefetchLibraryAsset={d.prefetchLibraryAsset}
            userAssets={d.userAssets}
            selectedLibraryAssetId={d.selectedLibraryAssetId}
            deleteUserAsset={d.deleteUserAsset}
            draggedAssetId={d.draggedAssetId}
            handleAssetPointerDown={d.handleAssetPointerDown}
            handleAssetClick={d.handleAssetClick}
            applyAssetToTrack={d.applyAssetToTrack}
            closeMobilePanel={() => d.setMobilePanel?.("")}
            mobilePanelOpen={d.mobilePanel === "tools"}
            soundAddDisabled={d.trackLocks.audio || d.trackVisibility.audio === false}
            isPlaying={d.isPlaying}
            pauseForTimelineEdit={d.pauseForTimelineEdit}
            language={d.activeLanguage}
            onGeneratedVector={d.handleGeneratedVector}
            onOpenAiMusic={() => {
              d.setSmartMode("ai-music");
              d.selectTool("smart");
              if (window.matchMedia?.(COMPACT_WORKSPACE_QUERY).matches) d.setMobilePanel?.("inspector");
            }}
          />
        ) : d.activeTool === "specialEffects" ? (
          <TimelineEffectCatalog
            selectedEffect={d.effectClips.find((clip) => clip.id === d.selectedEffectClipId)?.effect}
            language={d.activeLanguage}
            onAdd={(effect) => {
              if (d.trackLocks?.effects) return;
              const clip = createEffectClip(effect, d.currentTime);
              d.setEffectClips((items) => [...items, clip]);
              d.setSelectedEffectClipId(clip.id);
              d.setSelectedTrack("effects");
              d.setMobilePanel?.("inspector");
            }}
          />
        ) : d.activeTool === "templates" ? (
          <TemplateLibrary language={d.activeLanguage} selected={d.selectedTemplateId} onSelect={d.selectTemplate} />
        ) : d.activeTool === "plugins" ? (
          <PluginCatalogPanel
            language={d.activeLanguage}
            plugins={d.generationPlugins}
            onOpenInspector={d.showPluginInspector}
            onOpenAssets={() => { d.selectTool("media"); d.setMediaTab("mine"); }}
          />
        ) : (
          <ToolPanel
            activeTool={d.activeTool}
            uiLanguage={d.activeLanguage}
            script={d.script}
            updateScript={d.updateScript}
            segments={d.segments}
            currentSegmentIndex={d.currentSegmentIndex}
            captionSegments={d.captionSegments}
            captionTargetDuration={d.captionTargetDuration}
            selectedCaptionSegment={d.selectedCaptionSegment}
            selectedSegmentId={d.selectedSegmentId}
            setSelectedSegmentId={d.setSelectedSegmentId}
            updateCaptionSegmentText={d.updateCaptionSegmentText}
            toggleCaptionSegmentHidden={d.toggleCaptionSegmentHidden}
            deleteCaptionSegment={d.deleteCaptionSegment}
            seekTo={d.seekTo}
            estimatedDuration={d.estimatedDuration}
            captionPosition={d.captionPosition}
            setCaptionPosition={d.handleCaptionPositionChange}
            syncCaptionPositions={d.syncCaptionPositions}
            captionSize={d.captionSize}
            setCaptionSize={d.setCaptionSize}
            captionStyle={d.captionStyle}
            setCaptionStyle={d.setCaptionStyle}
            captionStylePresetId={d.captionStylePresetId}
            setCaptionStylePresetId={d.setCaptionStylePresetId}
            captionStylePresets={d.captionStylePresets}
            setCaptionStylePresets={d.setCaptionStylePresets}
            setCaptionSegments={d.setCaptionSegments}
            captionsEnabled={d.captionsEnabled}
            setCaptionsEnabled={d.setCaptionsEnabled}
            selectedFilterId={d.selectedFilterId}
            setSelectedFilterId={d.setSelectedFilterId}
            selectedTransitionId={d.selectedTransitionId}
            setSelectedTransitionId={d.setSelectedTransitionId}
            selectedStickerId={d.selectedStickerId}
            setSelectedStickerId={d.setSelectedStickerId}
            handleStickerPointerDown={d.handleAssetPointerDown}
            handleStickerClick={d.handleStickerClick}
            confirmStickerSelection={d.confirmStickerSelection}
            closeMobilePanel={() => d.setMobilePanel?.("")}
            mobilePanelOpen={d.mobilePanel === "tools"}
            audioBlob={d.audioBlob}
            audioDuration={d.audioDuration}
            sourceAudioBlob={d.sourceAudioBlob}
            sourceAudioName={d.sourceAudioName}
            sourceAudioDuration={d.sourceAudioDuration}
            clearSourceAudioTrack={d.clearSourceAudioTrack}
            generateCaptionsFromSourceAudio={d.generateCaptionsFromSourceAudio}
            isGeneratingCaptions={d.status === "captioning"}
            automaticCaptionProgress={d.status === "captioning" ? d.progress : 0}
            selectedAudioToolTarget={d.selectedAudioToolTarget}
            audioWorkspace={d.audioWorkspace}
            vocalSeparationJob={d.vocalSeparationJob}
            hasVisual={Boolean(d.previewVisualSrc)}
            visualType={d.previewVisualType}
            smartFrame={d.smartFrame}
            analyzeCurrentVisual={d.analyzeCurrentVisual}
            analyzeEffectVisual={d.analyzeEffectVisual}
            openAvatarPanel={d.openAvatarPanel}
            openVoiceSynthesis={d.openVoiceSynthesis}
            smartMode={d.smartMode}
            setSmartMode={d.setSmartMode}
            openMobileInspector={() => d.setMobilePanel?.("inspector")}
            musicBlob={d.musicBlob}
            musicName={d.musicName}
            musicDuration={d.musicDuration}
            clearMusicTrack={d.clearMusicTrack}
            selectedVoice={d.selectedVoice}
            downloadBlob={d.downloadBlob}
            notify={d.notify}
            t={d.t}
            trOption={d.trOption}
            selectedVisualSegment={d.selectedVisualSegment}
            selectedEffectSegment={d.selectedEffectSegment}
            effectAnalysis={d.effectAnalysis}
            effectRunning={d.effectRunning}
            effectProgress={d.effectProgress}
            effectPhase={d.effectPhase}
            updateSelectedSubjectEffect={d.updateSelectedSubjectEffect}
            updateSelectedClickRipple={d.updateSelectedClickRipple}
            removeSelectedSubjectEffect={d.removeSelectedSubjectEffect}
            effectsPanelMode={d.effectsPanelMode}
            openEffectsInspector={() => {
              d.setEffectsPanelMode?.("outline");
              d.setMobilePanel?.("inspector");
            }}
            openFaceSwapInspector={() => {
              d.setEffectsPanelMode?.("face-swap");
              d.setMobilePanel?.("inspector");
            }}
            openOpticalFlowInspector={() => {
              d.setEffectsPanelMode?.("vector-tracking");
              d.setMobilePanel?.("inspector");
            }}
            openCinematicDepthInspector={(mode = "cinematic-depth") => {
              d.setEffectsPanelMode?.(mode);
              d.setMobilePanel?.("inspector");
            }}
            openPhotoParallaxInspector={() => {
              d.setEffectsPanelMode?.("photo-parallax");
              d.setMobilePanel?.("inspector");
            }}
            openClickRippleInspector={() => {
              d.setEffectsPanelMode?.("click-ripple");
              d.setMobilePanel?.("inspector");
            }}
            cinematicDepth={d.cinematicDepth}
            photoParallaxDepth={d.photoParallaxDepth}
            visualLocalTime={d.visualLocalTime}
            updateSelectedVisualEffects={d.updateSelectedVisualEffects}
            miganRepair={d.miganRepair}
            hdRestoration={d.hdRestoration}
            smartDenoise={d.smartDenoise}
          />
        )}
      </aside>
    </>
  );
}
