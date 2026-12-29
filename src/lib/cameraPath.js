// All distances are normalized to the source, times are in source seconds.
// A scale of one is the largest crop that still fills the target. Larger
// scales fit more of the source over a blurred background without stretching.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (t) => t * t * (3 - 2 * t);
const mid = (a, b) => (a + b) / 2;

export const CAMERA_PRESETS = {
  speech: { mode: "camera", action: "emphasis", motion: "smooth", strength: 0.38, padding: 0.12 },
  dance: { mode: "protect", action: "follow", motion: "smooth", strength: 0.3, padding: 0.16 },
  interview: { mode: "camera", action: "follow", motion: "locked", strength: 0.16, padding: 0.14 },
  sport: { mode: "camera", action: "follow", motion: "responsive", strength: 0.6, padding: 0.12 },
};

export function largestCrop(source, target) {
  const aspect = (target.width * source.height) / (target.height * source.width);
  return { width: Math.min(1, aspect), height: Math.min(1, 1 / aspect) };
}

function zoomAt(settings, progress, time, cues) {
  const { action, strength } = settings;
  let amount = 0;
  if (action === "push") amount = ease(progress);
  if (action === "pull") amount = 1 - ease(progress);
  if (action === "pan") amount = 0.6;
  if (action === "emphasis") {
    // No explicit highlights: one gentle push over the clip.
    amount = cues.length ? 0 : ease(progress);
    for (const cue of cues) {
      const dt = time - cue;
      if (dt < -1.2) break;
      if (dt > 1.9) continue;
      const envelope = dt < 0 ? 1 + dt / 1.2 : (1.9 - dt) / 1.6;
      amount = Math.max(amount, ease(clamp(envelope, 0, 1)));
    }
  }
  return 1 + amount * strength * 0.45;
}

function padded(box, padding) {
  const dx = (box.xMax - box.xMin) * padding;
  const dy = (box.yMax - box.yMin) * padding * 0.65;
  return {
    xMin: Math.max(0, box.xMin - dx),
    xMax: Math.min(1, box.xMax + dx),
    yMin: Math.max(0, box.yMin - dy),
    yMax: Math.min(1, box.yMax + dy),
  };
}

export function framingFace(subject) {
  if (!subject) return null;
  const { box } = subject;
  // Object detection can identify a person without supplying pose or face
  // landmarks. Use the upper part of that box as the headroom guide.
  const face =
    subject.face ||
    (subject.label === "person" && !subject.pose
      ? {
          xMin: box.xMin + (box.xMax - box.xMin) * 0.24,
          xMax: box.xMax - (box.xMax - box.xMin) * 0.24,
          yMin: box.yMin,
          yMax: box.yMin + (box.yMax - box.yMin) * 0.28,
        }
      : null);
  return face;
}

function targetAt(sample, subject, base, settings, progress, cues) {
  const protect = settings.mode === "protect";
  const camera = settings.mode === "camera";
  const { padding } = settings;
  const pan =
    camera && settings.action === "pan"
      ? (ease(progress) - 0.5) * settings.strength * 0.5 * base.width
      : 0;
  const cameraScale = camera ? 1 / zoomAt(settings, progress, sample.time, cues) : 1;
  if (!subject) {
    const scale = protect ? 1 / Math.min(base.width, base.height) : cameraScale;
    return { x: 0.5 + pan, y: 0.5, scale, minimum: scale, guard: null };
  }
  const { box } = subject;
  const face = framingFace(subject);
  const bounds = protect || subject.label !== "person" ? box : face;
  const guard = bounds ? padded(bounds, padding) : null;
  const fit = guard
    ? Math.max((guard.xMax - guard.xMin) / base.width, (guard.yMax - guard.yMin) / base.height)
    : 0;
  const minimum = protect || face ? fit : Math.min(1, fit);
  const focus = protect ? box : face || box;
  const center = subject.centerX ?? mid(focus.xMin, focus.xMax);
  let x = face && !protect ? mid(face.xMin, face.xMax) : center;
  let y = mid(focus.yMin, focus.yMax);
  let scale;
  if (protect) {
    // Bias toward the torso, allowing space for a reaching arm without
    // panning the entire shot in response to every finger movement.
    x = center * 0.68 + mid(box.xMin, box.xMax) * 0.32;
    const full = 1 / Math.min(base.width, base.height);
    scale = subject.edge && minimum >= 0.8 * full ? full : Math.max(1, minimum);
  } else if (camera) {
    scale = cameraScale;
    x += pan;
  } else {
    const occupancy = 0.8 - padding * 0.35;
    scale = Math.min(
      1,
      Math.max(
        1 / settings.maxZoom,
        (box.xMax - box.xMin) / (base.width * occupancy),
        (box.yMax - box.yMin) / (base.height * occupancy),
      ),
    );
  }
  scale = Math.max(scale, minimum);
  if (face && !protect)
    y = Math.min(y + base.height * scale * 0.17, face.yMin + base.height * scale * 0.43);
  return { x, y, scale, minimum, guard };
}

