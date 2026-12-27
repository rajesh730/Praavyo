import { clamp, mix, path, ramp, random, smooth } from "../../engine/motion.js";
import { drawLand, noise2, ridges } from "../../engine/land.js";
import { between, glow, mist, sky, stars } from "../../engine/paint.js";

/**
 * "The mountain does not get smaller. You get stronger."
 * A climber goes up, slips, and goes up again, further each time. The mountain
 * stays as it is; on the third try the top is reached as the sun comes.
 */
export const title = "Climber on the mountain";
export const seconds = 14;
export const still = 12.4;
const W = 720;
const H = 900;
const TOP = 11;

const land = (x, z) => {
  const r = Math.hypot((x - 0.1) * 1.05, (z - 6.2) * 0.8);
  const main = 3.35 * Math.exp(-r * 0.62);
  const rough = ridges(x * 0.62 + 4.2, z * 0.62 + 1.7);
  return main * (0.72 + 0.42 * rough) + rough * 0.75 * smooth(clamp(r / 2.2)) - 0.25;
};
const surface = (x, z, h, n) => {
  const steep = 1 - n[1];
  const grain = noise2(x * 26, z * 26) * 0.5 + noise2(x * 70, h * 70) * 0.5;
  const snow = smooth(clamp((0.62 - steep + (grain - 0.5) * 0.42 + (h - 1) * 0.07) * 4.2));
  const rock = 0.2 + grain * 0.2;
  return [mix(rock * 1.08, 0.95, snow), mix(rock * 0.96, 0.96, snow), mix(rock * 0.9, 1, snow)];
};

/** The slow part, done once in the studio. */
export function bake() {
  return drawLand({
    width: W, height: H, land, surface, near: 1.6, far: 15,
    eye: { x: 0, y: 1.05 }, look: { zoom: 1.45, horizon: 690 },
    lights: [
      { sun: [0.55, 0.62, -0.4], warm: [0.16, 0.22, 0.4], cool: [0.12, 0.19, 0.36], air: { colour: [0.13, 0.21, 0.4], far: 17, low: 0.75, fall: 1.7 } },
      { sun: [-0.78, 0.42, -0.46], warm: [1.25, 0.88, 0.55], cool: [0.2, 0.28, 0.46], air: { colour: [0.93, 0.66, 0.5], far: 19, low: 0.72, fall: 1.7 } },
    ],
  });
}

/** How far up the climber is, 0 to 1. */
const climbed = (t) => path(t, [[0, 0.04], [2.6, 0.36], [2.9, 0.37], [3.35, 0.2], [3.9, 0.19], [6.4, 0.68], [6.7, 0.69], [7.2, 0.5], [7.9, 0.49], [TOP, 1], [seconds, 1]]);
const slipping = (t) => (t > 2.85 && t < 3.5) || (t > 6.65 && t < 7.35);

export function draw(c, t, land3) {
  const day = smooth(ramp(t, 8.2, 11.8)) * (1 - smooth(ramp(t, seconds - 0.7, seconds)));
  sky(c, W, H, [[0, between([8, 16, 44], [28, 82, 156], day)], [0.45, between([22, 42, 88], [128, 170, 210], day)], [0.8, between([58, 78, 122], [255, 200, 146], day)]]);
  stars(c, W, 430, t, 1 - day);
  glow(c, 80, 470, 620, [255, 196, 120], 0.95 * day);

  c.drawImage(land3.pictures[0], 0, 0);
  c.globalAlpha = day;
  c.drawImage(land3.pictures[1], 0, 0);
  c.globalAlpha = 1;

  // The way up is the left edge of the mountain itself.
  const { skyline } = land3;
  let peak = 200;
  for (let x = 200; x < 560; x += 1) if (skyline[x] < skyline[peak]) peak = x;
  const from = peak - 250;
  const at = (p) => { const x = mix(from, peak, p); const i = Math.floor(x); return [x, mix(skyline[i], skyline[i + 1], x - i)]; };

  // The highest place of each try stays marked.
  for (const [p, since] of [[0.37, 2.9], [0.69, 6.7]]) {
    if (t < since) continue;
    const [x, y] = at(p);
    c.strokeStyle = "#1d1b26"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x, y - 17); c.stroke();
    c.fillStyle = "#fbab00"; c.beginPath(); c.moveTo(x, y - 17); c.lineTo(x + 11 + Math.sin(t * 9) * 1.5, y - 13); c.lineTo(x, y - 9); c.fill();
  }
  const p = climbed(t);
  const [x, y] = at(p);
  const fall = slipping(t);
  const won = smooth(ramp(t, TOP, TOP + 0.5));
  const step = Math.sin(p * 230);
  c.save();
  c.translate(x, y + 1);
  c.scale(1.5, 1.5);
  c.rotate(fall ? -0.75 : mix(0.2, 0, won));
  c.lineCap = "round";
  const limb = (colour, width, ...points) => { c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); points.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); };
  limb("#182238", 3.4, [0, -11], [3 + step * 2, -5], [2 + step * 3.4, 0]);
  limb("#182238", 3.4, [0, -11], [2 - step * 2, -5], [-step * 3.4, 0]);
  limb("#e2352b", 7, [0, -13], [1.4, -20]);
  limb("#fbab00", 5, [-4.6, -14], [-3.6, -20]);
  limb("#c22a22", 2.8, [1, -20], won > 0.4 ? [5, -26] : [6, -17 + step], won > 0.4 ? [8, -33] : [9, -20 + step * 2]);
  c.fillStyle = "#8a5238"; c.beginPath(); c.arc(2.4, -25.6, 3.3, 0, 7); c.fill();
  c.fillStyle = "#173a6b"; c.beginPath(); c.arc(2, -26.8, 3.5, Math.PI, 0); c.fill();
  if (won > 0.4) { limb("#4a2c1c", 1.4, [8, -26], [8, -47]); c.fillStyle = "#e2352b"; c.beginPath(); c.moveTo(8, -47); c.quadraticCurveTo(16, -49 + Math.sin(t * 8) * 2, 24, -44 + Math.sin(t * 8) * 2); c.lineTo(8, -37); c.fill(); }
  c.restore();
  if (fall) for (let i = 0; i < 16; i += 1) { c.fillStyle = `rgba(235,242,255,${0.7 * random(i + Math.floor(t * 12))})`; c.beginPath(); c.arc(x + 6 + random(i) * 46, y - random(i + 4) * 20, 1.5 + random(i + 8) * 4, 0, 7); c.fill(); }

  // Snow blown off the ridge, and mist that moves through the valley.
  for (let i = 0; i < 70; i += 1) {
    const u = (random(i) + t * (0.05 + random(i + 3) * 0.07)) % 1;
    c.fillStyle = `rgba(255,250,242,${0.3 * Math.sin(u * Math.PI) * random(i + 7)})`;
    c.beginPath(); c.ellipse(peak + u * 230, skyline[peak] - 2 + random(i + 11) * 34 * u + Math.sin(u * 9 + i) * 3, 5 + random(i + 13) * 16, 0.8 + random(i + 17), 0.1, 0, 7); c.fill();
  }
  mist(c, W, 720, 170, t, between([92, 116, 160], [255, 226, 204], day), 0.42);
}
