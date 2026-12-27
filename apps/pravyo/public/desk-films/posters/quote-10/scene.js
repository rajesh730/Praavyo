import { clamp, mix, ramp, random, smooth } from "../../engine/motion.js";
import { drawLand, noise2, ridges } from "../../engine/land.js";
import { between, glow, limb, mist, sky, stars } from "../../engine/paint.js";

/** "Night is long, but it has never stopped a morning." The moon crosses a sleeping village; then the sun comes, as always. */
export const title = "Village from night to morning";
export const seconds = 15;
export const still = 11.6;
const W = 720;
const H = 900;

const land = (x, z) => {
  const back = 2.1 * ridges(x * 0.34 + 3, z * 0.3 + 2, 6) * smooth(clamp((z - 7) / 5));
  const hill = 0.55 * noise2(x * 0.55 + 9, z * 0.5) + 0.22 * noise2(x * 1.5, z * 1.4 + 5);
  // Rice terraces: the hill in steps.
  const step = 0.055; const k = hill / step; const flat = (Math.floor(k) + smooth(clamp((k - Math.floor(k) - 0.72) / 0.28))) * step;
  return mix(flat, hill, smooth(clamp((z - 6) / 3))) + back - 0.1;
};
const surface = (x, z, h, n) => {
  const grain = noise2(x * 30, z * 30) * 0.6 + noise2(x * 90, z * 90) * 0.4;
  const far = smooth(clamp((z - 7) / 4));
  const field = n[1] > 0.93 ? [0.34, 0.5, 0.16] : [0.3, 0.24, 0.13];
  return field.map((v, i) => mix(v, [0.17, 0.27, 0.2][i], far) * (0.65 + grain * 0.7));
};
const eye = { x: 0, y: 1.15 };
const look = { zoom: 1.05, horizon: 560 };
export const bake = () => drawLand({
  width: W, height: H, land, surface, near: 1.1, far: 17, eye, look,
  lights: [
      { sun: [0.4, 0.7, -0.5], warm: [0.16, 0.22, 0.4], cool: [0.1, 0.16, 0.3], air: { colour: [0.1, 0.16, 0.32], far: 14, low: 0.5, fall: 1.2 } },
      { sun: [0.25, 0.42, 0.8], warm: [1.5, 1.05, 0.6], cool: [0.42, 0.42, 0.42], air: { colour: [0.98, 0.72, 0.5], far: 13, low: 0.5, fall: 1.2 } },
  ],
});
export function prepare() {
  const focal = W * look.zoom;
  return { houses: Array.from({ length: 13 }, (_, i) => {
    const z = 2.7 + (i % 5) * 0.62 + random(i) * 0.4;
    const x = (random(i + 20) - 0.5) * z * 0.86;
    return { x: W / 2 + (x / z) * focal, y: look.horizon - ((land(x, z) - eye.y) / z) * focal + 2, s: 118 / z, i, z };
  }).sort((a, b) => b.z - a.z) };
}

export function draw(c, t, { pictures, houses }) {
  const dawn = smooth(ramp(t, 6.2, 10)) * (1 - smooth(ramp(t, seconds - 0.9, seconds)));
  const day = smooth(ramp(t, 7.8, 11.6)) * (1 - smooth(ramp(t, seconds - 0.9, seconds)));
  const low = between(between([28, 42, 88], [232, 120, 84], dawn), [255, 214, 150], day);
  sky(c, W, H, [[0, between([6, 11, 34], [52, 104, 172], day)], [0.36, between(between([14, 24, 62], [92, 74, 130], dawn), [150, 176, 204], day)], [0.62, low]]);
  stars(c, W, 520, t, 1 - dawn, 190);
  const mx = mix(90, 660, ramp(t, 0, 8.5)); const my = 330 - Math.sin(ramp(t, 0, 8.5) * Math.PI) * 60;
  if (dawn < 1) {
    glow(c, mx, my, 190, [190, 210, 255], 0.55 * (1 - dawn));
    c.globalAlpha = 1 - dawn; c.fillStyle = "#f4f1e2"; c.beginPath(); c.arc(mx, my, 21, 0, 7); c.fill();
    c.fillStyle = "rgba(150,155,175,.35)"; for (const [a, b, r] of [[-7, -5, 5], [6, 4, 6.5], [2, -10, 3]]) { c.beginPath(); c.arc(mx + a, my + b, r, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  const sunY = mix(600, 385, smooth(ramp(t, 7.4, 13)));
  glow(c, 400, sunY, 700, [255, 170, 90], 0.95 * dawn);
  if (day > 0) { c.globalAlpha = day; c.fillStyle = "#fff6da"; c.beginPath(); c.arc(400, sunY, 34, 0, 7); c.fill(); c.globalAlpha = 1; }
  c.drawImage(pictures[0], 0, 0);
  c.globalAlpha = day; c.drawImage(pictures[1], 0, 0); c.globalAlpha = 1;
  mist(c, W, 600, 70, t, between([70, 90, 140], [255, 214, 176], day), 0.3, 8);

  for (const { x, y, s, i } of houses) {
    const wall = between([34, 34, 58], [206, 138, 92], day); const roof = between([20, 22, 42], [96, 58, 44], day);
    c.fillStyle = `rgba(10,14,20,${0.25 + 0.15 * day})`; c.beginPath(); c.ellipse(x - s * 0.15, y + 1, s * 0.85, s * 0.12, 0, 0, 7); c.fill();
    c.fillStyle = `rgb(${wall.map(Math.round)})`; c.fillRect(x - s * 0.5, y - s * 0.55, s, s * 0.55);
    c.fillStyle = `rgba(0,0,0,.25)`; c.fillRect(x + s * 0.2, y - s * 0.55, s * 0.3, s * 0.55);
    c.fillStyle = `rgb(${roof.map(Math.round)})`; c.beginPath(); c.moveTo(x - s * 0.66, y - s * 0.52); c.lineTo(x - s * 0.36, y - s * 0.95); c.lineTo(x + s * 0.36, y - s * 0.95); c.lineTo(x + s * 0.66, y - s * 0.52); c.fill();
    // Lamps go out one by one as people sleep; one stays on. In the morning there is smoke from the stove.
    const lit = i === 4 ? 1 - day : (1 - smooth(ramp(t, 1 + i * 0.32, 1.5 + i * 0.32)));
    if (lit > 0) { c.fillStyle = `rgba(255,200,104,${lit})`; c.fillRect(x - s * 0.3, y - s * 0.4, s * 0.22, s * 0.22); glow(c, x - s * 0.19, y - s * 0.29, s * 1.2, [255, 176, 84], 0.55 * lit); }
    if (i % 3 === 0 && day > 0) for (let k = 0; k < 9; k += 1) { const u = (k / 9 + t * 0.12) % 1; c.fillStyle = `rgba(255,240,226,${0.2 * day * (1 - u)})`; c.beginPath(); c.arc(x + s * 0.2 + Math.sin(u * 5 + i) * 6 + u * 26, y - s - u * 78, 3 + u * 13, 0, 7); c.fill(); }
  }
  if (day > 0.2) for (let i = 0; i < 9; i += 1) {
    const x = -160 + ramp(t, 9, 15.4) * 1000 - i * 27 + random(i) * 16; const y = 440 - ramp(t, 9, 15.4) * 110 + Math.abs(i - 4) * 13; const f = Math.sin(t * 11 + i) * 6;
    limb(c, `rgba(40,30,44,${0.8 * day})`, 2.3, [[x - 10, y - f], [x, y], [x + 10, y - f]]);
  }
}
