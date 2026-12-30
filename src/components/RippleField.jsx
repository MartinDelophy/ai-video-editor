import { memo, useEffect, useLayoutEffect, useRef } from "react";

// Damped height field sampled by a dot matrix. Only active after an impulse.
// This is decorative UI, kept outside of the video compositor.
export const RippleField = memo(function RippleField({ splash }) {
  const ref = useRef(null);
  const impulse = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const button = canvas.parentElement;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width, height, cols, rows, pitch, amplitude, previous, light, scale, luminosity;
    let frame = 0,
      last = 0,
      until = 0,
      lastPointer = 0;
    let visible = false;
    let started = false;

    function draw(calm) {
      // Each dot owns one pixel-aligned cell. Keep the calm dots on the
      // canvas and repaint only cells that changed brightness bands.
      const x0 = (width - pitch * (cols - 3)) / 2;
      const y0 = height - pitch * (rows - 2);
      ctx.fillStyle = "#e3edf9";
      for (let j = 1; j < rows - 1; j++) {
        const y = y0 + j * pitch;
        const fade = Math.min(1, y / (height * 0.32));
        for (let i = 1; i < cols - 1; i++) {
          const k = j * cols + i;
          const bend = calm
            ? 0
            : amplitude[k] * 0.46 + (amplitude[k - cols] - amplitude[k + cols]) * 0.68;
          const level = Math.round(Math.min(1, Math.max(0, (light[k] + bend) * fade)) * 14);
          if (level === luminosity[k]) continue;
          const x = x0 + (i - 1) * pitch;
          if (luminosity[k]) {
            const left = Math.round((x - pitch / 2) * scale);
            const top = Math.round((y - pitch / 2) * scale);
            const right = Math.round((x + pitch / 2) * scale);
            const bottom = Math.round((y + pitch / 2) * scale);
            ctx.clearRect(
              left / scale,
              top / scale,
              (right - left) / scale,
              (bottom - top) / scale,
            );
          }
          luminosity[k] = level;
          if (!level) continue;
          ctx.globalAlpha = level / 14;
          ctx.beginPath();
          ctx.arc(x, y, pitch * (0.115 + ctx.globalAlpha * 0.235), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    function tick(t) {
      frame = 0;
      if (!visible || document.hidden || motion.matches || t > until) {
        amplitude.fill(0);
        previous.fill(0);
        draw(true);
        return;
      }
      // Fixed simulation step so the effect feels the same at 60 and 120 Hz.
      if (t - last >= 1000 / 65) {
        last = t;
        for (let y = 1; y < rows - 1; y++) {
          for (let x = 1; x < cols - 1; x++) {
            const k = y * cols + x;
            const h = amplitude[k];
            const dx = amplitude[k - 1] + amplitude[k + 1] - 2 * h;
            const dy = amplitude[k - cols] + amplitude[k + cols] - 2 * h;
            previous[k] = h * 0.99 + (h - previous[k]) * 0.953 + 0.58 * dx + 0.21 * dy;
          }
        }
        [amplitude, previous] = [previous, amplitude];
        draw(false);
      }
      frame = requestAnimationFrame(tick);
    }

    function disturb(x, y, force) {
      if (!width || !height || !visible || motion.matches || document.hidden) return;
      const u = Math.round(x / pitch) + 1;
      const v = Math.max(3, Math.min(rows - 3, Math.round(y / pitch)));
      for (let i = Math.max(1, u - 5); i <= Math.min(cols - 2, u + 5); i++) {
        for (let j = Math.max(1, v - 3); j <= Math.min(rows - 2, v + 3); j++) {
          const k = j * cols + i;
          const strength = Math.exp(-((i - u) ** 2 * 0.22 + (j - v) ** 2 * 0.48));
          amplitude[k] = Math.min(3, amplitude[k] + strength * force);
        }
      }
      until = performance.now() + 2100;
      if (!frame) frame = requestAnimationFrame(tick);
    }

    function resize() {
      const { clientWidth: w, clientHeight: h } = canvas;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h || (w === width && h === height && dpr === scale)) return;
      scale = dpr;
      width = w;
      height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pitch = Math.max(4.25, w / 118, h / 46);
      cols = Math.floor(w / pitch) + 2;
      rows = Math.floor(h / pitch) + 2;
      amplitude = new Float32Array(cols * rows);
      previous = new Float32Array(cols * rows);
      light = new Float32Array(cols * rows);
      luminosity = new Uint8Array(cols * rows);
      for (let k = 0; k < light.length; k++) {
        const x = (k % cols) / cols - 0.49;
        const y = Math.floor(k / cols) / rows - 0.64;
        const core = Math.exp(-(x * x * 14 + y * y * 5.2));
        const edge = Math.max(0, 1 - x * x * 3.6);
        light[k] = 0.085 + 0.14 * edge + 0.36 * core;
      }
      draw(true);
      updateMotion();
    }
    const respond = (e) => {
      if (!visible || motion.matches || document.hidden) return;
      const pulse = e.type === "pointerdown" || e.type === "dragenter";
      const now = performance.now();
      if (!pulse && now - lastPointer < 48) return;
      const box = canvas.getBoundingClientRect();
      if (!pulse && e.clientY < box.top - 20) return;
      lastPointer = now;
      disturb(
        e.clientX - box.left,
        Math.max(height * 0.26, e.clientY - box.top),
        pulse ? 2.35 : 0.92,
      );
    };
    const updateMotion = () => {
      if (!width) return;
      if (motion.matches || !visible || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        amplitude.fill(0);
        previous.fill(0);
        draw(true);
      } else if (!started) {
        // A dialog can mount before it is opened or measurable.
        started = true;
        disturb(width * 0.57, height * 0.68, 1.4);
      }
    };
    const sizeObserver = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateMotion();
    });
    resize();
    sizeObserver.observe(canvas);
    visibility.observe(canvas);
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateMotion);
    const events = ["pointermove", "pointerdown", "dragenter", "dragover"];
    events.forEach((type) => button.addEventListener(type, respond, { passive: true }));
    impulse.current = (x, y, strength) => disturb(width * x, height * y, strength);
    return () => {
      impulse.current = null;
      sizeObserver.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateMotion);
      events.forEach((type) => button.removeEventListener(type, respond));
    };
  }, []);
  useLayoutEffect(() => {
    if (!splash?.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pool = ref.current.getBoundingClientRect();
    if (!pool.width || !pool.height) return;
    // Batch one layout read per drop. Wrapped lines and different scripts
    // land at different distances. Bound the number of waves for long text.
    const glyphs = Array.from(splash.current.querySelectorAll("span > span"));
    const hits = glyphs
      .map((glyph, i) => {
        const box = glyph.getBoundingClientRect();
        const x = (box.left + box.width / 2 - pool.left) / pool.width;
        const y = 0.36 + ((i * 41) % 47) / 100;
        const fall = pool.top + pool.height * y - box.top - box.height / 2;
        return { glyph, x, y, fall };
      })
      .filter(({ x, fall }) => x >= 0 && x <= 1 && fall > 0);
    const stride = Math.ceil(hits.length / 12);
    const timers = [];
    hits.forEach(({ glyph, x, y, fall }, i) => {
      glyph.style.setProperty("--fall", fall + "px");
      if (i % stride !== 0) return;
      const delay = parseFloat(glyph.style.getPropertyValue("--delay"));
      timers.push(window.setTimeout(() => impulse.current?.(x, y, 1.75), delay + 435));
    });
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [splash]);
  return <canvas className="ripple-field" ref={ref} aria-hidden="true" />;
});
