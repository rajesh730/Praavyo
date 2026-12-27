// Real-looking land, made from numbers: a height for every place, lit by a sun and faded by the air.
import { clamp, mix, smooth } from "./motion.js";

const SIZE = 256;
const table = new Float32Array(SIZE * SIZE);
let seed = 11;
for (let i = 0; i < table.length; i += 1) { seed = (seed * 16807) % 2147483647; table[i] = seed / 2147483647; }
/** Smooth hills between 0 and 1 over a plane. */
export function noise2(x, y) {
  const xi = Math.floor(x); const yi = Math.floor(y);
  const u = smooth(x - xi); const v = smooth(y - yi);
  const a = xi & 255; const b = (xi + 1) & 255; const p = (yi & 255) * SIZE; const q = ((yi + 1) & 255) * SIZE;
  return mix(mix(table[p + a], table[p + b], u), mix(table[q + a], table[q + b], u), v);
}
/** Sharp ridges with smaller ridges on them. */
export function ridges(x, y, octaves = 7) {
  let sum = 0; let size = 0.5; let before = 1;
  for (let i = 0; i < octaves; i += 1) {
    const r = (1 - Math.abs(noise2(x, y) * 2 - 1)) ** 2;
    sum += r * size * before;
    before = clamp(r * 1.6);
    size *= 0.5;
    [x, y] = [x * 1.62 + y * 1.18 + 7.3, y * 1.62 - x * 1.18 + 3.1];
  }
  return sum;
}

/**
 * Draws the land seen from `eye`, near to far, column by column, on a clear canvas.
 * `lights`: one picture for each { sun, warm, cool, air }. Also gives `skyline`: the top of the land in each column.
 */
export function drawLand({ width, height, land, eye, look, near, far, lights, surface }) {
  const pictures = lights.map(() => new ImageData(width, height));
  const skyline = new Float32Array(width).fill(height);
  const focal = width * look.zoom;
  for (let px = 0; px < width; px += 1) {
    const side = (px - width / 2) / focal;
    let top = height;
    for (let d = near; d < far && top > 0; d *= 1.0032) {
      const x = eye.x + side * d; const z = d;
      const h = land(x, z);
      const y = Math.floor(look.horizon - ((h - eye.y) / d) * focal);
      if (y >= top) continue;
      const e = 0.0025 * d + 0.002;
      const nx = land(x - e, z) - land(x + e, z);
      const nz = land(x, z - e) - land(x, z + e);
      const long = Math.hypot(nx, 2 * e, nz);
      const n = [nx / long, (2 * e) / long, nz / long];
      lights.forEach((light, i) => {
        const lit = clamp(n[0] * light.sun[0] + n[1] * light.sun[1] + n[2] * light.sun[2]);
        const base = surface(x, z, h, n);
        const fog = 1 - Math.exp(-((d / light.air.far) ** 2)) * (1 - light.air.low * Math.exp(-Math.max(h, 0) * light.air.fall));
        const out = pictures[i].data;
        for (let row = Math.max(y, 0); row < top; row += 1) {
          const at = (row * width + px) * 4;
          for (let k = 0; k < 3; k += 1) out[at + k] = 255 * clamp(mix(base[k] * (light.warm[k] * lit + light.cool[k] * (0.45 + 0.55 * n[1])), light.air.colour[k], clamp(fog))) ** 0.8;
          out[at + 3] = 255;
        }
      });
      top = Math.max(y, 0);
    }
    skyline[px] = top;
  }
  return {
    skyline,
    pictures: pictures.map((data) => { const canvas = new OffscreenCanvas(width, height); canvas.getContext("2d").putImageData(data, 0, 0); return canvas; }),
  };
}