function origin(center, size, min, max) {
  if (size >= 1) return (1 - size) / 2;
  const preferred = clamp(center - size / 2, 0, 1 - size);
  if (min === undefined || max - min > size) return preferred;
  return clamp(preferred, Math.max(0, max - size), Math.min(1 - size, min));
}

function smoothShot(shot, base, settings, cues, start, span) {
  const protect = settings.mode === "protect";
  const radius = { locked: 1.45, smooth: 0.64, responsive: 0.28 }[settings.motion];
  let last;
  const targets = shot.map((frame, i) => {
    if (frame.subject) last = frame;
    const held = last && frame.time - last.time < (protect ? 0.25 : 0.65) ? last.subject : null;
    const subject =
      held ||
      shot.slice(i + 1, i + 4).find((s) => s.subject && s.time - frame.time < 0.26)?.subject;
    const progress = clamp((frame.time - start) / span, 0, 1);
    return targetAt(frame, subject, base, settings, progress, cues);
  });
  // Bound the rate of zoom on both sides of a wide gesture. Start pulling
  // back before the widest frame, and ease in only after it has passed.
  for (const direction of [1, -1]) {
    for (let i = direction > 0 ? 1 : shot.length - 2; i >= 0 && i < shot.length; i += direction) {
      const dt = Math.abs(shot[i].time - shot[i - direction].time);
      targets[i].scale = Math.max(
        targets[i].scale,
        targets[i - direction].scale - dt * (protect ? 0.32 : 0.5),
      );
    }
  }
  const solved = shot.map((sample, i) => {
    const current = targets[i];
    let x = 0,
      y = 0,
      scale = 0,
      total = 0;
    // A symmetric time window removes lag. Never smooth across a scene cut.
    for (const direction of [-1, 1]) {
      for (let k = direction < 0 ? i : i + 1; k >= 0 && k < shot.length; k += direction) {
        const d = Math.abs(shot[k].time - sample.time) / radius;
        if (d >= 1) break;
        const weight = (1 - d * d) ** 2;
        total += weight;
        x += weight * targets[k].x;
        y += weight * targets[k].y;
        scale += weight * targets[k].scale;
      }
    }
    x /= total;
    y /= total;
    scale = Math.max(current.minimum, scale / total);
    if (settings.motion === "responsive" && settings.mode === "camera") {
      const dx = targets[Math.min(i + 1, targets.length - 1)].x - targets[Math.max(i - 1, 0)].x;
      const lead = base.width * 0.12;
      x += clamp(dx * settings.strength, -lead, lead);
    }
    const width = base.width * scale,
      height = base.height * scale;
    const { guard } = current;
    return {
      ...sample,
      crop: {
        x: origin(x, width, guard?.xMin, guard?.xMax),
        y: origin(y, height, guard?.yMin, guard?.yMax),
        width,
        height,
      },
    };
  });
  // Project a smoothed path back into the safe interval, rather than snapping
  // straight back after a one-frame wrist extension. The outer padding is
  // flexible, but the inner margin must survive keyframe simplification.
  if (settings.motion === "responsive") return solved;
  const floor = solved.map(({ subject }) => {
    const box = protect || subject?.label !== "person" ? subject?.box : framingFace(subject);
    return box ? padded(box, settings.padding * (protect ? 0.32 : 1)) : null;
  });
  for (let pass = 0; pass < (settings.motion === "locked" ? 20 : 10); pass++) {
    const prev = solved.map((f) => f.crop);
    for (let i = 0; i < solved.length; i++) {
      const l = prev[Math.max(0, i - 1)],
        r = prev[Math.min(prev.length - 1, i + 1)],
        c = prev[i];
      const x = (l.x + c.x * 2 + r.x) / 4;
      const y = (l.y + c.y * 2 + r.y) / 4;
      const guard = floor[i];
      solved[i].crop = {
        ...c,
        x: origin(x + c.width / 2, c.width, guard?.xMin, guard?.xMax),
        y: origin(y + c.height / 2, c.height, guard?.yMin, guard?.yMax),
      };
    }
  }
  return solved;
}

export function planCamera(samples, base, settings, cues = []) {
  const start = samples[0].time;
  const span = Math.max(0.001, samples.at(-1).time - start);
  const frames = [];
  let first = 0;
  for (let i = 1; i <= samples.length; i++) {
    if (i === samples.length || samples[i].cut) {
      frames.push(...smoothShot(samples.slice(first, i), base, settings, cues, start, span));
      first = i;
    }
  }
  return frames;
}
