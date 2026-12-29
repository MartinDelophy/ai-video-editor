import { hasRedactions, redactVisualSource } from "../lib/trackedRedaction.js";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  getSampledVideoTrackFrames,
  getVideoTrackFrameAtSourceTime,
  getVideoTrackFrameSource,
  PLAYHEAD_FRAME_SYNC_TOLERANCE_SECONDS,
} from "../lib/videoTrackFrames.js";
import { getVisualSourceTime } from "../lib/visualEffects.js";

const EMPTY_FRAMES = [];

// Keep the original thumbnail cache reusable when masks are changed or undone.
// Only paint into visible cells after the source pixels have been masked.
const ProtectedThumbnail = memo(function ProtectedThumbnail({ frame, redactions, motionTracks }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const image = new Image();
    image.crossOrigin = "anonymous";
    canvas.width = 1;
    image.onload = () => {
      const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const masked = redactVisualSource(image, { redactions, motionTracks }, frame?.sourceTime, canvas);
      canvas.getContext("2d").drawImage(masked, 0, 0, canvas.width, canvas.height);
    };
    image.src = getVideoTrackFrameSource(frame);
    return () => { image.onload = null; };
  }, [frame, motionTracks, redactions]);
  return <canvas ref={ref} className="protected-thumbnail" aria-hidden="true" />;
});

