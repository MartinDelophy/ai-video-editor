import { FACE_EFFECT_COLORS } from "./faceEffectKinds.js";
import { dot, glint, halo, ramp, stroke } from "./faceEffectPaint.js";

const radians = Math.PI / 180;
const gold = ["#865222", "#ffe3a0", "#fffce0", "#e6a750", "#834717", "#ffdf87", "#fff5ca"];
const leaves = [
  [11, -21, 33, -63, 6],
  [26, -28, 57, -82, 7],
  [44, -34, 83, -82, 8],
  [59, -35, 101, -70, 7],
  [70, -31, 109, -53, 6],
  [78, -22, 109, -33, 5],
];

// Work in units of 1/100 of the 3D eye span. Foreshorten the far arc
// around the forehead without letting its tips turn inside out on profile.
export function crownMount(side, yaw, pitch) {
  const turn = side * Math.sin(yaw);
  return {
    width: side * (0.78 + 0.22 * Math.cos(yaw) - 0.54 * turn),
    drop: 0.47 * Math.sin(pitch),
    visibility: Math.min(1, Math.max(0, (0.96 - turn) / 0.5)),
  };
}

function setting(ctx, path, metal, width) {
  stroke(ctx, path, "#391b0fc7", width + 1.4);
  stroke(ctx, path, metal, width);
}

function leaf(ctx, x, y, tx, ty, width, light) {
  const h = Math.hypot(tx - x, ty - y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(ty - y, tx - x));
  ctx.scale(h / 50, width / 7);
  const blade = new Path2D("M0 0 Q20 -14 50 0 Q20 13 0 0Z");
  ctx.fillStyle = ramp(ctx, 0, -4, 0, 5, ["#fee4a0", "#b2772d", "#623310", "#ffe399", "#93501a"]);
  ctx.fill(blade);
  stroke(ctx, blade, "#fff2b5", 0.85);
  const rib = new Path2D("M2 0 Q26 -1 48 0 M14 0 L22 -5 M23 0 L31 -4 M32 0 L39 -3");
  stroke(ctx, rib, "#ffe8abaf", 0.8);
  halo(ctx, 30, -3, 9, "#ffe79995");
  if (light > 0.12) glint(ctx, 40, -3, light * 9);
  ctx.restore();
}

// Facets retain their alternating light/dark cuts for every tint.
function stone(ctx, x, y, r, tint, light) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 10, r / 10);
  const drop = new Path2D("M0 -15 C2 -10 10 -2 10 3 A10 10 0 0 1 -10 3 C-10 -2 -2 -10 0 -15Z");
  halo(ctx, 0, 6, 20, "#1f071563");
  setting(ctx, drop, ramp(ctx, -9, -8, 10, 11, gold), 4);
  ctx.fillStyle = ramp(ctx, -8, -7, 5, 12, [tint, "#230e49", tint, "#ffffff", tint, "#180039"]);
  ctx.fill(drop);
  ctx.fillStyle = "#fff8";
  ctx.fill(new Path2D("M-8 3 L0 -13 L-3 1 L0 10Z M0 10 L4 0 L9 3Z"));
  ctx.fillStyle = "#1d0a4077";
  ctx.fill(new Path2D("M0 -13 L8 3 L4 0 L0 9Z M-8 3 L-3 1 L0 11Z"));
  dot(ctx, -4, -2, 1.8, "#fff");
  glint(ctx, -5, -4, 4 + light * 9);
  ctx.restore();
}

function laurel(ctx, color, phase, side) {
  halo(ctx, 38, -9, 43, "#210f0d80");
  halo(ctx, 77, -19, 34, "#18080b6a");
  const metal = ramp(ctx, 0, -15, 86, -48, gold);
  const arch = new Path2D("M0 -13 C22 -16 60 -60 92 -7 M0 -19 Q53 -71 92 -16");
  setting(ctx, arch, metal, 3.5);
  const branch = new Path2D("M3 -15 Q49 -32 87 -57");
  setting(ctx, branch, metal, 2.8);
  for (const [x, y, tx, ty, width] of leaves) {
    const flash = ((1 + Math.cos(phase * 2 - x / 18 + side * 0.8)) / 2) ** 9;
    leaf(ctx, x, y, tx, ty, width, flash);
  }
  // Two fine strings of pearls drape across each temple.
  for (const sag of [18, 30]) {
    const chain = new Path2D();
    chain.moveTo(8, -16);
    chain.quadraticCurveTo(46, -19.5 + sag, 84, -23);
    stroke(ctx, chain, metal, 1.2);
    for (let i = 0; i <= 19; i++) {
      const f = i / 19;
      const x = 8 + 76 * f;
      const y = -16 - 7 * f + f * (1 - f) * sag * 2;
      dot(ctx, x, y, 1.95, "#442008aa");
      dot(ctx, x, y - 0.65, 1.53, i % 2 ? "#e1a651" : "#fff0b6");
    }
  }
  for (const [x, y] of [
    [26, -29],
    [50, -39],
    [74, -37],
    [88, -19],
  ]) {
    dot(ctx, x, y, 4.6, "#774514");
    dot(ctx, x, y, 3.7, "#ffedab");
    dot(ctx, x, y, 2.75, color);
    dot(ctx, x - 0.8, y - 0.8, 1.4, "#fff");
  }
}

