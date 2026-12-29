import { FACE_EFFECT_COLORS } from "./faceEffectKinds.js";

const radians = Math.PI / 180;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const colorOr = (color, fallback) => (/^#[0-9a-f]{6}$/i.test(color) ? color : fallback);
const rgba = (color, alpha, fallback) => {
  const hex = colorOr(color, fallback).slice(1);
  return `rgba(${[0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16)).join(",")},${alpha})`;
};

// These mounts are intentionally expressed in face-space units. The renderer
// and its card preview use the same measurements, so turning a head does not
// change the effect's size or detach it from the tracked landmarks.
export function rabbitEarMounts(yaw = 0, scale = 1) {
  const farSide = Math.abs(yaw) < 0.12 ? null : yaw > 0 ? -1 : 1;
  return [-1, 1].map((side) => ({
    side,
    x: side * 0.43 * scale,
    y: -0.08 * scale,
    width: 0.34 * scale,
    height: 1.02 * scale,
    opacity: side === farSide ? 0.58 : 1,
  }));
}

export function heartBlushMounts(yaw = 0, scale = 1) {
  const farSide = Math.abs(yaw) < 0.12 ? null : yaw > 0 ? -1 : 1;
  return [-1, 1].map((side) => ({
    side,
    x: side * 0.62 * scale,
    y: 0.31 * scale,
    opacity: side === farSide ? 0.45 : 1,
  }));
}

function withFaceFrame(context, pose, options, draw) {
  if (!pose?.forehead || !pose?.nose) return;
  const { opacity = 1, scale = 1, color, yaw = 0, pitch = 0, rotation = 0 } = options;
  const ry = clamp(pose.yawRadians + yaw * radians, -1.1, 1.1);
  const rx = clamp(pose.pitchRadians + pitch * radians, -0.75, 0.75);
  const roll = pose.angle + rotation * radians;
  const size = pose.scale * scale;
  context.save();
  context.globalAlpha *= clamp(opacity, 0, 1);
  context.translate(pose.nose.x, pose.nose.y);
  context.rotate(roll);
  context.scale(size, size);
  context.transform(Math.cos(ry), -Math.sin(ry) * Math.sin(rx), 0, Math.cos(rx), 0, 0);
  draw(context, colorOr(color, FACE_EFFECT_COLORS["rabbit-ears"]), ry);
  context.restore();
}

function drawRabbitEar(context, x, y, width, height, color) {
  const outer = context.createLinearGradient(x, y - height, x + width, y);
  outer.addColorStop(0, "#fff7fb");
  outer.addColorStop(0.56, color);
  outer.addColorStop(1, "#b95889");
  context.beginPath();
  context.moveTo(x - width * 0.52, y);
  context.bezierCurveTo(
    x - width * 0.9,
    y - height * 0.36,
    x - width * 0.62,
    y - height * 0.94,
    x - width * 0.05,
    y - height,
  );
  context.bezierCurveTo(
    x + width * 0.45,
    y - height * 0.9,
    x + width * 0.7,
    y - height * 0.28,
    x + width * 0.45,
    y + height * 0.03,
  );
  context.bezierCurveTo(
    x + width * 0.2,
    y + height * 0.12,
    x - width * 0.2,
    y + height * 0.1,
    x - width * 0.52,
    y,
  );
  context.fillStyle = outer;
  context.fill();
  context.beginPath();
  context.moveTo(x - width * 0.27, y - height * 0.1);
  context.bezierCurveTo(
    x - width * 0.51,
    y - height * 0.47,
    x - width * 0.35,
    y - height * 0.79,
    x - width * 0.06,
    y - height * 0.86,
  );
  context.bezierCurveTo(
    x + width * 0.23,
    y - height * 0.72,
    x + width * 0.36,
    y - height * 0.4,
    x + width * 0.24,
    y - height * 0.12,
  );
  context.bezierCurveTo(
    x + width * 0.1,
    y - height * 0.03,
    x - width * 0.1,
    y - height * 0.02,
    x - width * 0.27,
    y - height * 0.1,
  );
  context.fillStyle = "rgba(255,174,206,.66)";
  context.fill();
}

export function drawRabbitEars(context, pose, options = {}) {
  withFaceFrame(context, pose, options, (ctx, color, yaw) => {
    for (const mount of rabbitEarMounts(yaw, 1)) {
      ctx.save();
      ctx.globalAlpha *= mount.opacity;
      ctx.translate(mount.x, mount.y);
      ctx.rotate(mount.side * 0.08);
      drawRabbitEar(ctx, 0, 0, mount.width, mount.height, color);
      ctx.restore();
    }
  });
}

export function drawAngelHalo(context, pose, options = {}) {
  withFaceFrame(context, pose, options, (ctx, color) => {
    const glow = ctx.createRadialGradient(0, -0.76, 0.08, 0, -0.76, 0.84);
    glow.addColorStop(0, rgba(color, 0.22, FACE_EFFECT_COLORS["angel-halo"]));
    glow.addColorStop(1, rgba(color, 0, FACE_EFFECT_COLORS["angel-halo"]));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, -0.76, 0.86, 0.37, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(color, 0.96, FACE_EFFECT_COLORS["angel-halo"]);
    ctx.lineWidth = 0.055;
    ctx.shadowColor = rgba(color, 0.8, FACE_EFFECT_COLORS["angel-halo"]);
    ctx.shadowBlur = 0.16;
    ctx.beginPath();
    ctx.ellipse(0, -0.76, 0.62, 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (const [x, y, r] of [
      [-0.72, -0.74, 0.035],
      [0.72, -0.77, 0.028],
      [0, -1.05, 0.024],
    ]) {
      ctx.fillStyle = "#fff8d9";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawHeart(context, x, y, size, color) {
  context.save();
  context.translate(x, y);
  context.scale(size, size);
  context.beginPath();
  context.moveTo(0, 0.38);
  context.bezierCurveTo(-0.8, -0.12, -0.58, -0.75, -0.18, -0.62);
  context.bezierCurveTo(-0.04, -0.58, 0, -0.43, 0, -0.31);
  context.bezierCurveTo(0, -0.43, 0.04, -0.58, 0.18, -0.62);
  context.bezierCurveTo(0.58, -0.75, 0.8, -0.12, 0, 0.38);
  context.fillStyle = color;
  context.fill();
  context.restore();
}

export function drawHeartBlush(context, pose, options = {}) {
  withFaceFrame(context, pose, options, (ctx, color, yaw) => {
    for (const mount of heartBlushMounts(yaw, 1)) {
      ctx.save();
      ctx.globalAlpha *= mount.opacity;
      const blush = ctx.createRadialGradient(mount.x, mount.y, 0.03, mount.x, mount.y, 0.3);
      blush.addColorStop(0, rgba(color, 0.3, FACE_EFFECT_COLORS["heart-blush"]));
      blush.addColorStop(0.65, rgba(color, 0.12, FACE_EFFECT_COLORS["heart-blush"]));
      blush.addColorStop(1, rgba(color, 0, FACE_EFFECT_COLORS["heart-blush"]));
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.ellipse(mount.x, mount.y, 0.33, 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      drawHeart(ctx, mount.x, mount.y - 0.01, 0.14, color);
      ctx.restore();
    }
  });
}
