// Air, light and clouds for posters.
import { clamp, mix, random, smooth } from "./motion.js";
import { noise2 } from "./land.js";

export const rgb = (colour, a = 1) => `rgba(${colour.map((v) => Math.round(v)).join(",")},${a})`;
export const between = (a, b, x) => a.map((v, i) => mix(v, b[i], x));

export function sky(c, w, h, stops) {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach(([at, colour]) => g.addColorStop(at, rgb(colour)));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}
/** Light is added to what is there, as in the air, so it never turns grey. */
export function glow(c, x, y, size, colour, strength, mode = "screen") {
  if (strength <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, size);
  for (const [at, a] of [[0, 1], [0.12, 0.62], [0.3, 0.27], [0.6, 0.07], [1, 0]]) g.addColorStop(at, rgb(colour, a * strength));
  c.save();
  c.globalCompositeOperation = mode;
  c.fillStyle = g;
  c.fillRect(x - size, y - size, size * 2, size * 2);
  c.restore();
}
export function stars(c, w, h, t, strength, count = 130) {
  if (strength <= 0) return;
  for (let i = 0; i < count; i += 1) {
    c.fillStyle = `rgba(255,255,255,${strength * (0.2 + 0.65 * random(i + 5)) * (0.75 + 0.25 * Math.sin(t * 3 + i * 2))})`;
    const s = 1.1 + random(i + 9) ** 3 * 2.4;
    c.fillRect(random(i) * w, random(i + 200) * h, s, s);
  }
}
/** A cloud with a lit side and a shadow side, made once. */
export function makeCloud(seed, light, shade, w = 420, h = 230) {
  const canvas = new OffscreenCanvas(w, h);
  const c = canvas.getContext("2d");
  const data = new ImageData(w, h);
  const thick = (x, y) => {
    let sum = 0; let size = 0.5; let f = 0.017;
    for (let i = 0; i < 5; i += 1) { sum += noise2(x * f + seed * 13.7, y * f * 1.25 + seed * 5.1) * size; size *= 0.52; f *= 2.1; }
    const dx = (x / w - 0.5) * 2; const dy = (y / h - 0.56) * 2;
    return clamp((sum + 0.4 - 0.95 * (dx * dx + dy * dy * (dy > 0 ? 2 : 1)) - 0.34) * 2.7);
  };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const d = thick(x, y);
    if (!d) continue;
    const lit = clamp(0.62 + (d - thick(x - 9, y - 13)) * 1.5 - (y / h - 0.45) * 0.55);
    const at = (y * w + x) * 4;
    for (let k = 0; k < 3; k += 1) data.data[at + k] = mix(shade[k], light[k], lit);
    data.data[at + 3] = 255 * smooth(d);
  }
  c.putImageData(data, 0, 0);
  return canvas;
}
/** Thin mist that lies in a valley and moves. */
export function mist(c, w, y, deep, t, colour, strength, count = 11) {
  for (let i = 0; i < count; i += 1) {
    const size = 170 + random(i + 51) * 170;
    const x = ((random(i + 31) * (w + 600) + t * (9 + i * 2)) % (w + 600)) - 300;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, size);
    g.addColorStop(0, rgb(colour, strength));
    g.addColorStop(1, rgb(colour, 0));
    c.save(); c.translate(x, y + random(i + 41) * deep); c.scale(1.7, 0.42); c.fillStyle = g; c.fillRect(-size, -size, size * 2, size * 2); c.restore();
  }
}
export function limb(c, colour, width, points) {
  c.lineCap = c.lineJoin = "round"; c.strokeStyle = colour; c.lineWidth = width; c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
}
/** A person `tall` pixels high, standing at x, y. `hand`: where the right hand is, from the shoulder. */
export function person(c, x, y, tall, { shirt, legs = "#1f2c49", hand = [0.1, 0.24], turn = 1, sit = false, hair = "#1b1420", dress = false, plait = dress }) {
  const hip = sit ? -0.12 : -0.47; const shoulder = hip - 0.33; const skin = "#96603f"; const dim = "#74462d";
  const leg = (points, colour) => { limb(c, colour, 0.075, points); const [fx, fy] = points.at(-1); limb(c, "#17151d", 0.045, [[fx, fy], [fx + 0.05, fy + 0.005]]); };
  const arm = (dx, colour) => limb(c, colour, 0.05, [[dx, shoulder + 0.045], [hand[0] * 0.5 + dx, shoulder + hand[1] * 0.68 + 0.05], [hand[0], shoulder + hand[1]]]);
  c.save(); c.translate(x, y); c.scale(tall * turn, tall);
  if (sit) { leg([[0, hip + 0.02], [0.2, -0.24], [0.29, -0.03]], "#16203a"); leg([[0, hip + 0.03], [0.22, -0.13], [0.36, -0.03]], legs); } else { leg([[-0.035, hip], [-0.05, -0.03]], "#16203a"); leg([[0.035, hip], [0.05, -0.03]], legs); }
  arm(0.05, dim);
  c.beginPath(); c.moveTo(-0.085, shoulder + 0.045); c.quadraticCurveTo(-0.075, shoulder, 0, shoulder - 0.005); c.quadraticCurveTo(0.08, shoulder, 0.085, shoulder + 0.045);
  if (dress) { c.lineTo(0.07, hip - 0.09); c.lineTo(0.15, hip + 0.19); c.quadraticCurveTo(0, hip + 0.22, -0.15, hip + 0.19); c.lineTo(-0.068, hip - 0.09); } else { c.lineTo(0.08, hip + 0.04); c.lineTo(-0.08, hip + 0.04); }
  c.closePath(); c.fillStyle = shirt; c.fill();
  c.save(); c.clip(); c.fillStyle = "rgba(12,14,36,.26)"; c.fillRect(-0.2, shoulder - 0.02, 0.17, 0.7); c.restore(); // Its side away from the sun.
  limb(c, shirt, 0.066, [[0, shoulder + 0.045], [hand[0] * 0.3, shoulder + 0.045 + hand[1] * 0.42]]);
  limb(c, skin, 0.045, [[hand[0] * 0.36, shoulder + 0.05 + hand[1] * 0.5], [hand[0] * 0.55, shoulder + hand[1] * 0.72 + 0.03], [hand[0], shoulder + hand[1]]]);
  limb(c, dim, 0.05, [[0, shoulder + 0.01], [0.006, shoulder - 0.05]]);
  if (plait) { limb(c, hair, 0.034, [[-0.055, shoulder - 0.1], [-0.095, shoulder - 0.01], [-0.085, shoulder + 0.13]]); limb(c, "#fbab00", 0.03, [[-0.086, shoulder + 0.12], [-0.085, shoulder + 0.135]]); }
  c.fillStyle = skin; c.beginPath(); c.ellipse(0.012, shoulder - 0.11, 0.06, 0.074, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(0.072, shoulder - 0.1, 0.012, 0.012, 0, 0, 7); c.fill();
  c.fillStyle = hair; c.beginPath(); c.moveTo(0.066, shoulder - 0.142); c.quadraticCurveTo(0.03, shoulder - 0.128, 0.0, shoulder - 0.11); c.lineTo(-0.012, shoulder - 0.075); c.quadraticCurveTo(-0.075, shoulder - 0.06, -0.066, shoulder - 0.13); c.quadraticCurveTo(-0.05, shoulder - 0.205, 0.012, shoulder - 0.2); c.quadraticCurveTo(0.066, shoulder - 0.195, 0.066, shoulder - 0.142); c.fill();
  c.fillStyle = "#17151d"; c.beginPath(); c.arc(0.048, shoulder - 0.112, 0.0065, 0, 7); c.fill();
  c.restore();
}
