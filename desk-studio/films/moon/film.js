import { mix, path, ramp, random, smooth } from "../../engine/motion.js";
import { FLOOR, during, label, shape, words } from "../../engine/lesson.js";
import { glow, stars } from "../../engine/paint.js";

/** The Moon seen from a Nepali village, and from above, where its half is always lit. */
export const seconds = 43;
export const cues = { pull: 21 };
export const still = 5.2;

const FULL = Math.PI;
/** Spots on the Moon: x, y, size, from its middle. */
const SPOTS = [[-0.3, -0.28, 0.24], [0.18, -0.36, 0.19], [0.36, -0.06, 0.16], [-0.42, 0.14, 0.2], [0.02, 0.1, 0.12], [-0.1, 0.52, 0.1], [0.3, 0.42, 0.13]];

/** The Moon as Nepal sees it. `phase`: 0 at Aunsi, π at Purnima, on to 2π. It grows from the right. */
function moon(c, x, y, r, phase, dark = "#1d2646") {
  const p = ((phase % (2 * FULL)) + 2 * FULL) % (2 * FULL);
  const lit = (1 - Math.cos(p)) / 2;
  glow(c, x, y, r * 3.4, [255, 236, 190], 0.6 * lit);
  c.save(); c.translate(x, y);
  c.fillStyle = dark; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  if (p > FULL) c.scale(-1, 1);
  const edge = Math.cos(p);
  c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  c.ellipse(0, 0, Math.abs(edge) * r, r, 0, Math.PI / 2, -Math.PI / 2, edge > 0);
  c.closePath(); c.fillStyle = "#fff3d2"; c.fill(); c.clip();
  if (p > FULL) c.scale(-1, 1);
  c.fillStyle = "rgba(176,156,122,.36)";
  for (const [sx, sy, s] of SPOTS) { c.beginPath(); c.arc(sx * r, sy * r, s * r, 0, 7); c.fill(); }
  c.restore();
}

function village(c, t, phase) {
  const g = c.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, "#060d2e"); g.addColorStop(0.6, "#1f2f6b"); g.addColorStop(1, "#5a5a92");
  c.fillStyle = g; c.fillRect(0, 0, 1080, FLOOR);
  stars(c, 1080, 900, t, 0.9);
  moon(c, 540, 480, 168, phase);
  // Machhapuchhre, with its two tips, and its neighbours.
  shape(c, "#6f7fb4", [[-40, 1180], [150, 930], [260, 1020], [420, 850], [560, 1180]]);
  shape(c, "#8b9ac9", [[420, 1200], [650, 830], [742, 700], [768, 742], [796, 716], [900, 900], [1120, 1120], [1120, 1200]]);
  shape(c, "#dbe3f5", [[600, 910], [742, 700], [768, 742], [796, 716], [850, 812], [800, 800], [768, 880], [724, 830], [676, 930], [650, 880]]);
  shape(c, "#28315f", [[0, 1180], [240, 1080], [520, 1170], [800, 1060], [1080, 1150], [1080, FLOOR], [0, FLOOR]]);
  shape(c, "#141b3f", [[0, 1300], [300, 1230], [700, 1310], [1080, 1240], [1080, FLOOR], [0, FLOOR]]);
  for (let i = 0; i < 8; i += 1) {
    const x = 90 + i * 124 + random(i) * 40; const y = 1250 + random(i + 4) * 90;
    c.fillStyle = "#2f376a"; c.fillRect(x, y, 66, 46); shape(c, "#0c1230", [[x - 12, y], [x + 33, y - 32], [x + 78, y]]);
    c.fillStyle = `rgba(255,201,94,${0.8 + 0.2 * Math.sin(t * 3 + i * 2)})`; c.fillRect(x + 24, y + 14, 18, 18);
  }
}

const EARTH = [600, 960]; const FAR = 330;
/** Where the Moon stands, from above the North Pole. The Sun is far away on the left. */
const phaseAt = (t) => Math.max(0, path(t, [[8, 0], [18.6, 0], [22.5, FULL / 2], [26.4, FULL], [31, FULL], [34.6, FULL * 1.5], [38, FULL * 1.93], [43, FULL * 1.95]]));

