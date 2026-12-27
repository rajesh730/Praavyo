import { clamp, easeOut, mix, noise, ramp, random, smooth } from "../../engine/motion.js";
import { FLOOR, during, label, shape, words } from "../../engine/lesson.js";
import { glow, person, stars } from "../../engine/paint.js";

/** From a square in Patan, over the Himalaya, to the White Stupa in Beijing. */
export const seconds = 41;
export const cues = { pull: 16 };
export const still = 4;

const air = (c, colours) => { const g = c.createLinearGradient(0, 0, 0, FLOOR); colours.forEach((colour, i) => g.addColorStop(i / (colours.length - 1), colour)); c.fillStyle = g; c.fillRect(0, 0, 1080, FLOOR); };

/** A temple of brick with one roof over the other. */
function temple(c, x, ground, size, roofs) {
  c.save(); c.translate(x, ground); c.scale(size, size);
  for (let i = 0; i < 3; i += 1) { c.fillStyle = i % 2 ? "#9b5a3f" : "#b46d4c"; c.fillRect(-190 + i * 30, -26 - i * 26, 380 - i * 60, 27); }
  let y = -78;
  for (let i = 0; i < roofs; i += 1) {
    const w = 118 - i * 27; const high = 122 - i * 14;
    c.fillStyle = "#a84a33"; c.fillRect(-w, y - high, w * 2, high);
    c.fillStyle = "#5a2b1c"; c.fillRect(-w * 0.32, y - high * 0.72, w * 0.64, high * 0.72);
    c.fillStyle = "#ffcf6b"; c.fillRect(-w * 0.2, y - high * 0.6, w * 0.4, high * 0.6);
    y -= high;
    const out = w + 92 - i * 12;
    c.strokeStyle = "#6d3a22"; c.lineWidth = 8; c.beginPath(); for (const d of [-1, 1]) { c.moveTo(d * w, y + 46); c.lineTo(d * (out - 26), y + 6); } c.stroke();
    shape(c, "#8b3a28", [[-out, y + 14], [-w * 0.62, y - 62], [w * 0.62, y - 62], [out, y + 14]]);
    shape(c, "#632519", [[0, y - 62], [w * 0.62, y - 62], [out, y + 14], [0, y + 14]]);
    c.fillStyle = "#e6a22c"; c.fillRect(-out, y + 10, out * 2, 8);
    y -= 60;
  }
  shape(c, "#fbc23a", [[-16, y], [-9, y - 30], [0, y - 74], [9, y - 30], [16, y]]);
  c.restore();
}

function patan(c, t) {
  air(c, ["#355f95", "#e39a6a", "#ffd99a"]);
  glow(c, 820, 900, 700, [255, 214, 140], 0.7);
  shape(c, "#8f7f9c", [[0, 960], [180, 800], [330, 900], [520, 740], [700, 900], [880, 780], [1080, 930], [1080, 1250], [0, 1250]]);
  temple(c, 270, 1240, 1.12, 3); temple(c, 850, 1230, 0.86, 2);
  c.fillStyle = "#9c6a4c"; c.fillRect(0, 1228, 1080, FLOOR - 1228);
  c.strokeStyle = "rgba(70,34,20,.35)"; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 6; i += 1) { c.moveTo(0, 1246 + i * i * 9); c.lineTo(1080, 1246 + i * i * 9); } c.stroke();
  // Arniko strikes a golden figure into shape.
  const beat = Math.max(0, Math.sin(t * 5.2)) ** 3;
  c.fillStyle = "#6b4028"; c.fillRect(640, 1330, 150, 80); c.fillRect(622, 1318, 186, 20);
  glow(c, 716, 1240, 190, [255, 200, 90], 0.35 + 0.5 * beat);
  c.fillStyle = "#fbc23a"; c.beginPath(); c.ellipse(716, 1300, 54, 20, 0, 0, 7); c.ellipse(716, 1262, 32, 40, 0, 0, 7); c.ellipse(716, 1206, 19, 22, 0, 0, 7); c.fill();
  c.fillStyle = "#d9931a"; c.beginPath(); c.ellipse(728, 1264, 16, 34, 0, 0, 7); c.fill();
  person(c, 560, 1424, 330, { shirt: "#d8e4ee", legs: "#6a3f2a", hand: [0.3, mix(0.02, 0.2, beat)] });
  during(c, t, 6.4, 13.6, () => label(c, "Arniko", 500, 1030, 58, "#052a5e", "#fbab00"));
}

