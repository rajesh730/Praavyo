import { clamp, mix, path, ramp, random, smooth } from "../../engine/motion.js";
import { drawLand, noise2, ridges } from "../../engine/land.js";
import { between, glow, limb, mist, person, rgb, sky } from "../../engine/paint.js";

/**
 * "Be not as you are, but as you should be."
 * A girl sits by a lake. The water already shows who she can be. She stands up,
 * studies and grows, step by step, until she and her reflection are the same.
 */
export const title = "Growing into your reflection";
export const seconds = 15;
export const still = 12.6;
const W = 720;
const H = 900;
const SHORE = 520;
const FEET = 604;
const X = 352;
const GROWN = 232;

const land = (x, z) => 2.5 * ridges(x * 0.4 + 6.1, z * 0.36 + 3.3) * smooth(clamp((z - 5.4) / 4)) * (0.62 + 0.38 * smooth(clamp(Math.abs(x + 0.3) / 2.6))) + 0.42 * noise2(x * 0.7 + 3, z * 0.6) * smooth(clamp((z - 4.4) / 2)) - 0.04;
const surface = (x, z, h, n) => {
  const grain = noise2(x * 28, z * 28) * 0.55 + noise2(x * 80, h * 80) * 0.45;
  const snow = smooth(clamp((h - 1.02 + (grain - 0.5) * 0.7 - (1 - n[1]) * 0.7) * 3.4));
  const wood = smooth(clamp((0.62 - h + grain * 0.3) * 4));
  const rock = [0.3, 0.29, 0.31].map((v, i) => mix(v, [0.13, 0.24, 0.14][i], wood) * (0.6 + grain * 0.8));
  return rock.map((v) => mix(v, 0.95, snow));
};
export const bake = () => drawLand({
  width: W, height: H, land, surface, near: 4.2, far: 17, eye: { x: 0, y: 0.32 }, look: { zoom: 1.5, horizon: SHORE - 6 },
  lights: [
    { sun: [0.3, 0.7, -0.5], warm: [0.3, 0.36, 0.5], cool: [0.2, 0.26, 0.4], air: { colour: [0.3, 0.38, 0.52], far: 17, low: 0.6, fall: 1.5 } },
    { sun: [0.72, 0.4, -0.5], warm: [1.3, 0.94, 0.62], cool: [0.26, 0.33, 0.46], air: { colour: [0.98, 0.77, 0.58], far: 18, low: 0.6, fall: 1.5 } },
  ],
});

/** A graduate's cap on a person `tall` high. */
function cap(c, tall, k, top = "#1d2c52") {
  if (k <= 0) return;
  c.save(); c.globalAlpha *= k; c.translate(X + tall * 0.01, FEET - tall * 0.985 - (1 - k) * 26); c.scale(tall, tall);
  c.fillStyle = "#101a33"; c.beginPath(); c.moveTo(-0.062, 0.02); c.lineTo(0.064, 0.02); c.lineTo(0.06, -0.03); c.lineTo(-0.058, -0.03); c.fill();
  c.fillStyle = top; c.beginPath(); c.moveTo(-0.125, -0.028); c.lineTo(0, -0.066); c.lineTo(0.125, -0.028); c.lineTo(0, 0.008); c.fill();
  limb(c, "#fbab00", 0.01, [[0, -0.03], [0.092, -0.016], [0.096, 0.05]]);
  c.restore();
}
function book(c, tall, colour = "#f7efdc") {
  c.save(); c.translate(X + tall * 0.2, FEET - tall * 0.61); c.scale(tall, tall); c.rotate(0.12);
  c.fillStyle = "#173a6b"; c.fillRect(-0.085, -0.052, 0.17, 0.1); c.fillStyle = colour; c.fillRect(-0.077, -0.058, 0.074, 0.094); c.fillRect(0.003, -0.058, 0.074, 0.094);
  c.restore();
}
/** A flat stone with an uneven edge. */
function stone(c, colour, x, y, wide, high, rough) {
  c.fillStyle = colour; c.beginPath();
  for (let i = 0; i < 44; i += 1) { const a = (i / 44) * Math.PI * 2; const r = 1 - rough * noise2(Math.cos(a) * 2.1 + 5, Math.sin(a) * 2.1 + wide); c.lineTo(x + Math.cos(a) * wide * r, y + Math.sin(a) * high * r); }
  c.fill();
}
/** How tall she is: every time she has studied, she has grown. */
const TALL = [[0, 134], [3.4, 134], [4.4, 162], [5.6, 162], [6.6, 196], [7.8, 196], [9, GROWN], [seconds, GROWN]];

