// Coordinates are in wing units (100 = one wing span from hinge to tip).
// Keep the glass, veins and gold setting in the same hinged plane.
const fore =
  "M0 -8 C18 -50 65 -86 95 -91 Q105 -92 98 -75 Q92 -62 94 -52 Q91 -44 89 -34 Q86 -25 78 -19 Q72 -8 57 -4 Q30 4 0 -1 Z";
const hind =
  "M0 -3 Q39 -16 72 -8 Q91 0 76 19 Q79 33 63 39 Q51 46 69 77 Q55 73 44 52 Q35 58 27 51 Q18 54 15 43 Q3 39 0 5 Z";
const veins = [
  "M2 -5 Q42 -55 93 -86 M2 -5 Q51 -41 93 -53 M2 -5 Q38 -24 89 -35 M2 -5 Q35 -13 78 -19",
  "M2 0 Q46 -6 80 6 M2 0 Q47 4 75 25 M2 0 Q35 12 62 39 M2 0 Q23 20 44 52 M2 0 Q17 25 27 51",
];
const inlays = [
  "M9 -18 Q52 -80 89 -87 Q60 -72 9 -18 M39 -37 Q69 -67 87 -73 Q83 -61 39 -37 M46 -29 Q75 -49 87 -48 Q83 -39 46 -29 M39 -19 Q65 -30 78 -29 Q72 -21 39 -19",
  "M12 6 Q43 13 58 31 Q41 28 12 6 M9 8 Q31 24 37 43 Q22 37 9 8 M11 3 Q49 4 66 16 Q48 16 11 3",
];
const spots = [
  [96, -81, 1.6],
  [93, -70, 2],
  [91, -61, 1],
  [89, -54, 2.2],
  [86, -39, 2.5],
  [80, -29, 1.4],
  [74, -22, 2.4],
  [71, 9, 2.5],
  [65, 21, 3.7],
  [55, 33, 2.4],
  [42, 42, 2.2],
  [30, 46, 1.7],
  [22, 42, 1.2],
];
// Offset the highlights from the veins for a beveled glass edge.
const facets = [
  "M6 -9 Q47 -48 91 -55 L74 -46 Z M5 -7 L79 -33 L63 -23 Z M9 -6 L72 -17 L55 -8 Z",
  "M6 1 L65 6 L40 9 Z M11 9 L54 34 L39 31 Z M11 13 L28 45 L20 38 Z",
];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const radians = Math.PI / 180;
const tau = 2 * Math.PI;
let shapes;
function wingShapes() {
  // Construct paths only in a rendering context, never at module load.
  return (shapes ??= [fore, hind]
    .map((outline, i) => ({
      outline: new Path2D(outline),
      veins: new Path2D(veins[i]),
      inlays: new Path2D(inlays[i]),
      facets: new Path2D(facets[i]),
    }))
    .reverse());
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function halo(ctx, x, y, r, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function glint(ctx, x, y, radius) {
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

function drawWing(ctx, color, sheen, phase) {
  const glass = ctx.createRadialGradient(1, 0, 1, 10, -17, 120);
  glass.addColorStop(0, "#172441");
  glass.addColorStop(0.15, color + "c9");
  glass.addColorStop(0.29 + sheen * 0.12, "#eeffffec");
  glass.addColorStop(0.48, color + "e5");
  glass.addColorStop(0.66, "#4030a8d6");
  glass.addColorStop(0.79, color + "a0");
  glass.addColorStop(1, "#191733");
  const gold = ctx.createLinearGradient(0, -89, 45, 49);
  ["#fffbd6", "#b37638", "#ffefbb", "#c88d52", "#fffbed"].forEach((value, i) =>
    gold.addColorStop(i / 4, value),
  );
  for (const wing of wingShapes()) {
    ctx.fillStyle = glass;
    ctx.fill(wing.outline);
    ctx.fillStyle = "#14285777";
    ctx.fill(wing.facets);
    ctx.strokeStyle = "#131631bc";
    ctx.lineWidth = 5;
    ctx.stroke(wing.outline);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.25;
    ctx.stroke(wing.outline);
    ctx.strokeStyle = "#14294791";
    ctx.lineWidth = 2.4;
    ctx.stroke(wing.veins);
    ctx.strokeStyle = "#fff3cead";
    ctx.lineWidth = 0.9;
    ctx.stroke(wing.veins);
    ctx.fillStyle = "rgba(255,255,255," + (0.24 + 0.56 * sheen) + ")";
    ctx.fill(wing.inlays);
  }
  for (const [x, y, r] of spots) {
    dot(ctx, x, y, r + 1, "#16163795");
    dot(ctx, x, y, r, gold);
  }
  glint(ctx, 91, -61, 3 + 11 * Math.pow((1 + Math.sin(phase)) / 2, 6));
  glint(ctx, 54, 32, 2 + 7 * sheen);
}

// Two unequal beats followed by a glide. Each wing rotates about the
// body axis in depth, then projects into the tilted local face plane.
export function projectButterflyWings(phase, yaw, tilt) {
  const pulse = (offset) => Math.pow((1 + Math.cos(phase - offset)) / 2, 18);
  const fold = 0.24 + 0.09 * Math.sin(phase * 2) + 0.93 * pulse(1.6) + 0.68 * pulse(2.92);
  const cosY = Math.cos(yaw),
    sinY = Math.sin(yaw);
  const cosT = Math.cos(tilt),
    sinT = Math.sin(tilt);
  const spread = Math.cos(fold),
    lift = Math.sin(fold);
  // Draw the far wing first when the tips overlap.
  return (sinY > 0 ? [1, -1] : [-1, 1]).map((side) => {
    const across = side * spread * cosY + lift * sinY;
    const depth = lift * cosY - side * spread * sinY;
    return { side, across, rise: -depth * sinT, height: cosT, sheen: clamp(depth, 0, 1) };
  });
}

function butterfly(ctx, color, phase, yaw, tilt) {
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.save();
  ctx.scale(1, 0.75);
  halo(ctx, 0, 11, 70, "#140b1ed9");
  halo(ctx, 3, 11, 34, "#130e20eb");
  ctx.restore();
  for (const wing of projectButterflyWings(phase, yaw, tilt)) {
    ctx.save();
    ctx.transform(wing.across, wing.rise, 0, wing.height, 0, 0);
    drawWing(ctx, color, wing.sheen, phase * 3 + wing.side * 1.3);
    ctx.restore();
  }
  // Gilded thorax, antennae and a jewel at the hinge.
  ctx.strokeStyle = "#ffe5a7";
  ctx.lineWidth = 1.8;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(side * 6, -38, side * 19, -44);
    ctx.stroke();
    dot(ctx, side * 19, -44, 2.1, "#fffada");
  }
  ctx.beginPath();
  ctx.ellipse(0, 4, 5, 24 * Math.cos(tilt), 0, 0, tau);
  ctx.fillStyle = "#26203a";
  ctx.fill();
  ctx.stroke();
  dot(ctx, 0, -18, 4.6, "#f9cf8d");
  dot(ctx, 0, -4, 5, color);
  glint(ctx, -1, -7, 7);
}

// A sparse arc of pearls under each eye. Fixed offsets keep the points
// registered to the skin; only their reflected light changes over time.
const pearls = [
  [0.255, 0.16, 0.012],
  [0.315, 0.183, 0.038],
  [0.38, 0.159, 0.009],
  [0.438, 0.178, 0.012],
  [0.5, 0.137, 0.045],
  [0.54, 0.091, 0.007],
  [0.57, 0.125, 0.011],
  [0.626, 0.075, 0.034],
  [0.654, 0.007, 0.009],
];
function cheek(ctx, side, phase, color) {
  for (const [x, y, r] of pearls) {
    const light = 0.5 + Math.cos(phase * 2 - x * 18) * 0.5;
    if (r > 0.02) glint(ctx, x * side, y, r * (0.48 + 0.75 * light));
    else {
      dot(ctx, x * side, y + 0.003, r, "#79411a9a");
      dot(ctx, x * side, y, r * 0.89, color);
      dot(ctx, x * side, y, r * 0.89 * light, "#fff3c2");
      dot(ctx, x * side, y - 0.003, r * 0.49, "#fff");
    }
  }
}

// Origin is the midpoint of the outer eye corners. Anchor positions use
// face scale, while the user's size slider changes only the jewelry.
export function drawGlassButterflies(
  ctx,
  pose,
  {
    time = 0,
    opacity = 1,
    scale = 1,
    color: tint,
    swapSides = false,
    yaw = 0,
    pitch = 0,
    rotation = 0,
  } = {},
) {
  const color = /^#[0-9a-f]{6}$/i.test(tint) ? tint : "#44daff";
  const ry = clamp(pose.yawRadians + yaw * radians, -1.25, 1.25);
  const rx = clamp(pose.pitchRadians + pitch * radians, -0.75, 0.75);
  const turn = Math.sin(ry);
  const phase = (time * tau) / 2.4;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle + rotation * radians);
  ctx.scale(pose.scale, pose.scale);
  ctx.globalAlpha *= clamp(opacity, 0, 1);
  for (const side of [-1, 1]) {
    const main = side === (swapSides ? -1 : 1);
    const visible = clamp((0.73 - side * turn) / 0.46, 0, 1);
    if (!visible) continue;
    const x = side * (main ? 0.89 : 0.51);
    const y = main ? -0.435 : 0.3;
    const z = main ? -0.19 : 0.025;
    const t = main ? phase : phase * 1.5 + 3.8;
    ctx.save();
    ctx.globalAlpha *= visible;
    ctx.save();
    ctx.scale(Math.cos(ry), Math.cos(rx * 0.6));
    cheek(ctx, side, t, color);
    ctx.restore();
    ctx.translate(x * Math.cos(ry) + z * turn, y * Math.cos(rx * 0.65) - z * Math.sin(rx * 0.5));
    const size = (main ? 0.47 : 0.14) * scale;
    halo(ctx, 0, 0, size * 1.5, color + "60");
    ctx.rotate(side * 0.39 + 0.045 * Math.sin(t));
    ctx.scale(size / 100, size / 100);
    butterfly(ctx, color, t, ry * 0.65 + side * 0.24, rx * 0.65 + 0.18);
    ctx.restore();
  }
  ctx.restore();
}
