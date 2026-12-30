import { useLayoutEffect, useRef } from "react";

// Place inside the button. Reuse three wave fronts so fast
// pointer movement never queues work or triggers editor renders.
export function GlassRipples({ pendingPress }) {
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
      button.style.removeProperty("--glass-light-x");
      button.style.removeProperty("--glass-light-y");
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
      button.style.setProperty("--glass-light-x", left);
      button.style.setProperty("--glass-light-y", top);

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
    if (pendingPress?.current?.button === button) {
      ripple(pendingPress.current);
      pendingPress.current = null;
    }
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
    <i className="glass-ripples" ref={lens} aria-hidden="true">
      <i />
      <i />
      <i />
    </i>
  );
}
