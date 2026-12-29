import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createCanvasScrubber } from "../lib/canvasScrubber.js";
import { closestScrubFrame, primeScrubFrames } from "../lib/scrubFrames.js";
import { redactVisualSource } from "../lib/trackedRedaction.js";

// Keep the requested slider time separate from the decoded frame's timestamp.
// A busy decoder should never blank the canvas or move the thumb backwards.
export function useTrackingPlayback({
  segment,
  media,
  output,
  job,
  start,
  end,
  initialTime,
  preview,
  busy,
}) {
  const [time, setTime] = useState(initialTime);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [seeking, setSeeking] = useState(false);
  const scrubber = useRef(null);
  const decoded = useRef(null);
  const lastFrame = useRef(null);
  const staging = useRef(null);
  const cache = useRef([]);
  const requested = useRef(initialTime);
  const afterSeek = useRef(null);
  const [windowStart, setWindowStart] = useState(() =>
    Math.max(start, Math.min(end - 24, initialTime - 12)),
  );
  const showFrame = useRef(null);

  const { blob, src } = segment;
  useEffect(() => {
    if (!ready || busy) return;
    const controller = new AbortController();
    const frames = [];
    cache.current = frames;
    const from = windowStart;
    // WebCodecs is optional. Native seeks keep working on unsupported codecs.
    primeScrubFrames({ blob, src }, media.current, from, end, frames, controller.signal).catch(
      () => {},
    );
    return () => {
      controller.abort();
      cache.current = [];
    };
  }, [blob, src, media, start, end, windowStart, ready, busy]);

  useEffect(() => {
    if (
      !ready ||
      playing ||
      seeking ||
      busy ||
      end - start <= 24 ||
      (time >= windowStart && time <= windowStart + 24)
    )
      return;
    const timer = setTimeout(
      () => setWindowStart(Math.max(start, Math.min(end - 24, time - 12))),
      320,
    );
    return () => clearTimeout(timer);
  }, [ready, playing, seeking, busy, time, start, end, windowStart]);

  useLayoutEffect(() => {
    const video = media.current;
    scrubber.current = createCanvasScrubber(
      video,
      (settled) => decoded.current?.(settled),
      () => {
        afterSeek.current = null;
        setSeeking(false);
        setPlaying(false);
        setReady(false);
      },
    );
    return () => {
      scrubber.current.dispose();
      afterSeek.current = null;
      video.pause();
      lastFrame.current = null;
      staging.current = null;
    };
  }, [media]);

  useLayoutEffect(() => {
    const video = media.current,
      canvas = output.current;
    if (!video || !canvas) return;
    // The staging canvas never enters the DOM. Repaint the cached image through
    // the new rule even while a native decoder is returning from analysis.
    const present = () => {
      const frame = lastFrame.current;
      if (!frame) return;
      const { source, timestamp } = frame;
      const picture = redactVisualSource(
        source,
        preview,
        timestamp,
        canvas,
        frame.proxy ? "scrub" : "primary",
      );
      const size = staging.current ?? source;
      if (canvas.width !== size.width) canvas.width = size.width;
      if (canvas.height !== size.height) canvas.height = size.height;
      const context = canvas.getContext("2d");
      context.globalCompositeOperation = "copy";
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    };
    showFrame.current = (time) => {
      const frame = closestScrubFrame(cache.current, time);
      if (!frame) return false;
      if (frame.timestamp !== lastFrame.current?.timestamp) {
        lastFrame.current = frame;
        present();
      }
      return true;
    };
    const capture = (settled = true) => {
      if (job.current || video.error || video.seeking || video.readyState < 2 || !video.videoWidth)
        return;
      const timestamp = video.currentTime;
      if (
        !settled &&
        lastFrame.current &&
        Math.abs(lastFrame.current.timestamp - requested.current) <=
          Math.abs(timestamp - requested.current)
      )
        return;
      if (lastFrame.current?.proxy || timestamp !== lastFrame.current?.timestamp) {
        const source = (staging.current ??= document.createElement("canvas"));
        const scale = Math.min(1, 1440 / Math.max(video.videoWidth, video.videoHeight));
        const width = Math.max(1, Math.round(video.videoWidth * scale));
        const height = Math.max(1, Math.round(video.videoHeight * scale));
        if (source.width !== width) source.width = width;
        if (source.height !== height) source.height = height;
        const ctx = source.getContext("2d");
        ctx.globalCompositeOperation = "copy";
        ctx.drawImage(video, 0, 0, width, height);
        lastFrame.current = { source, timestamp };
        present();
      }
      if (!settled) return;
      setSeeking(false);
      setReady(true);
      if (timestamp >= end - 0.001) {
        video.pause();
        setTime(end);
      } else setTime(Math.max(start, timestamp));
      const resume = afterSeek.current;
      afterSeek.current = null;
      resume?.();
    };
    decoded.current = capture;
    present();
    let raf;
    const tick = () => {
      capture();
      if (!video.paused) raf = requestAnimationFrame(tick);
    };
    if (!video.paused) tick();
    return () => {
      decoded.current = null;
      showFrame.current = null;
      cancelAnimationFrame(raf);
    };
  }, [media, output, job, preview, playing, start, end]);

  const seek = (next, onSettled = null) => {
    const video = media.current;
    if (!video || video.error || !Number.isFinite(video.duration) || !Number.isFinite(next)) return;
    video.pause();
    const target = Math.max(start, Math.min(video.duration - 0.001, end - 0.001, next));
    afterSeek.current = onSettled;
    requested.current = target;
    const hasPreview = !onSettled && showFrame.current?.(target);
    setTime(target);
    setSeeking(true);
    scrubber.current.request(target, hasPreview);
  };
  return {
    time,
    playing,
    setPlaying,
    ready,
    seeking,
    seek,
    finishSeek: () => scrubber.current?.flush(),
  };
}
