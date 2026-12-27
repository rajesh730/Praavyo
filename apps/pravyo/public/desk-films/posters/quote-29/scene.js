import { clamp, mix, ramp, random, smooth } from "../../engine/motion.js";
import { drawLand, noise2, ridges } from "../../engine/land.js";
import { glow, makeCloud, sky } from "../../engine/paint.js";

/** "Clouds hide the mountain. They do not move it." Clouds close over the peak until nothing is left of it, and go. It is where it was. */
export const title = "Clouds over the mountain";
export const seconds = 14;
export const still = 1;
const W = 720;
const H = 900;

const land = (x, z) => {
  const r = Math.hypot((x + 0.15) * 0.85, (z - 6.4) * 0.8);
  const s = Math.hypot((x - 2.1) * 1.1, (z - 7.4) * 0.8);
  const rough = ridges(x * 0.55 + 1.2, z * 0.55 + 8.4);
  return (3.9 * Math.exp(-r * 0.62) + 1.2 * Math.exp(-s * 0.9)) * (0.7 + 0.45 * rough) + rough * 0.6 * smooth(clamp(r / 2)) - 0.3;
};
const surface = (x, z, h, n) => {
  const grain = noise2(x * 26, z * 26) * 0.5 + noise2(x * 70, h * 70) * 0.5;
  const snow = smooth(clamp((0.58 - (1 - n[1]) + (grain - 0.5) * 0.4 + (h - 1.1) * 0.12) * 4.2));
  const rock = 0.2 + grain * 0.2;
  return [mix(rock * 1.05, 0.95, snow), mix(rock, 0.97, snow), mix(rock * 0.98, 1, snow)];
};
/** Many clouds joined into banks, so that a phone moves four pictures and not thirty-four. */
const BANK = { x: -260, y: 290, w: 1240, h: 680 };
function cloudBanks(clouds) {
  return [0, 1, 2, 3].map((bank) => {
    const canvas = new OffscreenCanvas(BANK.w * 0.34, BANK.h * 0.34); const c = canvas.getContext("2d");
    c.scale(0.34, 0.34); c.translate(-BANK.x, -BANK.y);
    for (let i = bank; i < 34; i += 4) {
      // The first ones stand right before the peak.
      const home = i < 9 ? 190 + (i % 5) * 85 : -60 + random(i + 3) * 840;
      const y = (i < 9 ? 440 + (i % 3) * 42 : 480 + (i / 34) * 330) + random(i + 60) * 40;
      const size = 390 + random(i + 80) * 260;
      c.drawImage(clouds[i % 4], home - size / 2, y - size * 0.3, size, size * 0.55);
    }
    return canvas;
  });
}
export function bake() {
  const clouds = [1, 2, 3, 4].map((seed) => makeCloud(seed, [255, 253, 248], [142, 160, 190]));
  return { banks: cloudBanks(clouds), clouds: clouds.slice(0, 2),
  ...drawLand({ width: W, height: H, land, surface, near: 1.6, far: 15, eye: { x: 0, y: 1 }, look: { zoom: 1.35, horizon: 690 }, lights: [{ sun: [0.7, 0.5, -0.5], warm: [1.12, 1, 0.84], cool: [0.24, 0.36, 0.56], air: { colour: [0.66, 0.78, 0.9], far: 18, low: 0.72, fall: 1.7 } }] }),
  };
}

export function draw(c, t, { pictures, clouds, banks }) {
  sky(c, W, H, [[0, [22, 74, 146]], [0.45, [92, 152, 208]], [0.8, [206, 226, 240]]]);
  glow(c, 640, 330, 520, [255, 240, 205], 0.6);
  c.drawImage(pictures[0], 0, 0);
  const shut = smooth(ramp(t, 1.4, 5)) * (1 - smooth(ramp(t, 7.6, 11.8)));
  // Every cloud comes from the left, stands before the peak, and leaves to the right.
  const on = smooth(ramp(t, 1, 5.6)) * 0.5 + smooth(ramp(t, 7, 13.4)) * 0.5;
  banks.forEach((bank, i) => c.drawImage(bank, BANK.x - (0.5 - on) * 2 * (1150 + i * 130) + Math.sin(t * 0.4 + i * 2) * 14, BANK.y, BANK.w, BANK.h));
  // Low clouds are always there.
  for (let i = 0; i < 8; i += 1) c.drawImage(clouds[i % 2], ((i * 170 + t * 14) % 1200) - 330, 740 + (i % 3) * 36, 520, 250);
  if (shut > 0) glow(c, 380, 560, 700, [232, 240, 250], 0.32 * shut);
}
