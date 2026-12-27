import { clamp, easeOut, mix, noise, path, ramp, random, smooth } from "../../engine/motion.js";
import { noise2 } from "../../engine/land.js";
import { between, glow, limb, makeCloud, person, rgb, sky } from "../../engine/paint.js";

/** "Plant it today. Shade takes time." A girl waters a seedling. Days fly past, she grows and so does the tree, until a child sits in its shade. */
export const title = "Seedling to shade";
export const seconds = 15;
export const still = 13.4;
const W = 720;
const H = 900;
const GROUND = 772;
const ROOT = 390;

/** The whole tree once: every branch knows when it begins to grow. */
function tree() {
  const branches = []; const leaves = [];
  const grow = (x, y, angle, long, wide, born, depth, seed) => {
    const bend = (random(seed) - 0.5) * 0.28;
    const ex = x + Math.cos(angle + bend) * long; const ey = y + Math.sin(angle + bend) * long;
    branches.push({ x, y, ex, ey, wide, born, depth, cx: x + Math.cos(angle) * long * 0.5, cy: y + Math.sin(angle) * long * 0.5 });
    if (depth >= 5) for (let i = 0; i < (depth === 7 ? 1 : 2); i += 1) {
      const dx = random(seed + i * 3.1) - 0.5; const dy = random(seed + i * 7.3) - 0.5;
      // Leaves deep in a bunch lie in its shade; those on top and towards the sun are lit, and drawn last.
      leaves.push({ x: ex + dx * 92, y: ey + dy * 74, born: born + 0.09, size: 30 + random(seed + i * 1.7) * 18, tone: clamp(0.36 - dy * 0.75 + dx * 0.25 + (random(seed + i * 11) - 0.5) * 0.5), seed: seed + i });
    }
    if (depth === 7) return;
    const n = depth < 2 ? 3 : 2;
    for (let i = 0; i < n; i += 1) {
      const spread = (i - (n - 1) / 2) * (depth < 2 ? 0.72 : 0.78) + (random(seed * 3 + i) - 0.5) * 0.36;
      grow(ex, ey, mix(angle, -Math.PI / 2, 0.08) + spread, long * (0.7 + random(seed + i * 5) * 0.14), wide * 0.63, born + 0.09, depth + 1, seed * 2.13 + i * 17.7 + 1);
    }
  };
  grow(ROOT, GROUND + 4, -Math.PI / 2, 128, 46, 0, 0, 3.7);
  leaves.sort((a, b) => a.tone - b.tone);
  return { branches, leaves };
}
function field() {
  const canvas = new OffscreenCanvas(W, H - 640); const c = canvas.getContext("2d"); const data = new ImageData(W, H - 640);
  for (let y = 0; y < H - 640; y += 1) for (let x = 0; x < W; x += 1) {
    const edge = 100 + Math.sin(x / 150) * 8 + Math.sin(x / 47) * 3; const d = (y - edge) / 160;
    if (d < 0) continue;
    const g = noise2(x * 0.5, y * 0.09 + noise2(x * 0.05, y * 0.05) * 6) * 0.6 + noise2(x * 0.03, y * 0.07) * 0.5;
    const at = (y * W + x) * 4; const k = 0.52 + g * 0.62 - d * 0.22;
    [112, 142, 52].forEach((v, i) => { data.data[at + i] = v * k; }); data.data[at + 3] = 255 * clamp(d * 14);
  }
  c.putImageData(data, 0, 0);
  return canvas;
}
const TONES = 14;
/** Small bunches of leaves from dark to lit, to be stamped: quicker than drawing every leaf each time. */
function bunches() {
  const canvas = new OffscreenCanvas(64 * TONES * 2, 64); const c = canvas.getContext("2d");
  for (let n = 0; n < TONES * 2; n += 1) {
    const tone = Math.floor(n / 2) / (TONES - 1);
    for (let i = 0; i < 13; i += 1) {
      const a = random(n * 7 + i) * 6.3; const far = random(n * 5 + i + 40) * 21; const own = clamp(tone + (random(n * 3 + i + 80) - 0.5) * 0.3 - Math.sin(a) * 0.12);
      c.fillStyle = rgb(between([22, 54, 28], [156, 192, 76], own)); c.save(); c.translate(n * 64 + 32 + Math.cos(a) * far, 32 + Math.sin(a) * far); c.rotate(a + random(i + n) * 2);
      c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(0, -7, 10, 0); c.quadraticCurveTo(0, 7, -10, 0); c.fill(); c.restore();
    }
  }
  return canvas;
}
export const prepare = tree;
export const bake = () => ({ stamps: bunches(), ground: field(), clouds: [5, 6].map((s) => makeCloud(s, [255, 252, 246], [176, 192, 214])) });