function moon(ctx, color, phase) {
  ctx.save();
  ctx.translate(0, -30);
  halo(ctx, 0, -31, 65, "#ffd98f5c");
  const crescent = new Path2D(
    "M-32 -55 C-52 -23 -27 0 0 0 C27 0 52 -23 32 -55 C37 -32 20 -17 0 -17 C-20 -17 -37 -32 -32 -55Z",
  );
  const metal = ramp(ctx, -34, -48, 28, -7, gold);
  setting(ctx, crescent, "#fff0a9", 2.4);
  ctx.fillStyle = metal;
  ctx.fill(crescent);
  stroke(ctx, new Path2D("M-34 -46 C-39 -22 -21 -8 0 -8 C21 -8 39 -22 34 -46"), "#fff6bb", 1.5);
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.26;
    dot(ctx, Math.sin(a) * 33, -42 + Math.cos(a) * 38, 1.5, "#733c0f");
    dot(ctx, Math.sin(a) * 33, -42 + Math.cos(a) * 38 - 0.8, 1.1, "#fffcdb");
  }
  ctx.translate(0, -45);
  halo(ctx, 0, 0, 33, color + "80");
  ctx.rotate(0.06 * Math.sin(phase));
  const star = new Path2D(
    "M0 -28 L4 -6 L12 -12 L7 -3 L20 0 L6 3 L12 12 L4 6 L0 22 L-4 6 L-12 12 L-6 3 L-20 0 L-7 -3 L-12 -12 L-4 -6 Z",
  );
  ctx.fillStyle = ramp(ctx, -13, -5, 14, 5, gold);
  ctx.fill(star);
  stroke(ctx, star, "#fff7c6", 0.9);
  dot(ctx, 0, 0, 6, color);
  glint(ctx, 0, 0, 8 + Math.cos(phase * 2) * 4);
  ctx.restore();
}

export function drawMoonCrown(
  ctx,
  pose,
  {
    time = 0,
    scale = 1,
    opacity = 1,
    color,
    rotation = 0,
    yaw = 0,
    pitch = 0,
    showPendants = true,
  } = {},
) {
  const tint = /^#[0-9a-f]{6}$/i.test(color) ? color : FACE_EFFECT_COLORS["moon-crown"];
  const turn = Math.max(-1.15, Math.min(1.15, pose.yawRadians + yaw * radians));
  const tilt = Math.max(-0.55, Math.min(0.55, (pose.pitchRadians - 0.24) * 0.65 + pitch * radians));
  const roll = pose.angle + rotation * radians;
  const phase = (time * Math.PI) / 2.4;
  const unit = (pose.scale * scale) / 100;
  // Shorten the crest in tight crops, without moving the headband or
  // counteracting the user's scale keyframes. The star tip is 103 units above the mount.
  const clearance = Math.max(0.62, Math.min(1, pose.forehead.y / pose.scale / 1.1));
  const height = Math.cos(tilt) * clearance;
  ctx.save();
  ctx.translate(pose.forehead.x, pose.forehead.y);
  ctx.rotate(roll);
  ctx.scale(unit, unit);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.globalAlpha *= opacity;
  for (const side of [-1, 1]) {
    const { width, drop, visibility } = crownMount(side, turn, tilt);
    if (!visibility) continue;
    ctx.save();
    ctx.globalAlpha *= visibility;
    ctx.save();
    ctx.transform(width, drop, 0, height, 0, 0);
    laurel(ctx, tint, phase, side);
    ctx.restore();
    if (showPendants) {
      // Counter-rotate the chain so gravity keeps the pendant nearly vertical.
      ctx.translate(88 * width, 88 * drop - 17 * height);
      ctx.rotate(-roll * 0.8 + 0.105 * Math.sin(phase * 3 + side * 0.55));
      setting(ctx, new Path2D("M0 0 V32"), "#f3c66f", 1.65);
      dot(ctx, 0, 13, 3.1, "#fff0ce");
      stone(ctx, 0, 39, 6.6, tint, (1 + Math.sin(phase * 2 + side)) / 2);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.scale(Math.cos(turn * 0.83), height);
  moon(ctx, tint, phase);
  setting(ctx, new Path2D("M0 -31 V-10"), "#ffe69b", 4);
  stone(ctx, 0, -20, 10, tint, 0.7);
  ctx.restore();
  ctx.scale(1, height);
  ctx.rotate(-roll * 0.4 + 0.05 * Math.sin(phase * 3));
  stone(ctx, 0, 1, 5.4, tint, 0.5);
  glint(ctx, 24 * Math.cos(turn), -40, 4 + 12 * ((1 + Math.sin(phase * 3)) / 2) ** 5);
  ctx.restore();
}
