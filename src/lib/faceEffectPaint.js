// Canvas primitives in the caller's local coordinates. No wall time or random state.
export function ramp(ctx, x1, y1, x2, y2, colors) {
  const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

export function stroke(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

export function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

export function halo(ctx, x, y, r, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function glint(ctx, x, y, radius) {
  halo(ctx, x, y, radius * 1.5, "#fff3baac");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius * 0.7, radius);
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.quadraticCurveTo(0.07, -0.07, 1, 0);
  ctx.quadraticCurveTo(0.07, 0.07, 0, 1);
  ctx.quadraticCurveTo(-0.07, 0.07, -1, 0);
  ctx.quadraticCurveTo(-0.07, -0.07, 0, -1);
  ctx.fillStyle = "#fffce9";
  ctx.fill();
  ctx.restore();
}