// Only the active visual receives the changing playback time. The other
// filmstrips keep their full frame density without rebuilding their image
// elements for every playback tick, selection, or unrelated audio update.
export const TimelineThumbnails = memo(function TimelineThumbnails({
  segment,
  src,
  type,
  videoFrameCount = 1,
  imageFrameCount = 1,
  imageCellWidth = 84,
  currentTime = null,
  segmentStart = 0,
  previewVideoMediaTime = 0,
  timelineSeekActive = false,
  overlay = false,
  visible = true,
}) {
  const [playheadFrame, setPlayheadFrame] = useState(null);
  const liveCanvasRef = useRef(null);
  const playheadFrameCaptureRef = useRef(0);
  const playheadPresentedFrameRef = useRef(null);
  useEffect(() => {
    if (playheadFrameCaptureRef.current) {
      window.cancelAnimationFrame(playheadFrameCaptureRef.current);
      playheadFrameCaptureRef.current = 0;
    }
    if (timelineSeekActive) return undefined;
    if (!visible || currentTime === null || type !== "video") {
      playheadPresentedFrameRef.current = null;
      setPlayheadFrame(null);
      return undefined;
    }
    const localTime = Math.max(0, Math.min(Number(segment.duration) || 0, currentTime - segmentStart));
    // At the exact origin, retain the prepared opening representative. Some
    // WebM decoders expose a synthetic black canvas before their first PTS.
    if (localTime < 0.2) return undefined;
    const expectedSourceTime = getVisualSourceTime(segment, localTime);
    let attempts = 0;
    const capturePresentedFrame = () => {
      playheadFrameCaptureRef.current = 0;
      const previewVideo = document.querySelector(".preview-video");
      if (!(previewVideo instanceof HTMLVideoElement) || previewVideo.readyState < 2) {
        if (attempts++ < 48) playheadFrameCaptureRef.current = window.requestAnimationFrame(capturePresentedFrame);
        return;
      }
      // currentTime advances as soon as a seek is requested, before the new
      // pixels necessarily reach the compositor. Capture only after the
      // preview's requestVideoFrameCallback-backed media time confirms that
      // the decoder actually presented the frame for this playhead position.
      if (Math.abs(previewVideoMediaTime - expectedSourceTime) > PLAYHEAD_FRAME_SYNC_TOLERANCE_SECONDS) {
        if (attempts++ < 48) playheadFrameCaptureRef.current = window.requestAnimationFrame(capturePresentedFrame);
        return;
      }
      // Keep the causal playhead cell on the GPU drawing path. Encoding a
      // JPEG and decoding a new image every playback frame blocks long GOP
      // preview decoders and creates needless allocation/React work.
      const canvas = liveCanvasRef.current;
      if (!canvas || previewVideo.seeking) return;
      const presented = playheadPresentedFrameRef.current;
      if (presented?.redactions !== segment.redactions || presented?.motionTracks !== segment.motionTracks || presented?.video !== previewVideo || presented.canvas !== canvas || presented.sourceTime !== previewVideoMediaTime) {
        const height = 180;
        const width = Math.max(36, Math.min(360, Math.round(height * previewVideo.videoWidth / Math.max(1, previewVideo.videoHeight))));
        if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) return;
        const picture = redactVisualSource(previewVideo, segment, previewVideoMediaTime, canvas);
        context.drawImage(picture, 0, 0, width, height);
        playheadPresentedFrameRef.current = { redactions: segment.redactions, motionTracks: segment.motionTracks, video: previewVideo, canvas, sourceTime: previewVideoMediaTime };
      }
      setPlayheadFrame((previous) => previous?.segmentId === segment.id
        && previous.redactions === segment.redactions && previous.motionTracks === segment.motionTracks
        && previous.sourceTime === previewVideoMediaTime
        && Math.abs(previous.timelineTime - currentTime) <= PLAYHEAD_FRAME_SYNC_TOLERANCE_SECONDS
        ? previous
        : {
          segmentId: segment.id,
          redactions: segment.redactions,
          motionTracks: segment.motionTracks,
          timelineTime: currentTime,
          sourceTime: previewVideoMediaTime,
        });
    };
    playheadFrameCaptureRef.current = window.requestAnimationFrame(capturePresentedFrame);
    return () => {
      if (!playheadFrameCaptureRef.current) return;
      window.cancelAnimationFrame(playheadFrameCaptureRef.current);
      playheadFrameCaptureRef.current = 0;
    };
  }, [currentTime, previewVideoMediaTime, segment, segmentStart, timelineSeekActive, type, visible]);
  const trackFrames = Array.isArray(segment.trackFrames) ? segment.trackFrames : EMPTY_FRAMES;
  const { sourceStart, sourceDuration, duration, playbackRate, trackFrameDuration, speedCurve, thumbnail } = segment;
  const sampledFrames = useMemo(() => visible && type === "video"
    ? trackFrames.length
      ? getSampledVideoTrackFrames(trackFrames, videoFrameCount, {
          sourceStart, sourceDuration, duration, playbackRate, trackFrameDuration, speedCurve,
        })
      : !overlay && thumbnail
        ? Array.from({ length: videoFrameCount }, () => thumbnail)
        : EMPTY_FRAMES
    : EMPTY_FRAMES, [visible, type, trackFrames, videoFrameCount, sourceStart, sourceDuration,
      duration, playbackRate, trackFrameDuration, speedCurve, overlay, thumbnail]);
  // Clip wrappers stay mounted for sizing, selection, snapping and drops.
  // All hooks run even when offscreen or inactive; only artwork is culled.
  if (!visible) return null;
  let visibleFrames = sampledFrames;
  let liveCellIndex = -1;
  if (type === "video" && currentTime !== null && sampledFrames.length) {
    const localTime = Math.max(0, Math.min(Number(segment.duration) || 0, currentTime - segmentStart));
    const activeFrameIndex = Math.min(
      sampledFrames.length - 1,
      Math.floor(localTime / Math.max(0.001, Number(segment.duration) || 0.001) * sampledFrames.length),
    );
    const expectedSourceTime = getVisualSourceTime(segment, localTime);
    const exactFrame = getVideoTrackFrameAtSourceTime(
      trackFrames,
      expectedSourceTime,
      Number(segment.trackFrameDuration) || Number(segment.sourceDuration) || Number(segment.duration) || 0,
    );
    const liveFrame = playheadFrame?.segmentId === segment.id
      && playheadFrame.redactions === segment.redactions && playheadFrame.motionTracks === segment.motionTracks
      && Math.abs(playheadFrame.timelineTime - currentTime) <= PLAYHEAD_FRAME_SYNC_TOLERANCE_SECONDS
      && Math.abs(playheadFrame.sourceTime - expectedSourceTime) <= PLAYHEAD_FRAME_SYNC_TOLERANCE_SECONDS
      ? playheadFrame
      : null;
    if (liveFrame) liveCellIndex = activeFrameIndex;
    if (exactFrame) {
      visibleFrames = sampledFrames.slice();
      visibleFrames[activeFrameIndex] = exactFrame;
    }
  }
  const isPortraitVideo = type === "video" && (segment.height || 0) > (segment.width || 0);
  return (
    <div
      className={overlay ? "visual-overlay-thumbnails" : `image-thumbnails ${type === "video" ? "is-video" : ""} ${isPortraitVideo ? "is-portrait-video" : ""}`}
      style={overlay ? undefined : {
        position: "relative",
        "--thumbnail-cell-width": `${imageCellWidth}px`,
        "--video-thumbnail-count": Math.max(1, visibleFrames.length),
      }}
    >
      {type === "video"
        ? visibleFrames.length
          ? visibleFrames.map((frame, index) => hasRedactions(segment)
            ? <ProtectedThumbnail key={index} frame={frame} motionTracks={segment.motionTracks} redactions={segment.redactions} />
            : (<img src={getVideoTrackFrameSource(frame)} alt="" crossOrigin="anonymous" draggable={false} key={index} />
          ))
          : hasRedactions(segment) ? null : <video src={src} crossOrigin="anonymous" muted playsInline preload="metadata" draggable={false} />
        : Array.from({ length: Math.max(1, imageFrameCount) }, (_, index) => (
          <img src={src} alt="" crossOrigin="anonymous" draggable={false} key={index} />
        ))}
      {type === "video" ? <canvas ref={liveCanvasRef} aria-hidden="true" style={{
        position: "absolute", top: 0, left: `${Math.max(0, liveCellIndex) / Math.max(1, sampledFrames.length) * 100}%`,
        width: `${100 / Math.max(1, sampledFrames.length)}%`, height: "100%", objectFit: "cover",
        visibility: liveCellIndex >= 0 ? "visible" : "hidden", pointerEvents: "none",
      }} /> : null}
    </div>
  );
});