const SNOW = Array.from({ length: 90 }, (_, i) => [random(i), random(i + 300), random(i + 600)]);
const path = (x) => 1190 - x * 0.16 + 26 * Math.sin(x / 150);
function range(c, base, high, light, shade, seed, shift) {
  for (let i = 0; i < 6; i += 1) {
    const x = i * 260 - 130 - (shift % 260); const n = i + Math.floor(shift / 260);
    const top = base - high * (0.62 + 0.38 * random(n * 3 + seed)); const w = 210 + 60 * random(n + seed);
    shape(c, light, [[x, top], [x - w, base], [x + 30, base], [x - 18, mix(top, base, 0.5)], [x + 24, mix(top, base, 0.26)]]);
    shape(c, shade, [[x, top], [x + w, base], [x + 30, base], [x - 18, mix(top, base, 0.5)], [x + 24, mix(top, base, 0.26)]]);
  }
}
function pass(c, t) {
  const go = t - 12.6;
  air(c, ["#2f62a6", "#8db7e0", "#f6dcc4"]);
  range(c, 1080, 640, "#eef3fb", "#8ea7d4", 4, 200 + go * 6);
  range(c, 1180, 430, "#f8fbff", "#7894c8", 9, 300 + go * 14);
  c.fillStyle = "#f3f7fd"; c.beginPath(); c.moveTo(0, FLOOR); for (let x = 0; x <= 1080; x += 30) c.lineTo(x, path(x)); c.lineTo(1080, FLOOR); c.fill();
  c.fillStyle = "#d3dff1"; c.beginPath(); c.moveTo(0, FLOOR); for (let x = 0; x <= 1080; x += 30) c.lineTo(x, path(x) + 120 + 20 * Math.sin(x / 90)); c.lineTo(1080, FLOOR); c.fill();
  // The line of walkers; Arniko goes first, with a stick.
  const lead = 420 + go * 34;
  const shirts = ["#d8402f", "#2b7f8c", "#e39a2a", "#7a4d8f", "#3f7d4a"];
  for (let i = 13; i >= 0; i -= 1) {
    const x = lead - i * 78 - (i ? 40 : 0);
    if (x < -80 || x > 1160) continue;
    const step = Math.sin(t * 6 + i * 1.7);
    const y = path(x) + 14 - Math.abs(step) * 6;
    c.save(); c.translate(x, y); c.rotate(step * 0.035 - 0.04);
    person(c, 0, 0, i ? 168 : 206, { shirt: i ? shirts[i % 5] : "#f4f0e2", legs: "#4a3327", hand: [0.2, 0.2 + step * 0.05] });
    c.fillStyle = "#6b4a30"; if (i) { c.beginPath(); c.roundRect(-46, -128, 30, 54, 9); c.fill(); }
    c.restore();
    if (!i) { c.strokeStyle = "#5b3a22"; c.lineWidth = 7; c.lineCap = "round"; c.beginPath(); c.moveTo(x + 44, y - 150); c.lineTo(x + 60 + step * 6, y + 4); c.stroke(); }
  }
  c.fillStyle = "rgba(255,255,255,.9)";
  for (const [a, b, s] of SNOW) { const x = (a * 1300 - go * (90 + s * 80) + 9000) % 1200 - 60; const y = (b * FLOOR + go * (120 + s * 120) + noise(t + a * 9) * 20) % FLOOR; c.beginPath(); c.arc(x, y, 2.5 + s * 4.5, 0, 7); c.fill(); }
  during(c, t, 13.6, 20.4, () => label(c, "80 artists", 540, 260, 84, "#052a5e", "#fbab00"));
}

