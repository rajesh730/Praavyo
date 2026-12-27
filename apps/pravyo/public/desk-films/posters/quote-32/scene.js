import { clamp, mix, ramp, random, smooth } from "../../engine/motion.js";
import { drawLand, noise2 } from "../../engine/land.js";
import { between, glow, limb, person, rgb, sky, stars } from "../../engine/paint.js";

/**
 * "I don't know" doesn't mean I can never know.
 * The night sky is one big question mark. A boy opens his book, and with every
 * page a few of its stars find their place, until they are a lamp that lights the hill.
 */
export const title = "Question that turns into light";
export const seconds = 15;
export const still = 12.4;
const W = 720;
const H = 900;
const CX = 360;

const land = (x, z) => 0.62 * Math.exp(-((x * 0.62) ** 2) - ((z - 2.6) * 0.75) ** 2) + 0.05 * noise2(x * 2.2, z * 2.2) + (0.35 * noise2(x * 0.45 + 4, z * 0.4) + 0.5 * noise2(x * 0.16 + 9, z * 0.2)) * smooth(clamp((z - 5) / 5));
const surface = (x, z, h, n) => { const g = noise2(x * 60, z * 26) * 0.6 + noise2(x * 150, z * 60) * 0.4; return [0.24, 0.4, 0.15].map((v) => v * (0.45 + g * 0.95) * (0.7 + 0.3 * n[1])); };
export const bake = () => drawLand({
  width: W, height: H, land, surface, near: 1.2, far: 18, eye: { x: 0, y: 0.62 }, look: { zoom: 1.15, horizon: 776 },
  lights: [
    { sun: [-0.4, 0.7, -0.5], warm: [0.13, 0.19, 0.36], cool: [0.09, 0.14, 0.28], air: { colour: [0.1, 0.15, 0.32], far: 12, low: 0.4, fall: 1.4 } },
    { sun: [0, 0.9, 0.3], warm: [1.25, 0.95, 0.5], cool: [0.3, 0.28, 0.24], air: { colour: [0.52, 0.42, 0.36], far: 12, low: 0.4, fall: 1.4 } },
  ],
});

