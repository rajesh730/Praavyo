import { clamp, mix, noise, ramp, random, smooth } from "../../engine/motion.js";
import { noise2 } from "../../engine/land.js";
import { glow } from "../../engine/paint.js";

/** "Small lamps light big rooms." A dark room. One small oil lamp is lit, and its light finds everything in it, down to the books on the shelf. The light is traced, ray by ray. */
export const title = "Lamp in a dark room";
export const seconds = 13;
export const still = 9;
const W = 720;
const H = 900;
const LAMP = [0.05, -0.62, 3.05];

// x right, y up, z away. The room is a box; the things in it are boxes and balls.
const ROOM = { low: [-2, -1.3, -1], high: [2, 2.7, 5.4] };
const box = (x, y, z, w, h, d, paint) => ({ low: [x - w / 2, y, z - d / 2], high: [x + w / 2, y + h, z + d / 2], paint });
const wood = (p) => { const g = noise2(p[0] * 3, p[1] * 40 + p[2] * 40) * 0.5 + 0.6; return [0.42 * g, 0.24 * g, 0.12 * g]; };
const plain = (colour) => () => colour;
const THINGS = [
  box(0.05, -0.76, 3.05, 1.25, 0.07, 0.8, wood), ...[[-0.5, 2.72], [0.6, 2.72], [-0.5, 3.38], [0.6, 3.38]].map(([x, z]) => box(x, -1.3, z, 0.08, 0.55, 0.08, wood)),
  box(-1.42, 0.35, 5.2, 0.95, 0.05, 0.36, wood), box(-1.42, 1.0, 5.2, 0.95, 0.05, 0.36, wood),
  ...Array.from({ length: 13 }, (_, i) => box(-1.82 + (i % 7) * 0.115, i < 7 ? 0.4 : 1.05, 5.2, 0.095, 0.3 + random(i) * 0.17, 0.25, plain([[0.62, 0.14, 0.12], [0.14, 0.3, 0.55], [0.72, 0.52, 0.16], [0.2, 0.42, 0.26], [0.7, 0.66, 0.58]][i % 5]))),
  box(1.35, -1.3, 4.55, 1.15, 0.42, 1.5, wood), box(1.35, -0.88, 4.55, 1.08, 0.13, 1.44, (p) => (Math.floor(p[0] * 9) + Math.floor(p[2] * 9)) % 2 ? [0.62, 0.16, 0.2] : [0.72, 0.6, 0.42]),
  { at: [1.32, -0.68, 5.0], r: 0.2, paint: plain([0.75, 0.72, 0.68]) },
  { at: [-1.35, -0.93, 3.95], r: 0.37, paint: (p) => { const k = 0.85 + noise2(p[0] * 9, p[1] * 30) * 0.3; return [0.6 * k, 0.29 * k, 0.16 * k]; } },
  { at: [-1.35, -0.53, 3.95], r: 0.15, paint: plain([0.5, 0.24, 0.13]) },
  box(0.42, -0.69, 3.16, 0.34, 0.05, 0.25, plain([0.16, 0.32, 0.56])), box(0.41, -0.64, 3.15, 0.3, 0.05, 0.23, plain([0.68, 0.2, 0.16])),
];
function hit(o, d) {
  let best = 1e9; let found = null; let normal = null;
  for (const thing of THINGS) {
    if (thing.r) {
      const x = o[0] - thing.at[0]; const y = o[1] - thing.at[1]; const z = o[2] - thing.at[2];
      const b = x * d[0] + y * d[1] + z * d[2]; const q = b * b - (x * x + y * y + z * z - thing.r * thing.r);
      if (q > 0) { const t = -b - Math.sqrt(q); if (t > 1e-3 && t < best) { best = t; found = thing; normal = [(x + d[0] * t) / thing.r, (y + d[1] * t) / thing.r, (z + d[2] * t) / thing.r]; } }
      continue;
    }
    let a = 1e-3; let b = best; let side = -1;
    for (let k = 0; k < 3 && a < b; k += 1) {
      let p = (thing.low[k] - o[k]) / d[k]; let q = (thing.high[k] - o[k]) / d[k]; if (p > q) [p, q] = [q, p];
      if (p > a) { a = p; side = k; } if (q < b) b = q;
    }
    if (a < b && side >= 0) { best = a; found = thing; normal = [0, 0, 0]; normal[side] = -Math.sign(d[side]); }
  }
  return found && { t: best, thing: found, normal };
}
function wallAt(o, d) {
  let best = 1e9; let side = 0;
  for (let k = 0; k < 3; k += 1) { const t = ((d[k] > 0 ? ROOM.high[k] : ROOM.low[k]) - o[k]) / d[k]; if (t < best) { best = t; side = k; } }
  const normal = [0, 0, 0]; normal[side] = -Math.sign(d[side]);
  return { t: best, normal, thing: { paint: (p) => {
    if (side === 1) { const g = noise2(p[0] * 14, p[2] * 14) * 0.25 + noise2(p[0] * 3, p[2] * 3) * 0.25 + 0.55; return d[1] < 0 ? [0.5 * g, 0.32 * g, 0.2 * g] : wood(p); }
    const u = side === 0 ? p[2] : p[0]; const g = 0.72 + noise2(u * 5, p[1] * 5) * 0.24 + noise2(u * 40, p[1] * 40) * 0.12;
    return p[1] < -0.45 ? [0.6 * g, 0.27 * g, 0.16 * g] : [0.82 * g, 0.72 * g, 0.56 * g];
  } } };
}
/** The room as the lamp shows it. */
export function bake() {
  const w = 480; const h = 600; const data = new ImageData(w, h); const eye = [0, 0.28, -0.75];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const d = [((x + 0.5) / w - 0.5) * 0.98, 0.5 - (y / h) * 1.2 + 0.05, 1]; const l = Math.hypot(...d); d.forEach((v, i) => { d[i] = v / l; });
    const wall = wallAt(eye, d); const near = hit(eye, d); const seen = near && near.t < wall.t ? near : wall;
    const p = eye.map((v, i) => v + d[i] * seen.t); const colour = seen.thing.paint(p); const n = seen.normal;
    let light = 0; let long = 0;
    // The flame has a size, so shadows are soft.
    for (let k = 0; k < 6; k += 1) {
      const to = [LAMP[0] + (random(k + x * 0.37 + y * 1.7) - 0.5) * 0.09, LAMP[1] + 0.05 + random(k * 3 + x + y * 0.3) * 0.12, LAMP[2] + (random(k * 7 + x * 1.3 + y) - 0.5) * 0.09].map((v, i) => v - p[i]);
      long = Math.hypot(...to); to.forEach((v, i) => { to[i] = v / long; });
      const face = clamp(n[0] * to[0] + n[1] * to[1] + n[2] * to[2]); if (!face) continue;
      const block = hit(p.map((v, i) => v + n[i] * 0.004), to); if (!block || block.t > long - 0.05) light += face / (0.32 + long * long) / 6;
    }
    // A little comes back from the walls into every shadow.
    const all = light * 3.1 + 0.085 * (0.6 + 0.4 * n[1] + 0.4); const at = (y * w + x) * 4;
    [1.12, 0.72, 0.38].forEach((v, i) => { data.data[at + i] = 255 * (1 - Math.exp(-colour[i] * v * all * 2.1)) ** 0.8; }); data.data[at + 3] = 255;
  }
  const canvas = new OffscreenCanvas(w, h); canvas.getContext("2d").putImageData(data, 0, 0);
  return { canvas };
}