/** The journey on a simple map: only the order and the direction, no borders. */
const STOPS = [[270, 1090, "Kathmandu Valley"], [420, 860, "Tibet"], [810, 460, "Beijing"]];
function map(c, t) {
  c.fillStyle = "#efdfb8"; c.fillRect(0, 0, 1080, FLOOR);
  c.strokeStyle = "rgba(120,84,40,.16)"; c.lineWidth = 4;
  for (let i = 0; i < 8; i += 1) { c.beginPath(); for (let x = 0; x <= 1080; x += 40) c.lineTo(x, 160 + i * 170 + 46 * noise(x / 210, i)); c.stroke(); }
  for (let i = 0; i < 9; i += 1) { const x = 110 + i * 78; const y = 1010 - i * 5 + 16 * noise(i, 3); shape(c, "#fffaf0", [[x, y - 74], [x - 44, y], [x + 44, y]]); shape(c, "#b9a47c", [[x, y - 74], [x + 8, y], [x + 44, y]]); }
  const go = easeOut(ramp(t, 20.6, 25.6));
  const all = [];
  for (let i = 0; i <= 60; i += 1) { const u = i / 60; const [a, b, d] = STOPS; all.push([(1 - u) ** 2 * a[0] + 2 * u * (1 - u) * (b[0] - 40) + u * u * d[0], (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * (b[1] - 60) + u * u * d[1]]); }
  const upTo = Math.max(1, Math.round(go * 60));
  c.strokeStyle = "#d8402f"; c.lineWidth = 11; c.lineCap = "round"; c.setLineDash([4, 26]); c.beginPath(); all.slice(0, upTo + 1).forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); c.setLineDash([]);
  STOPS.forEach(([x, y, name], i) => {
    const [px, py] = i === 1 ? all[24] : [x, y];
    if (go < [0, 0.4, 0.97][i]) return;
    c.fillStyle = "#052a5e"; c.beginPath(); c.arc(px, py, 21, 0, 7); c.fill(); c.fillStyle = "#fbab00"; c.beginPath(); c.arc(px, py, 10, 0, 7); c.fill();
    label(c, name, i === 0 ? px + 120 : i === 1 ? px - 130 : px - 20, i === 0 ? py + 76 : i === 1 ? py - 30 : py - 74, 58, "#052a5e");
  });
}