/** `count` places, evenly along a line of points. */
function along(points, count) {
  const parts = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1])); const all = parts.reduce((a, b) => a + b, 0);
  return Array.from({ length: count }, (_, n) => { let far = (all * n) / (count - 1); let i = 0; while (i < parts.length - 1 && far > parts[i]) { far -= parts[i]; i += 1; } const k = clamp(far / parts[i]); return [mix(points[i][0], points[i + 1][0], k), mix(points[i][1], points[i + 1][1], k)]; });
}
const arc = (x, y, r, from, to, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(from, to, i / n) * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const DOWN = 34;
const lower = (points) => points.map(([x, y]) => [x, y + DOWN]);
const QUESTION = lower([...along([...arc(CX, 408, 62, 0.95, 2.28), [CX + 24, 478], [CX, 506], [CX, 540]], 30), ...along(arc(CX, 584, 7, 0, 2, 10), 6)]);
const LAMP = lower([...along([[CX - 30, 536], [CX - 34, 508], ...arc(CX, 430, 76, 0.72, 2.28), [CX + 34, 508], [CX + 30, 536], [CX - 30, 536]], 26), ...along([[CX - 27, 552], [CX + 27, 552]], 3), ...along([[CX - 20, 567], [CX + 20, 567]], 2), ...along([[CX - 22, 440], [CX - 9, 462], [CX, 438], [CX + 9, 462], [CX + 22, 440]], 5)]);
/** The lines of the lamp: which star is joined to the next. */
const JOINED = LAMP.map((_, i) => i).filter((i) => ![25, 28, 30, 35].includes(i));
const PAGES = [3.2, 4.5, 5.8, 7.1, 8.4];

export function prepare() {
  // Every star goes with one of the pages he turns.
  return { goes: LAMP.map((_, i) => PAGES[Math.floor((i / LAMP.length) * PAGES.length)] + 0.25 + random(i + 3) * 0.5) };
}

export function draw(c, t, { pictures, goes }) {
  const end = 1 - smooth(ramp(t, seconds - 0.8, seconds));
  const known = smooth(ramp(t, 9.9, 11.2)) * end;
  const back = smooth(ramp(t, seconds - 0.8, seconds));
  sky(c, W, H, [[0, between([5, 10, 32], [12, 22, 58], known)], [0.5, between([14, 26, 68], [44, 52, 100], known)], [0.84, between([38, 56, 108], [150, 112, 104], known)]]);
  stars(c, W, 700, t, 0.75 - known * 0.35, 150);
  glow(c, CX, 474, 520, [255, 206, 112], 0.85 * known);

  const at = QUESTION.map(([x, y], i) => {
    const k = smooth(ramp(t, goes[i], goes[i] + 1.2)); const [a, b] = LAMP[i]; const lift = Math.sin(k * Math.PI) * 34;
    return { x: mix(x, a, k) + (random(i) - 0.5) * lift, y: mix(y, b, k) - lift + Math.sin(t * 1.2 + i) * 1.2, k };
  });
  // Inside the lamp there is light when all of it is known.
  if (known > 0) { c.fillStyle = rgb([255, 226, 150], 0.34 * known); c.beginPath(); LAMP.slice(0, 26).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); glow(c, CX, 482, 150, [255, 236, 176], 0.9 * known); }
  for (const [wide, alpha] of [[7, 0.14], [2, 0.75]]) {
    c.strokeStyle = rgb([255, 214, 130], alpha * end); c.lineWidth = wide; c.lineCap = "round"; c.beginPath();
    for (const i of JOINED) { const a = at[i]; const b = at[i + 1]; if (a.k > 0.98 && b.k > 0.98) { c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); } }
    c.stroke();
  }
  c.globalAlpha = 1 - back * 0.6;
  for (const [size, alpha] of [[8, 0.16], [2.9, 1]]) for (const learned of [false, true]) {
    c.fillStyle = learned ? rgb([255, 224, 150], alpha) : rgb([206, 222, 255], alpha); c.beginPath();
    at.forEach(({ x, y, k }, i) => { if (k > 0.5 !== learned) return; const r = size * (0.85 + 0.25 * Math.sin(t * 3 + i * 1.7)); c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); });
    c.fill();
  }
  c.globalAlpha = 1;

  c.drawImage(pictures[0], 0, 0);
  // His lantern first lights only himself; at the end the whole hill is bright.
  c.globalAlpha = known; c.drawImage(pictures[1], 0, 0); c.globalAlpha = 1;
  const y = 776; const x = CX - 22; const flicker = 1 + Math.sin(t * 11) * 0.03 + Math.sin(t * 17) * 0.02;
  glow(c, x + 92, y - 14, 190 * flicker, [255, 170, 80], 0.6 - known * 0.25);
  c.save(); c.translate(x + 20, y + 6); c.scale(1, 0.16); c.fillStyle = "rgba(4,8,20,.5)"; c.beginPath(); c.arc(0, 0, 74, 0, 7); c.fill(); c.restore();
  person(c, x, y + 4, 196, { shirt: "#3f7fc0", hand: [0.24, 0.16], sit: true });
  // The book: a page turns before each few stars find their place.
  c.save(); c.translate(x + 62, y - 58); c.rotate(0.1);
  c.fillStyle = "#8f2536"; c.fillRect(-31, -3, 62, 8); c.fillStyle = "#fbf3df"; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-15, -9, -29, -3); c.lineTo(-29, -7); c.quadraticCurveTo(-15, -14, 0, -4); c.quadraticCurveTo(15, -14, 29, -7); c.lineTo(29, -3); c.quadraticCurveTo(15, -9, 0, 0); c.fill();
  for (const page of PAGES) { const k = ramp(t, page - 0.35, page + 0.35); if (k <= 0 || k >= 1) continue; const a = k * Math.PI; limb(c, "#fffaf0", 2.6, [[0, -4], [Math.cos(a) * 14, -5 - Math.sin(a) * 17], [Math.cos(a) * 27, -6 - Math.sin(a) * 24]]); }
  c.restore();
  const busy = PAGES.reduce((sum, page) => sum + Math.sin(ramp(t, page, page + 1) * Math.PI), 0); glow(c, x + 62, y - 70, 90, [255, 226, 160], 0.45 * busy);
  // What he has read rises to the sky as small lights.
  c.fillStyle = "rgba(255,224,150,.85)"; c.beginPath();
  for (const page of PAGES) for (let i = 0; i < 7; i += 1) { const u = ramp(t, page + i * 0.06, page + 1 + i * 0.06); if (u <= 0 || u >= 1) continue; const px = mix(x + 62, CX + (random(page + i) - 0.5) * 120, u) + Math.sin(u * 7 + i) * 9; const py = mix(y - 70, 594, u); const r = 2.6 * Math.sin(u * Math.PI); c.moveTo(px + r, py); c.arc(px, py, Math.max(0.1, r), 0, 7); }
  c.fill();
  // The lantern in the grass.
  limb(c, "#2a2320", 2.4, [[x + 84, y - 26], [x + 92, y - 36], [x + 100, y - 26]]); c.fillStyle = "#2a2320"; c.fillRect(x + 82, y - 27, 20, 4); c.fillRect(x + 81, y - 1, 22, 5); c.fillStyle = "#ffd98a"; c.fillRect(x + 84, y - 23, 16, 22); c.fillStyle = "#fff4cf"; c.beginPath(); c.ellipse(x + 92, y - 10, 3.6, 8 * flicker, 0, 0, 7); c.fill();
}