function space(c, t) {
  c.fillStyle = "#050a22"; c.fillRect(0, 0, 1080, FLOOR);
  stars(c, 1080, FLOOR, t, 0.6, 150);
  // Sunlight comes from the left.
  glow(c, -70, EARTH[1], 620, [255, 190, 80], 0.95);
  c.fillStyle = "#ffe08a"; c.beginPath(); c.arc(-120, EARTH[1], 230, 0, 7); c.fill();
  c.strokeStyle = "rgba(255,214,120,.5)"; c.lineWidth = 6; c.lineCap = "round"; c.setLineDash([26, 40]); c.lineDashOffset = -t * 60; c.beginPath();
  for (let i = -3; i <= 3; i += 1) { c.moveTo(140, EARTH[1] + i * 110); c.lineTo(1040, EARTH[1] + i * 110); }
  c.globalAlpha *= 0.35; c.stroke(); c.globalAlpha /= 0.35; c.setLineDash([]);
  c.strokeStyle = "rgba(255,255,255,.34)"; c.lineWidth = 3; c.beginPath(); c.arc(...EARTH, FAR, 0, 7); c.stroke();

  const ball = (x, y, r, light, dark) => { c.fillStyle = dark; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = light; c.beginPath(); c.arc(x, y, r, Math.PI / 2, -Math.PI / 2); c.fill(); };
  const p = phaseAt(t);
  const at = [EARTH[0] - FAR * Math.cos(p), EARTH[1] + FAR * Math.sin(p)];
  // What we can see of it from here.
  c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 4; c.beginPath(); c.moveTo(...EARTH); c.lineTo(...at); c.stroke();
  ball(...EARTH, 104, "#3f9ad6", "#12355f");
  c.save(); c.beginPath(); c.arc(...EARTH, 104, 0, 7); c.clip();
  c.fillStyle = "rgba(108,184,98,.8)";
  for (const [x, y, w, h] of [[-46, -36, 38, 26], [-20, 32, 26, 34], [34, -52, 30, 20]]) { c.beginPath(); c.ellipse(EARTH[0] + x, EARTH[1] + y, w, h, 0.5, 0, 7); c.fill(); }
  c.fillStyle = "rgba(5,10,34,.5)"; c.fillRect(EARTH[0], EARTH[1] - 110, 120, 220); c.restore();
  ball(...at, 54, "#fff3d2", "#39426b");
  label(c, "Earth", EARTH[0], EARTH[1] + 148, 46);
  label(c, "Sun", 66, EARTH[1], 50, "#5c3500");
  // The window that shows the view from Nepal.
  during(c, t, 13.3, 60, () => {
    c.fillStyle = "#101a45"; c.strokeStyle = "#fbab00"; c.lineWidth = 5; c.beginPath(); c.roundRect(300, 150, 480, 390, 30); c.fill(); c.stroke();
    label(c, "Seen from Nepal", 540, 200, 44, "#ffdd94");
    moon(c, 540, 378, 112, p, "#2a3460");
  });
  during(c, t, 14, 19, () => label(c, "Aunsi", at[0], at[1] - 96, 54, "#052a5e", "#fbab00"));
  during(c, t, 26.6, 31.4, () => label(c, "Purnima", Math.min(at[0], 900), at[1] - 96, 54, "#052a5e", "#fbab00"));
}

export function draw(c, t, { text }) {
  const up = smooth(ramp(t, 7.8, 8.6)) * (1 - smooth(ramp(t, 37.8, 38.6)));
  if (up < 1) village(c, t, t < 20 ? mix(0.55, FULL, smooth(ramp(t, 0.8, 6.8))) : FULL * 0.42);
  if (up > 0) { c.save(); c.globalAlpha = up; space(c, t); c.restore(); }
  words(c, t, text.lesson.says);
}
