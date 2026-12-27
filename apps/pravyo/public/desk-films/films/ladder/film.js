import { easeInOut, mix, ramp, random, smooth, spring } from "../../engine/motion.js";
import { FLOOR, during, label, shape, words } from "../../engine/lesson.js";

/** A ladder against a house, and four triangles that prove how long it is. */
export const seconds = 42;
export const cues = { pull: 20 };
export const still = 5.6;

const U = 104; // one metre
const A = 3 * U; const B = 4 * U; const S = A + B;
const GOLD = "#fbb01c"; const TEAL = ["#1f7f86", "#2b98a0"];
const RED = "#d8402f"; const GREEN = "#2f8a4a";

/* The wall stands at x 760; the ground lies at y 1240. */
const WALL = 760; const GROUND = 1240;

function house(c, t) {
  const g = c.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, "#3f94bf"); g.addColorStop(0.7, "#bfe3e4"); g.addColorStop(1, "#fbe9bf");
  c.fillStyle = g; c.fillRect(0, 0, 1080, FLOOR);
  shape(c, "#8fb9ab", [[0, 1010], [190, 860], [360, 980], [560, 830], [780, 1000], [780, GROUND], [0, GROUND]]);
  shape(c, "#6ba27f", [[0, 1130], [240, 1040], [520, 1120], [780, 1060], [780, GROUND], [0, GROUND]]);
  // The house: brick below, a carved window, a tiled roof.
  c.fillStyle = "#b5593c"; c.fillRect(WALL, 560, 400, GROUND - 560);
  c.fillStyle = "rgba(255,214,170,.28)";
  for (let y = 0; y < 28; y += 1) for (let x = 0; x < 6; x += 1) if (random(y * 7 + x) > 0.35) c.fillRect(WALL + x * 66 + (y % 2) * 33 + 4, 566 + y * 24, 58, 2.5);
  shape(c, "#7c3426", [[WALL - 90, 580], [WALL + 40, 420], [1180, 420], [1180, 580]]);
  c.strokeStyle = "#a34c34"; c.lineWidth = 9; c.beginPath();
  for (let i = 0; i < 10; i += 1) { c.moveTo(WALL + 40 + i * 46, 424); c.lineTo(WALL - 84 + i * 52, 578); } c.stroke();
  c.fillStyle = "#4b2a1c"; c.fillRect(WALL + 60, GROUND - B - 150, 200, 190);
  c.fillStyle = "#ffd978"; c.fillRect(WALL + 80, GROUND - B - 130, 160, 150);
  c.strokeStyle = "#4b2a1c"; c.lineWidth = 8; c.beginPath();
  for (let i = 1; i < 4; i += 1) { c.moveTo(WALL + 80 + i * 40, GROUND - B - 130); c.lineTo(WALL + 80 + i * 40, GROUND - B + 20); c.moveTo(WALL + 80, GROUND - B - 130 + i * 38); c.lineTo(WALL + 240, GROUND - B - 130 + i * 38); } c.stroke();
  c.fillStyle = "#4f8b50"; c.fillRect(0, GROUND, 1080, FLOOR - GROUND);
  c.fillStyle = "#6aa65c"; c.fillRect(0, GROUND, 1080, 16);
  // Marigolds by the wall, moving a little.
  for (let i = 0; i < 9; i += 1) { const x = 70 + i * 34; const sway = Math.sin(t * 2 + i) * 4; c.strokeStyle = "#2d6a38"; c.lineWidth = 5; c.beginPath(); c.moveTo(x, GROUND + 70); c.lineTo(x + sway, GROUND + 24); c.stroke(); c.fillStyle = i % 2 ? "#f08a1d" : "#fbab00"; c.beginPath(); c.arc(x + sway, GROUND + 20, 14, 0, 7); c.fill(); }
}

function ladder(c, up) {
  const foot = [WALL - A, GROUND]; const top = [WALL, GROUND - B];
  const angle = mix(0.12, Math.atan2(top[1] - foot[1], top[0] - foot[0]), up) ;
  const long = 5 * U;
  c.save(); c.translate(...foot); c.rotate(up < 1 ? mix(0, angle, up) : angle);
  c.strokeStyle = "#8a5a2b"; c.lineWidth = 13; c.lineCap = "round"; c.beginPath();
  for (const y of [-19, 19]) { c.moveTo(0, y); c.lineTo(long, y); } c.stroke();
  c.strokeStyle = "#b9803f"; c.lineWidth = 10; c.beginPath();
  for (let i = 1; i < 11; i += 1) { c.moveTo((long * i) / 11, -19); c.lineTo((long * i) / 11, 19); } c.stroke();
  c.restore();
}
const arrow = (c, x1, y1, x2, y2, colour) => { c.strokeStyle = colour; c.lineWidth = 9; c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };

/* The big square stands here. */
const X0 = 176; const Y0 = 420;
/** Corners in the big square, and how far each triangle slides. */
const FOUR = [
  { points: [[0, 0], [A, 0], [0, B]], slide: [0, 0] },
  { points: [[S, S], [S, A], [B, S]], slide: [-B, -A] },
  { points: [[S, 0], [A, 0], [S, A]], slide: [0, B] },
  { points: [[0, S], [B, S], [0, B]], slide: [A, 0] },
];

