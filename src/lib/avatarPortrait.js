// MediaPipe's outer eye corners are stable when the mouth opens. Keep
// their distance and vertical position close to the LivePortrait framing,
// while retaining a little headroom. Coordinates are in source pixels.
export function getAvatarCrop(faces, width, height) {
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const limit = Math.min(width, height);
  const fallback = {
    x: (width - limit) / 2,
    y: Math.max(0, (height - limit) / 2 - limit * 0.125),
    size: limit,
  };
  let best;
  let largest = 0;
  for (const { five, lipRatio } of faces) {
    if (!five || five.length < 5) continue;
    const [a, b, , c, d] = five;
    const distance = Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
    if (!Number.isFinite(distance) || distance <= largest) continue;
    const eyeX = ((a.x + b.x) * width) / 2,
      eyeY = ((a.y + b.y) * height) / 2;
    const size = Math.min(limit, Math.max(Math.min(128, limit), distance / 0.285));
    const x = clamp(eyeX - size * 0.5, 0, width - size);
    const y = clamp(eyeY - size * 0.39, 0, height - size);
    largest = distance;
    best = {
      x,
      y,
      size,
      lipRatio,
      eyes: [(eyeX - x) / size, (eyeY - y) / size],
      mouth: [(((c.x + d.x) * width) / 2 - x) / size, (((c.y + d.y) * height) / 2 - y) / size],
    };
  }
  return best ?? fallback;
}

// Correct under-articulation on closed-mouth sources without replacing
// natural lip rounding. Only the vertical components of canonical mouth
// landmarks 19 and 20 change. The lower jaw takes most of the travel.
export function correctLipOpening(points, motion, driving, initial, sourceLip, targetLip) {
  if (!Number.isFinite(sourceLip) || !Number.isFinite(targetLip)) return;
  const target = Math.min(0.4, Math.max(0, targetLip));
  const relativeGap =
    motion.scale.data[0] *
    (driving.exp[58] - motion.exp.data[58] - (driving.exp[61] - motion.exp.data[61]));
  // Convert the normalized lip gap to canonical keypoint space. Preserve
  // voluntary wider openings except on closures and open-mouth photos.
  const desired = 0.182 * (target - Math.min(0.5, Math.max(0, sourceLip)));
  const close = Math.min(1, Math.max(0, (0.115 - target) / 0.065, (sourceLip - target) * 4));
  const correction =
    (Math.min(0.055, Math.max(-0.035 * close, 0.9 * (desired - relativeGap))) * driving.scale) /
    initial.scale;
  points[58] += 0.74 * correction;
  points[61] -= 0.26 * correction;
}

// RIFE can reopen a closing eyelid or a closed lip for one frame near
// an endpoint. Fade only these regions to the actual neural endpoint.
// Exclude ordinary gaze changes so slight movements stay continuous.
export function restoreLipEndpoints(pixels, previous, next, times, mask, blink = 0) {
  const plane = times.length;
  for (let p = 0; p < plane; p++) {
    const weight = Math.max(mask[2 * p], blink * mask[2 * p + 1]);
    if (!weight) continue;
    const time = times[p];
    const edge = Math.max(time, 1 - time);
    if (edge <= 0.74) continue;
    const u = Math.min(1, (edge - 0.74) / 0.2);
    const amount = weight * u * u * (3 - 2 * u);
    const source = time > 0.5 ? next : previous;
    for (let i = p; i < 3 * plane; i += plane) pixels[i] += (source[i] - pixels[i]) * amount;
  }
}