/** The White Stupa from its base up; `up` 0 to 1. */
function stupa(c, up, night) {
  const g = c.createLinearGradient(250, 0, 830, 0);
  (night ? ["#8f9cc4", "#e9ecf8", "#7682ae"] : ["#d9d3c6", "#ffffff", "#b9b4ae"]).forEach((colour, i) => g.addColorStop(i / 2, colour));
  c.save(); c.beginPath(); c.rect(0, mix(1240, 270, up), 1080, 1240); c.clip();
  c.fillStyle = g;
  for (const [w, y, h] of [[330, 1170, 70], [285, 1110, 62], [245, 1056, 56], [212, 1012, 46]]) c.fillRect(540 - w, y, w * 2, h);
  c.beginPath(); c.moveTo(385, 1014); c.bezierCurveTo(365, 900, 300, 830, 322, 752); c.quadraticCurveTo(345, 700, 460, 690); c.lineTo(620, 690); c.quadraticCurveTo(735, 700, 758, 752); c.bezierCurveTo(780, 830, 715, 900, 695, 1014); c.fill();
  c.fillRect(462, 652, 156, 42);
  for (let i = 0; i < 13; i += 1) { const w = 72 - i * 3.6; c.fillRect(540 - w, 632 - i * 19, w * 2, 16); }
  c.fillStyle = night ? "#d9a63a" : "#e0a32a";
  c.fillRect(420, 384, 240, 16); for (let i = 0; i < 9; i += 1) c.fillRect(426 + i * 27, 398, 7, 30);
  shape(c, night ? "#ffd977" : "#fbc23a", [[510, 384], [522, 340], [532, 330], [540, 286], [548, 330], [558, 340], [570, 384]]);
  c.restore();
}
function beijing(c, t) {
  const night = smooth(ramp(t, 34.8, 36));
  air(c, ["#4f86b8", "#c4d9e4", "#f4e3c4"]);
  if (night) { c.save(); c.globalAlpha *= night; air(c, ["#070d2c", "#26336d", "#76608f"]); stars(c, 1080, 760, t, 0.9 * night, 90); c.restore(); }
  const up = clamp(ramp(t, 27.8, 33.6));
  if (night) {
    c.save(); c.globalAlpha *= night;
    for (let i = 0; i < 12; i += 1) { const x = i * 96 - 20; const h = 220 + random(i + 2) * 330; c.fillStyle = "#1a2350"; c.fillRect(x, 1240 - h, 84, h); c.fillStyle = "rgba(255,208,110,.75)"; for (let k = 0; k < 14; k += 1) if (random(i * 20 + k) > 0.45) c.fillRect(x + 12 + (k % 3) * 24, 1258 - h + Math.floor(k / 3) * 48, 12, 20); }
    c.restore();
    glow(c, 540, 860, 640, [255, 226, 170], 0.5 * night);
  }
  stupa(c, up, night > 0.5);
  if (up > 0 && up < 1) {
    // Bamboo around the part that is being built.
    c.strokeStyle = "#a9803f"; c.lineWidth = 9; c.beginPath(); const y = mix(1240, 270, up);
    for (const x of [250, 330, 750, 830]) { c.moveTo(x, 1240); c.lineTo(x, Math.max(260, y - 60)); } for (let k = 1240; k > y - 20; k -= 120) { c.moveTo(236, k); c.lineTo(344, k); c.moveTo(736, k); c.lineTo(844, k); } c.stroke();
  }
  c.fillStyle = night > 0.5 ? "#10183c" : "#a88f6a"; c.fillRect(0, 1238, 1080, FLOOR - 1238);
  if (night < 1) { c.save(); c.globalAlpha *= 1 - night; person(c, 160, 1420, 260, { shirt: "#f4f0e2", legs: "#4a3327", hand: [0.3, 0.02] }); person(c, 900, 1400, 220, { shirt: "#d8402f", legs: "#4a3327", turn: -1, hand: [0.24, 0.12] }); c.restore(); }
  if (night) { c.save(); c.globalAlpha *= night; person(c, 200, 1420, 230, { shirt: "#2b7f8c", hand: [0.24, 0] }); person(c, 330, 1424, 200, { shirt: "#d8402f", dress: true, hand: [0.06, 0.26] }); c.restore(); }
  during(c, t, 33.8, 35.2, () => label(c, "1279", 540, 200, 92, "#052a5e", "#fbab00"), 0.3);
  during(c, t, 36.4, 60, () => { c.strokeStyle = "#fbab00"; c.lineWidth = 8; c.beginPath(); c.moveTo(925, 1238); c.lineTo(925, 288); c.moveTo(900, 1238); c.lineTo(950, 1238); c.moveTo(900, 288); c.lineTo(950, 288); c.stroke(); label(c, "51 m", 925, 760, 58, "#052a5e", "#fbab00"); });
}

export function draw(c, t, { text }) {
  const scenes = [[patan, 0], [pass, 12.7], [map, 20], [beijing, 27.3]];
  scenes.forEach(([scene, from], i) => {
    const next = scenes[i + 1]?.[1] ?? Infinity;
    if (t < from || t > next + 0.7) return;
    c.save(); c.globalAlpha = i ? smooth(ramp(t, from, from + 0.7)) : 1; scene(c, t); c.restore();
  });
  words(c, t, text.lesson.says);
}