export function draw(c, t, { branches, leaves, stamps, ground, clouds }) {
  // Time: slow while she plants, then years in seconds, then slow again.
  const age = path(t, [[0, 0.02], [2.6, 0.035], [4, 0.12], [7, 0.45], [10.2, 0.92], [11.6, 1], [seconds, 1]]);
  const flying = smooth(ramp(t, 2.6, 3.6)) * (1 - smooth(ramp(t, 9.6, 10.8)));
  const days = path(t, [[0, 0.3], [2.8, 0.36], [4, 1.3], [9.6, 7.4], [11, 8.32], [seconds, 8.4]]);
  const sunAt = (days % 1) * Math.PI * 2 - Math.PI / 2; const up = clamp(Math.sin(sunAt - 0.05) * 1.5 + 0.55); const light = mix(1, 0.42 + 0.58 * up, flying);
  sky(c, W, H, [[0, between([18, 34, 78], [44, 118, 184], light)], [0.55, between([98, 78, 116], [150, 204, 226], light)], [0.86, between([232, 146, 100], [250, 236, 198], light)]]);
  const sx = 360 - Math.cos(sunAt) * 380; const sy = 640 - Math.sin(sunAt) * 430;
  glow(c, mix(610, sx, flying), mix(330, sy, flying), 430, [255, 232, 176], 0.8 * mix(1, up, flying));
  clouds.forEach((one, i) => c.drawImage(one, ((i * 480 + days * 300 + t * 8) % 1200) - 380, 330 + i * 90, 380, 190));
  c.fillStyle = rgb(between([52, 66, 84], [122, 160, 150], light)); c.beginPath(); c.moveTo(0, 760); for (let x = 0; x <= W; x += 12) c.lineTo(x, 690 - noise(x / 130, 4) * 38 - noise(x / 42, 8) * 9); c.lineTo(W, 790); c.lineTo(0, 790); c.fill();
  c.drawImage(ground, 0, 640);

  const size = (born) => easeOut(clamp((age - born * 1.05) * 3.2));
  const whole = mix(0.16, 0.76, smooth(clamp(age * 1.05)));
  const shade = smooth(ramp(age, 0.4, 0.95));
  c.save(); c.translate(ROOT + 14, GROUND + 18); c.scale(1, 0.15);
  const s = c.createRadialGradient(0, 0, 0, 0, 0, 330 * whole); s.addColorStop(0, `rgba(18,38,22,${0.2 + 0.45 * shade})`); s.addColorStop(0.7, `rgba(18,38,22,${0.34 * shade})`); s.addColorStop(1, "rgba(18,38,22,0)");
  c.fillStyle = s; c.fillRect(-340, -340, 680, 680); c.restore();

  c.save(); c.translate(ROOT, GROUND); c.scale(whole, whole); c.translate(-ROOT, -GROUND);
  c.lineCap = "round";
  const sway = (x, y) => (GROUND - y) * 0.0001 * (GROUND - y) * 0.32 * Math.sin(t * 1.3 + x * 0.004);
  // Branches of one age are equally thick, so they are drawn together.
  for (let depth = 0; depth < 8; depth += 1) {
    const own = branches.filter((b) => b.depth === depth); const k = size(own[0].born); if (k <= 0) break;
    const thick = Math.max(1.2, own[0].wide * mix(0.26, 1, age) * k);
    for (const [colour, dx, w] of [["#3a281c", 0, thick], ["#6b4a31", thick * 0.16, thick * 0.55], ["#9a7048", thick * 0.3, thick * 0.16]]) {
      if (w < 0.7) continue; c.strokeStyle = colour; c.lineWidth = w; c.beginPath();
      for (const b of own) { const ex = mix(b.x, b.ex, k); const ey = mix(b.y, b.ey, k); c.moveTo(b.x + dx + sway(b.x, b.y), b.y); c.quadraticCurveTo(mix(b.x, b.cx, k) + dx + sway(b.cx, b.cy), mix(b.y, b.cy, k), ex + dx * 0.6 + sway(ex, ey), ey); }
      c.stroke();
    }
  }
  for (const l of leaves) {
    const k = size(l.born); if (k <= 0) continue;
    const high = clamp((700 - l.y) / 420); const lit = clamp(l.tone * 0.8 + high * 0.22 - 0.06 + (l.x - ROOT) / 2600) * light;
    const r = l.size * k;
    c.drawImage(stamps, (Math.round(lit * (TONES - 1)) * 2 + (Math.floor(l.seed) & 1)) * 64, 0, 64, 64, l.x + sway(l.x, l.y) + Math.sin(t * 2.4 + l.seed) * 1.6 - r, l.y - r + Math.sin(t * 2 + l.seed) * 1.1, r * 2, r * 2);
  }
  c.restore();
  if (age < 0.34) { // The first two leaves.
    const k = 1 - smooth(ramp(age, 0.2, 0.34)); c.globalAlpha = k; const top = GROUND - 30 - age * 120;
    limb(c, "#4f9a3e", 5, [[ROOT, GROUND + 2], [ROOT, top]]); c.fillStyle = "#6fbf4d"; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(ROOT + d * 17, top - 6, 19, 8, -d * 0.5, 0, 7); c.fill(); } c.globalAlpha = 1;
  }
  const girl = 1 - smooth(ramp(t, 3, 4)); const later = smooth(ramp(t, 10, 11.2)) * (1 - smooth(ramp(t, seconds - 0.4, seconds)));
  if (girl > 0) {
    c.globalAlpha = girl; const lift = smooth(ramp(t, 0.3, 0.8)) * (1 - smooth(ramp(t, 2.2, 2.7)));
    person(c, 268, GROUND + 26, 178, { shirt: "#c43b4e", hand: [0.3, 0.12 - lift * 0.05], dress: true });
    c.save(); c.translate(324, GROUND - 92 - lift * 8); c.rotate(lift * 0.5); c.fillStyle = "#3b6ea5"; c.fillRect(-13, -4, 32, 26); limb(c, "#3b6ea5", 5, [[17, 14], [42, -2]]); limb(c, "#2c5480", 3.5, [[-10, -3], [2, -15], [15, -3]]); c.restore();
    if (lift > 0.5) for (let i = 0; i < 26; i += 1) { const u = (random(i) + t * 1.9) % 1; c.fillStyle = "rgba(190,226,250,.85)"; c.beginPath(); c.ellipse(362 + u * 26 + random(i + 5) * 9, GROUND - 78 + u * u * 80, 1.7, 4, -0.3, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  if (later > 0) {
    c.globalAlpha = later;
    person(c, 262, GROUND + 28, 214, { shirt: "#c43b4e", hand: [0.2, 0.2], dress: true });
    person(c, 462, GROUND + 34, 150, { shirt: "#e9eef6", hand: [0.24, 0.2], sit: true, turn: -1 });
    c.fillStyle = "#fbf4e2"; c.save(); c.translate(427, GROUND - 8); c.rotate(-0.2); c.fillRect(-17, -11, 16, 20); c.fillStyle = "#ece0c4"; c.fillRect(0, -11, 16, 20); c.restore();
    c.globalAlpha = 1;
  }
}
