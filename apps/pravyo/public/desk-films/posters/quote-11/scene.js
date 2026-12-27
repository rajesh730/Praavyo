import { clamp, mix, path, ramp, random, smooth } from "../../engine/motion.js";
import { drawLand, noise2, ridges } from "../../engine/land.js";
import { glow, makeCloud, mist, rgb, sky } from "../../engine/paint.js";

/** "Rivers reach the sea by going around the rocks." New water runs down a dry bed, meets three rocks, bends each time, and gets to the sea. */
export const title = "River finding the sea";
export const seconds = 14;
export const still = 11;
const W = 720;
const H = 900;
const SEA = 11.5;
const ROCKS = [[0.02, 2.75, 0.3], [0.2, 4.5, 0.46], [-0.35, 7, 0.72]];

/** The middle of the river at each distance: it leaves the rocks to one side. */
const river = (z) => path(z, [[1, -0.1], [2.1, -0.02], [2.75, 0.52], [3.6, 0.25], [4.5, -0.52], [5.6, -0.15], [7, 0.75], [8.6, 0.3], [SEA, 0.1], [14, 0]]);
const wide = (z) => 0.17 + z * 0.022 + smooth(clamp((z - 8.5) / 3)) * 0.8;
const land = (x, z) => {
  const off = Math.abs(x - river(z)) - wide(z);
  const bank = smooth(clamp(off / 0.9));
  let h = -0.03 + bank * (0.2 + 0.5 * noise2(x * 0.8 + 3, z * 0.7)) + smooth(clamp((off - 0.6) / 2.6)) * (0.7 + 1.3 * ridges(x * 0.45 + 2, z * 0.4 + 6, 6)) + clamp(off * 8) * noise2(x * 9, z * 9) * 0.03;
  h *= 1 - smooth(clamp((z - 9.5) / 2));
  for (const [rx, rz, r] of ROCKS) { const q = 1 - (((x - rx) / r) ** 2 + ((z - rz) / (r * 0.8)) ** 2); if (q > 0) h = Math.max(h, Math.sqrt(q) * r * (0.82 + 0.4 * ridges(x * 3 / r, z * 3 / r, 4)) - 0.02); }
  return z > SEA ? -0.05 : h;
};
const isRock = (x, z) => ROCKS.some(([rx, rz, r]) => ((x - rx) / r) ** 2 + ((z - rz) / (r * 0.8)) ** 2 < 1);
const surface = (x, z, h, n) => {
  const grain = noise2(x * 34, z * 34) * 0.55 + noise2(x * 95, z * 95 + h * 60) * 0.45;
  if (isRock(x, z)) return [0.44, 0.43, 0.42].map((v) => v * (0.5 + grain * 0.85));
  const off = Math.abs(x - river(z)) - wide(z);
  const stones = 1 - smooth(clamp(off / 0.16)); const steep = smooth(clamp((0.8 - n[1]) * 5));
  return [0.3, 0.42, 0.13].map((v, i) => mix(mix(v, [0.36, 0.3, 0.2][i], steep), [0.56, 0.49, 0.38][i], stones) * (0.55 + grain * 0.85));
};
const eye = { x: 0, y: 1.75 };
const look = { zoom: 1.12, horizon: 330 };
const at = (x, z, h = 0) => { const f = W * look.zoom; return [W / 2 + (x / z) * f, look.horizon - ((h - eye.y) / z) * f]; };
export const bake = () => ({
  ...drawLand({ width: W, height: H, land, surface, near: 1.7, far: SEA, eye, look, lights: [{ sun: [-0.6, 0.55, 0.42], warm: [1.4, 1.12, 0.74], cool: [0.3, 0.38, 0.46], air: { colour: [0.93, 0.84, 0.72], far: 13, low: 0.3, fall: 1 } }] }),
  clouds: [7, 8].map((s) => makeCloud(s, [255, 244, 226], [196, 186, 196])),
});

