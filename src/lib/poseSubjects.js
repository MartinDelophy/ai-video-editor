// Pure geometry, independent of both the detector runtime and the camera path.
// Bounds are in source coordinates, with shoulder/hip focus kept separate
// from the moving extremities of a person.
const clamp = (n) => Math.min(1, Math.max(0, n));
const center = (points, key) => points.reduce((sum, p) => sum + p[key], 0) / points.length;
const usable = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.y) && (p.visibility ?? 1) >= 0.4;
const bounds = (points) => ({
  xMin: Math.min(...points.map((p) => p.x)),
  xMax: Math.max(...points.map((p) => p.x)),
  yMin: Math.min(...points.map((p) => p.y)),
  yMax: Math.max(...points.map((p) => p.y)),
});
function bounded(box) {
  return Object.fromEntries(Object.entries(box).map(([key, n]) => [key, clamp(n)]));
}

export function poseSubject(landmarks, aspect = 1) {
  if (!Array.isArray(landmarks) || landmarks.length < 33) return null;
  const points = landmarks.filter(usable);
  const head = landmarks.slice(0, 11).filter(usable);
  const shoulders = landmarks.slice(11, 13).filter(usable);
  const hips = landmarks.slice(23, 25).filter(usable);
  const trunk = [...shoulders, ...hips];
  if (!shoulders.length || points.length < 6 || (trunk.length < 2 && head.length < 3)) return null;
  const body = bounds(points);
  const centerX =
    shoulders.length === 2 && hips.length === 2
      ? center(shoulders, "x") * 0.7 + center(hips, "x") * 0.3
      : center(trunk, "x");
  // Keep a visible head even when the model only reports the eyes and nose.
  let face = null;
  if (head.length >= 2) {
    const outline = bounds(head);
    const x = center(head, "x"),
      y = center(head, "y");
    const radius = Math.max(
      0.014,
      (outline.xMax - outline.xMin) * aspect * 0.68,
      (outline.yMax - outline.yMin) * 0.9,
      Math.abs(center(shoulders, "y") - y) * 0.52,
    );
    face = bounded({
      xMin: x - radius / aspect,
      xMax: x + radius / aspect,
      yMin: y - radius * 1.48,
      yMax: y + radius * 1.08,
    });
  }
  // Include fingers, heels and toes as well as the main joints. Reserve a
  // little space for the parts of the body that lie outside the skeleton.
  const margin = Math.max(0.01, (body.yMax - body.yMin) * 0.028);
  const box = bounded({
    xMin: Math.min(body.xMin - margin / aspect, face?.xMin ?? 1),
    xMax: Math.max(body.xMax + margin / aspect, face?.xMax ?? 0),
    yMin: Math.min(body.yMin - margin, face?.yMin ?? 1),
    yMax: Math.max(body.yMax + margin, face?.yMax ?? 0),
  });
  if (box.xMax - box.xMin < 0.015 || box.yMax - box.yMin < 0.06) return null;
  const edge =
    body.xMin <= 0.012 ||
    body.xMax >= 0.988 ||
    body.yMin <= 0.012 ||
    body.yMax >= 0.988 ||
    face?.yMin === 0 ||
    face?.yMax === 1 ||
    face?.xMin === 0 ||
    face?.xMax === 1;
  return {
    label: "person",
    box,
    face,
    edge,
    pose: true,
    centerX: clamp(centerX),
    score: clamp(trunk.reduce((sum, p) => sum + (p.visibility ?? 1), 0) / trunk.length),
  };
}

export function choosePoseSubject(subjects, previous, elapsed = 0.1) {
  const weight = (s) => {
    const { xMin, xMax, yMin, yMax } = s.box;
    const area = (xMax - xMin) * (yMax - yMin);
    const distance = previous
      ? Math.hypot(
          s.centerX - previous.centerX,
          (yMin + yMax - previous.box.yMin - previous.box.yMax) * 0.5,
        )
      : Math.abs(s.centerX - 0.5);
    return Math.sqrt(area) * 0.7 + s.score * 0.3 - (previous ? 2.4 : 0.35) * distance;
  };
  const best = subjects.reduce(
    (winner, item) => (!winner || weight(item) > weight(winner) ? item : winner),
    null,
  );
  // Ignore a distant bystander for a short occlusion. A scene cut resets
  // the prior in the caller so a new subject can be acquired immediately.
  if (best && previous && Math.abs(previous.centerX - best.centerX) > 0.18 + elapsed * 0.65)
    return null;
  return best;
}

export function sampleSourceTimes(start, end, fps = 10, limit = 4801) {
  if (end <= start) return [start];
  const n = Math.min(limit - 1, Math.max(1, Math.ceil((end - start) * fps)));
  // Spread capped samples across the entire selection, including both ends.
  return Array.from({ length: n + 1 }, (_, index) =>
    index === n ? end : start + ((end - start) * index) / n,
  );
}

// Preserve fast gestures on short clips, then taper to four anchors per
// second over longer takes. Beyond five minutes flag sparse spans for review.
export function poseSampleTimes(start, end) {
  const duration = end - start;
  const budget = Math.min(1200, Math.max(600, Math.ceil(duration * 4)));
  return sampleSourceTimes(start, end, 10, budget + 1);
}