function board(c) {
  c.fillStyle = "#fdf6e6"; c.fillRect(0, 0, 1080, FLOOR);
  c.strokeStyle = "rgba(13,64,147,.09)"; c.lineWidth = 2; c.beginPath();
  for (let i = 0; i < 12; i += 1) { const x = X0 - U + i * U; c.moveTo(x, 0); c.lineTo(x, FLOOR); }
  for (let i = 0; i < 14; i += 1) { const y = Y0 - 4 * U + i * U; c.moveTo(0, y); c.lineTo(1080, y); } c.stroke();
}
const triangle = (c, points, i, dx = 0, dy = 0) => {
  shape(c, TEAL[i % 2], points.map(([x, y]) => [X0 + x + dx, Y0 + y + dy]));
  c.strokeStyle = "#fff"; c.lineWidth = 5; c.lineJoin = "round"; c.stroke();
};

function proof(c, t) {
  board(c);
  const gold = smooth(ramp(t, 14, 15));
  if (gold) { c.globalAlpha = gold; c.fillStyle = GOLD; c.fillRect(X0, Y0, S, S); c.globalAlpha = 1; }
  // One slides, then the next, so that eyes can follow.
  FOUR.forEach(({ points, slide }, i) => {
    const comes = i === 0 ? 1 : easeInOut(ramp(t, 11.6 + i * 0.5, 12.6 + i * 0.5));
    if (!comes) return;
    const goes = easeInOut(ramp(t, 18.8 + i * 1.1, 20.2 + i * 1.1));
    const far = [[0, 0], [700, 500], [700, -300], [-700, 500]][i];
    triangle(c, points, i, slide[0] * goes + far[0] * (1 - comes), slide[1] * goes + far[1] * (1 - comes));
  });
  during(c, t, 7.6, 11.9, () => { label(c, "a = 3", X0 + A / 2, Y0 - 52, 62, RED); label(c, "b = 4", X0 - 88, Y0 + B / 2, 58, GREEN); label(c, "c = ?", X0 + A / 2 + 130, Y0 + B / 2 + 20, 66, "#a86a00"); });
  during(c, t, 14.6, 19, () => label(c, "c × c", X0 + S / 2, Y0 + S / 2, 96, "#052a5e"));
  during(c, t, 24.7, 50, () => { label(c, "a × a", X0 + A / 2, Y0 + B + A / 2, 72, "#052a5e"); label(c, "b × b", X0 + A + B / 2, Y0 + B / 2, 88, "#052a5e"); });
  // Counting the metres.
  const count = smooth(ramp(t, 30.4, 31.6));
  if (count) {
    c.strokeStyle = `rgba(5,42,94,${0.4 * count})`; c.lineWidth = 4; c.beginPath();
    for (let i = 1; i < 3; i += 1) { c.moveTo(X0 + i * U, Y0 + B); c.lineTo(X0 + i * U, Y0 + S); c.moveTo(X0, Y0 + B + i * U); c.lineTo(X0 + A, Y0 + B + i * U); }
    for (let i = 1; i < 4; i += 1) { c.moveTo(X0 + A + i * U, Y0); c.lineTo(X0 + A + i * U, Y0 + B); c.moveTo(X0 + A, Y0 + i * U); c.lineTo(X0 + S, Y0 + i * U); } c.stroke();
  }
  during(c, t, 30.6, 50, () => { label(c, "3 × 3 = 9", X0 + A / 2, Y0 + S + 66, 54, RED); label(c, "4 × 4 = 16", X0 + A + B / 2, Y0 - 62, 54, GREEN); });
  during(c, t, 32.4, 50, () => label(c, "9 + 16 = 25 = 5 × 5", 540, 250, 76, "#fff", "#052a5e"));
}

export function draw(c, t, { text }) {
  const out = smooth(ramp(t, 6.8, 7.5)) * (1 - smooth(ramp(t, 36.2, 36.9)));
  if (out < 1) {
    house(c, t);
    ladder(c, t < 7 ? spring(ramp(t, 0.6, 2.4), 1.2, 6) : 1);
    during(c, t, 2.2, 7.6, () => { arrow(c, WALL - A, GROUND + 60, WALL, GROUND + 60, RED); label(c, "3 m", WALL - A / 2, GROUND + 118, 66, "#fff", RED); }, 0.4);
    during(c, t, 3, 7.6, () => { arrow(c, WALL + 34, GROUND, WALL + 34, GROUND - B, GREEN); label(c, "4 m", WALL + 140, GROUND - B / 2 + 40, 66, "#fff", GREEN); }, 0.4);
    during(c, t, 3.8, 7.6, () => label(c, "? m", WALL - A / 2 - 120, GROUND - B / 2 - 60, 78, "#052a5e", GOLD), 0.4);
    during(c, t, 37.2, 50, () => label(c, "5 m", WALL - A / 2 - 120, GROUND - B / 2 - 60, 92, "#052a5e", GOLD), 0.4);
  }
  if (out > 0) { c.save(); c.globalAlpha = out; proof(c, t); c.restore(); }
  words(c, t, text.lesson.says);
}