export function draw(c, t, { pictures, clouds }) {
  sky(c, W, 420, [[0, [28, 92, 150]], [0.55, [142, 190, 212]], [1, [255, 226, 178]]]);
  glow(c, 360, 320, 480, [255, 226, 160], 0.9);
  clouds.forEach((one, i) => c.drawImage(one, 30 + i * 350 + t * 5, 130 + i * 50, 330, 160));
  const seaY = at(0, SEA)[1];
  const g = c.createLinearGradient(0, look.horizon, 0, seaY + 30); g.addColorStop(0, "#e9d9b4"); g.addColorStop(0.3, "#5f9fb4"); g.addColorStop(1, "#2c7898");
  c.fillStyle = g; c.fillRect(0, look.horizon, W, seaY - look.horizon + 30);
  for (let i = 0; i < 90; i += 1) { const y = look.horizon + 3 + random(i) ** 1.5 * (seaY - look.horizon + 20); const x = 360 + (random(i + 7) - 0.5) * (120 + (y - look.horizon) * 5); c.fillStyle = `rgba(255,246,214,${0.75 * Math.max(0, Math.sin(t * 2.6 + i * 1.7))})`; c.fillRect(x, y, 6 + (y - look.horizon) * 0.35, 1.6); }
  c.drawImage(pictures[0], 0, 0);

  // The front of the water: quick on the straight, slower where a rock is in the way.
  const front = path(t, [[0, 1.6], [1.6, 2.2], [3, 2.6], [4.2, 3.7], [5.2, 4.25], [6.5, 5.7], [7.4, 6.6], [8.8, 8.8], [10, SEA + 0.3], [seconds, SEA + 0.3]]);
  const gone = smooth(ramp(t, seconds - 0.8, seconds));
  const edge = (side) => { const list = []; for (let z = 1.55; z <= front; z += 0.06) { const tip = clamp((front - z) / 0.7) ** 0.5; const wave = noise2(z * 5 + side * 9, t * 0.7) * 0.05; list.push(at(river(z) + side * (wide(z) * 0.94 * tip + wave * tip), z)); } return list; };
  const left = edge(-1); const right = edge(1).reverse();
  if (left.length > 1) {
    c.save(); c.globalAlpha = 1 - gone; c.beginPath(); [...left, ...right].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
    const w = c.createLinearGradient(0, seaY, 0, H); w.addColorStop(0, "#7fb6c2"); w.addColorStop(0.35, "#2f86a4"); w.addColorStop(1, "#155a78"); c.fillStyle = w; c.fill();
    c.strokeStyle = "rgba(240,250,250,.55)"; c.lineWidth = 2.4; c.stroke();
    // Light and foam that travel with the stream, inside its banks. Drawn a few kinds at a time.
    const kinds = Array.from({ length: 6 }, () => []);
    for (let i = 0; i < 330; i += 1) {
      const z = 1.6 + ((random(i) * 10 + t * (0.75 + random(i + 3) * 0.35)) % 10); if (z > front - 0.35) continue;
      const u = (random(i + 50) - 0.5) * 1.6; const k = Math.max(0.7, (8.2 / z) * random(i + 9));
      kinds[(i % 3 ? 0 : 3) + (k > 2.4 ? 2 : k > 1.2 ? 1 : 0)].push([at(river(z) + u * wide(z), z), at(river(z + 0.17) + u * wide(z + 0.17), z + 0.17)]);
    }
    kinds.forEach((list, n) => {
      c.strokeStyle = n < 3 ? rgb([186, 228, 236], 0.42) : rgb([255, 248, 224], 0.6); c.lineWidth = [0.9, 1.7, 3.2][n % 3]; c.beginPath();
      for (const [a, b] of list) { c.moveTo(...a); c.lineTo(...b); }
      c.stroke();
    });
    c.restore();
    // White water where it meets a rock.
    for (const [rx, rz, r] of ROCKS) {
      const p = smooth(ramp(front, rz - 0.4, rz)) * (1 - gone); if (!p) continue; const side = Math.sign(river(rz) - rx);
      for (let i = 0; i < 46; i += 1) { const a = random(i) * 2.6 - 1.3; const u = (random(i + 6) + t * 1.4) % 1; const [x, y] = at(rx + side * Math.cos(a) * r * (1 + u * 0.16), rz + Math.sin(a) * r * 0.85, u * (1 - u) * 0.16); c.fillStyle = `rgba(255,255,255,${0.6 * p * (1 - u)})`; c.beginPath(); c.arc(x, y, (2 + random(i + 8) * 7) * (2.2 / rz), 0, 7); c.fill(); }
    }
  }
  const there = smooth(ramp(t, 9.8, 11)) * (1 - gone);
  glow(c, 370, seaY - 8, 330, [255, 236, 180], 0.75 * there);
  mist(c, W, 400, 30, t, [255, 236, 210], 0.16, 6);
}