export function draw(c, t, { pictures }) {
  const end = 1 - smooth(ramp(t, seconds - 0.7, seconds));
  const day = smooth(ramp(t, 2, 10.4)) * end;
  const same = smooth(ramp(t, 9.4, 10.6)) * end;
  const top = between([40, 62, 104], [38, 104, 176], day); const half = between([98, 118, 152], [150, 192, 216], day); const low = between([168, 162, 170], [255, 214, 158], day);
  const scenery = () => {
    sky(c, W, SHORE, [[0, top], [0.55, half], [1, low]]);
    glow(c, 560, mix(480, 340, day), 420, [255, 222, 160], 0.35 + 0.55 * day);
    c.drawImage(pictures[0], 0, 0, W, SHORE, 0, 0, W, SHORE);
    c.globalAlpha = day; c.drawImage(pictures[1], 0, 0, W, SHORE, 0, 0, W, SHORE); c.globalAlpha = 1;
  };
  scenery();

  // The lake: everything above it once more, upside down and a little darker.
  c.save(); c.beginPath(); c.rect(0, SHORE, W, H - SHORE); c.clip();
  c.translate(0, SHORE * 2); c.scale(1, -1); scenery(); c.restore();
  const water = c.createLinearGradient(0, SHORE, 0, H); water.addColorStop(0, rgb(between([40, 58, 92], [60, 110, 140], day), 0.18)); water.addColorStop(1, rgb(between([12, 24, 52], [14, 52, 86], day), 0.8));
  c.fillStyle = water; c.fillRect(0, SHORE, W, H - SHORE);
  mist(c, W, SHORE - 6, 16, t, between([170, 184, 206], [255, 232, 206], day), 0.26, 6);

  // In the water: who she can be, there from the beginning.
  c.save(); c.translate(0, (FEET + 5) * 2); c.scale(1, -1); c.globalAlpha = 0.6 + 0.24 * day;
  glow(c, X, FEET - GROWN * 0.6, 200, [255, 216, 140], 0.32 + 0.16 * Math.sin(t * 1.6) * (1 - same));
  person(c, X, FEET, GROWN, { shirt: "#c43b4e", hand: [0.2, 0.2], dress: true }); book(c, GROWN); cap(c, GROWN, 1, "#5f7fc4");
  c.restore();
  // Small waves lie over it, more of them when she takes a step.
  const stir = path(t, [[0, 0.35], [2.6, 0.35], [3, 1], [9, 0.9], [11, 0.16], [seconds, 0.35]]);
  for (const [colour, from] of [[rgb(between([150, 172, 206], [255, 236, 204], day), 0.34), 0], [rgb(between([16, 30, 60], [18, 62, 96], day), 0.4), 60]]) {
    c.fillStyle = colour; c.beginPath();
    for (let i = from; i < from + 60; i += 1) {
      const deep = random(i) ** 1.2; const y = SHORE + 8 + deep * (H - SHORE - 14); const long = (16 + random(i + 9) * 60) * (0.4 + deep); const x = random(i + 4) * W + Math.sin(t * 0.8 + i) * 12;
      const thick = (0.6 + deep * 2) * stir * (0.55 + 0.45 * Math.sin(t * 2 + i * 1.9)); c.moveTo(x + long, y); c.ellipse(x, y, long, Math.max(0.1, thick), 0, 0, 7);
    }
    c.fill();
  }

  // The stone she is on, wet at its edge.
  stone(c, "rgba(8,14,30,.42)", X + 4, FEET + 22, 146, 20, 0.3);
  stone(c, rgb(between([34, 40, 58], [70, 62, 62], day)), X + 4, FEET + 12, 134, 21, 0.34);
  stone(c, rgb(between([66, 74, 96], [140, 122, 108], day)), X + 3, FEET + 5, 126, 17, 0.34);
  stone(c, rgb(between([88, 98, 122], [192, 170, 146], day)), X + 12, FEET, 104, 11, 0.5);
  c.fillStyle = "rgba(20,22,34,.22)"; c.beginPath(); for (let i = 0; i < 40; i += 1) { const a = random(i) * 6.3; const r = random(i + 5) ** 0.5; c.rect(X + 4 + Math.cos(a) * r * 88, FEET + 3 + Math.sin(a) * r * 9, 3 + random(i + 8) * 9, 1.3); } c.fill();
  const tall = path(t, TALL); const up = smooth(ramp(t, 2.3, 2.9)); const step = [3.4, 5.6, 7.8].reduce((sum, at) => sum + Math.sin(ramp(t, at, at + 1) * Math.PI), 0);
  c.globalAlpha = end;
  if (up < 1) { c.globalAlpha = (1 - up) * end; person(c, X - 14, FEET + 2, 158, { shirt: "#c43b4e", hand: [0.2, 0.26], sit: true, plait: true }); }
  if (up > 0) {
    c.globalAlpha = up * end; person(c, X, FEET - step * 4, tall, { shirt: "#c43b4e", hand: [0.2, 0.2], dress: true });
    if (t > 2.9) { c.globalAlpha = smooth(ramp(t, 2.9, 3.4)) * end; book(c, tall); }
    c.globalAlpha = end; cap(c, tall, smooth(ramp(t, 9.4, 10.2)));
  }
  c.globalAlpha = 1;
  // Both the same: the light goes out over the water in rings.
  if (same > 0) {
    glow(c, X, FEET - 130, 260, [255, 214, 130], 0.42 * same);
    for (let i = 0; i < 3; i += 1) { const u = ((t - 10) * 0.32 + i / 3) % 1; if (u < 0) continue; c.strokeStyle = `rgba(255,240,206,${0.5 * same * (1 - u)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(X, FEET + 8, 116 + u * 260, 18 + u * 44, 0, 0, 7); c.stroke(); }
  }
}