export function draw(c, t, { canvas }) {
  const lit = smooth(ramp(t, 1.5, 2.1)) * (1 - smooth(ramp(t, seconds - 0.7, seconds)));
  const wide = found(t); const flicker = 1 + noise(t * 7, 3) * 0.045 + noise(t * 17, 5) * 0.025;
  c.fillStyle = "#05060d"; c.fillRect(0, 0, W, H);
  const x = 367; const y = 553;
  if (lit > 0) {
    c.imageSmoothingQuality = "high"; c.globalAlpha = clamp(lit * flicker); c.drawImage(canvas, 0, 0, W, H); c.globalAlpha = 1;
    // Its light goes out from the flame until it has found the whole room.
    const far = mix(70, 1500, wide); const g = c.createRadialGradient(x, y, far * 0.28, x, y, far); g.addColorStop(0, "rgba(5,6,13,0)"); g.addColorStop(1, `rgba(5,6,13,${1 - smooth(ramp(wide, 0.6, 1)) * 0.75})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  // By night: only a thin blue from outside.
  glow(c, 560, 300, 420, [50, 72, 130], 0.2 * (1 - lit * 0.8));
  c.fillStyle = "#4d2413"; c.beginPath(); c.moveTo(x - 40, y + 18); c.quadraticCurveTo(x, y + 27, x + 46, y + 14); c.quadraticCurveTo(x + 30, y + 47, x, y + 47); c.quadraticCurveTo(x - 32, y + 46, x - 40, y + 18); c.fill();
  if (lit > 0) { c.fillStyle = `rgba(232,140,70,${0.8 * lit})`; c.beginPath(); c.ellipse(x + 2, y + 18, 40, 5.5, -0.05, 0, 7); c.fill(); }
  const strike = ramp(t, 0.7, 1.5) * (1 - ramp(t, 1.9, 2.4));
  if (strike > 0) { const mx = mix(x + 210, x + 10, smooth(ramp(t, 0.7, 1.5))); const my = mix(y - 60, y, smooth(ramp(t, 0.7, 1.5))); c.strokeStyle = "#c9a878"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + 46, my - 20); c.stroke(); glow(c, mx, my - 6, 110, [255, 160, 70], strike); c.fillStyle = "#ffe9ae"; c.beginPath(); c.ellipse(mx, my - 8, 4, 10, 0, 0, 7); c.fill(); }
  if (lit > 0) {
    const tall = 44 * lit * flicker; const lean = noise(t * 3, 9) * 5;
    glow(c, x + 6, y - 12, 230 * flicker, [255, 160, 70], 0.75 * lit);
    for (const [k, colour] of [[1, "rgba(255,136,30,.9)"], [0.72, "#ffc24a"], [0.42, "#fff6d2"]]) { c.fillStyle = colour; c.beginPath(); c.moveTo(x + 6 + lean, y + 10 - tall * k * 1.25); c.bezierCurveTo(x + 6 + 13 * k, y - 10 * k, x + 6 + 15 * k, y + 14, x + 6, y + 15); c.bezierCurveTo(x + 6 - 15 * k, y + 14, x + 6 - 11 * k, y - 10 * k, x + 6 + lean, y + 10 - tall * k * 1.25); c.fill(); }
    for (let i = 0; i < 26; i += 1) { const u = (random(i) + t * 0.035) % 1; c.fillStyle = `rgba(255,214,150,${0.4 * wide * Math.sin(u * Math.PI) * random(i + 4)})`; c.beginPath(); c.arc(x + (random(i + 8) - 0.5) * 560 + noise(t * 0.4 + i, i) * 24, 760 - u * 560, 1.3, 0, 7); c.fill(); }
  }
}
/** How much of the room the light has found. */
const found = (t) => smooth(ramp(t, 1.7, 7.6));
