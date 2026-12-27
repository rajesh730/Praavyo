import { clamp, easeInOut, easeOut, mix, noise, path, ramp, random, smooth, spring } from "../../engine/motion.js";

/**
 * A gust that carries everything away knocks a girl's kite into the grass.
 * She leans back against it, and the same wind lifts the kite over the clouds.
 *
 * The world: x to the right, height upwards from the hilltop. The wind blows to the right.
 */
export const seconds = 16;
/** When the picture gives the sound its cues. */
export const cues = { gust: 1.5, hit: 3.35, pull: 5.5, above: 10.6 };
const HIT = cues.hit; // the kite strikes the ground
const PULL = cues.pull; // the string goes tight
const ABOVE = cues.above; // out of the clouds

const RED = "#e2352b";
const DARK_RED = "#a81d23";
const GOLD = "#fbb01c";

/* ---------- what moves ---------- */

const gust = (t) => 0.22 + 0.78 * smooth(ramp(t, 1.5, 2.5)) - 0.25 * smooth(ramp(t, 11, 13)) + 0.1 * noise(t * 1.7, 4);

/** The kite: where it is, how it is turned, and how flat it lies. */
function kiteAt(t) {
  const air = smooth(ramp(t, PULL + 0.25, PULL + 1.6));
  const x = path(t, [[0, 640], [1.5, 660], [2.2, 700], [2.75, 850], [HIT, 800], [4, 806], [PULL, 800], [6, 770], [6.8, 700], [8, 640], [9.4, 700], [ABOVE, 590], [12, 560], [seconds, 545]]);
  const y = path(t, [[0, 760], [0.8, 790], [1.5, 770], [2.1, 930], [2.6, 640], [HIT, 62], [3.6, 74], [4, 60], [PULL, 60], [6, 330], [6.8, 900], [8, 2300], [9.4, 4500], [ABOVE, 6060], [12, 6640], [seconds, 6730]]);
  const turn = path(t, [[0, -0.25], [1.5, -0.2], [2.1, 0.5], [2.6, 2.4], [HIT, 3.9], [3.6, 4.35], [4, 4.3], [PULL, 4.32], [5.95, 5.7], [6.8, 6.05], [8, 5.85], [9.4, 6.15], [ABOVE, 5.95], [seconds, 5.98]]);
  const calm = t < 1.6 ? 1 : air;
  return {
    x: x + calm * noise(t * 0.9, 1) * 34,
    y: y + calm * noise(t * 1.1, 2) * 30,
    turn: turn + calm * noise(t * 1.6, 3) * 0.12 + (t > HIT && t < PULL ? noise(t * 13, 5) * 0.035 : 0),
    flat: t > HIT && t < PULL + 0.4 ? mix(0.5, 1, Math.max(1 - ramp(t, HIT, HIT + 0.2), smooth(ramp(t, PULL, PULL + 0.35)))) : 1,
  };
}

const cameraAt = (t) => {
  const shake = Math.exp(-Math.max(0, t - HIT) * 9) * (t > HIT ? 1 : 0);
  const near = smooth(ramp(t, 3.5, 5.2)) * (1 - easeInOut(ramp(t, 5.7, 7.2)));
  return {
    x: 540 - near * 100,
    y: path(t, [[0, 700], [PULL, 690], [6.2, 760], [7, 1200], [8, 2380], [9.4, 4480], [ABOVE, 6060], [12, 6700], [seconds, 6780]]) - near * 210 + shake * Math.sin(t * 90) * 16,
    zoom: 1 + near * 0.2,
  };
};

const GIRL = { x: 215, hand: 335 };

function girlAt(t) {
  const lean = path(t, [[0, 0.02], [1.6, 0], [2.4, 0.16], [3, 0.1], [4.4, 0.08], [5.1, 0.12], [PULL + 0.15, -0.44], [6.3, -0.36], [7.2, -0.27], [seconds, -0.25]]);
  const brace = smooth(ramp(t, 4.7, 5.4));
  const lookDown = smooth(ramp(t, 2.7, 3.2)) * (1 - smooth(ramp(t, PULL, PULL + 0.5)));
  return { lean, brace, lookDown };
}

/* ---------- drawing ---------- */

const fill = (c, colour, draw) => { c.fillStyle = colour; c.beginPath(); draw(c); c.fill(); };
const line = (c, colour, width, draw) => { c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); draw(c); c.stroke(); };
const blend = (a, b, x) => {
  const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(mix(part(a, i), part(b, i), x))).join(",")})`;
};
const poly = (points) => (c) => points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));

function sky(c, high) {
  const g = c.createLinearGradient(0, 0, 0, 1920);
  const at = (stop, low, up) => g.addColorStop(stop, blend(low, up, high));
  at(0, "#2f7fa8", "#0b2f6e");
  at(0.38, "#8cc4c4", "#2a6bb4");
  at(0.66, "#f6dba2", "#8fc1e6");
  at(0.85, "#fbb868", "#ffd9a0");
  at(1, "#f79a52", "#ffc27a");
  c.fillStyle = g;
  c.fillRect(0, 0, 1080, 1920);
}

function glow(c, x, y, radius, colour, strength) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(${colour},${strength})`);
  g.addColorStop(0.35, `rgba(${colour},${strength * 0.36})`);
  g.addColorStop(1, `rgba(${colour},0)`);
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** A far ridge of hills that fades into the haze. */
function hills(c, base, height, colour, haze, seed, step = 24) {
  const top = (x) => base - height * (0.5 + 0.5 * noise(x / 260, seed)) - height * 0.16 * noise(x / 70, seed + 9);
  const g = c.createLinearGradient(0, base - height, 0, base + height * 0.9);
  g.addColorStop(0, colour);
  g.addColorStop(1, haze);
  fill(c, g, () => {
    c.moveTo(-200, 2300);
    for (let x = -200; x <= 1300; x += step) c.lineTo(x, top(x));
    c.lineTo(1300, 2300);
  });
  return top;
}

/** One snow mountain: rock, a sunlit face and a face in shadow, with ribs running down. */
function mountain(c, x, top, width, height, seed, light, shade, rock) {
  const side = (dir, n) => Array.from({ length: n + 1 }, (_, i) => {
    const p = i / n;
    return [x + dir * width * (p ** 0.86) * (0.94 + 0.12 * random(seed + i + dir * 7)), top + height * p + (i && i < n ? (random(seed * 3 + i + dir) - 0.5) * height * 0.07 : 0)];
  });
  const left = side(-1, 9);
  const right = side(1, 9);
  const ridge = Array.from({ length: 10 }, (_, i) => [x + (random(seed * 5 + i) - 0.42) * width * 0.2 * Math.sqrt(i / 9), top + (height * i) / 9]);
  fill(c, light, poly([...left, ...ridge.slice().reverse()]));
  fill(c, shade, poly([...right, ...ridge.slice().reverse()]));
  for (let i = 0; i < 16; i += 1) {
    const onLight = i % 2 === 0;
    const p = 0.16 + random(seed + i * 2.3) * 0.6;
    const q = 0.1 + random(seed + i * 4.1) * 0.75;
    const dir = onLight ? -1 : 1;
    const px = x + dir * width * p * q;
    const py = top + height * p;
    const long = height * (0.1 + random(seed + i) * 0.22);
    fill(c, onLight ? shade : rock, poly([[px, py], [px + dir * long * 0.5, py + long], [px + dir * long * 0.24, py + long * 0.82], [px + dir * long * 0.1, py + long * 0.98]]));
  }
}

const puffs = new Map();
/** A soft cloud, drawn once for each seed and kept. */
function cloud(c, x, y, size, seed, strength = 1) {
  if (!puffs.has(seed)) {
    const canvas = new OffscreenCanvas(700, 400);
    const p = canvas.getContext("2d");
    for (let i = 0; i < 46; i += 1) {
      const u = random(seed * 9 + i);
      const r = (46 + 88 * random(seed * 3 + i * 2)) * (1 - Math.abs(u - 0.5) * 0.9);
      const cx = 110 + u * 480;
      const cy = 262 - random(seed + i * 5) * 128 * (1 - Math.abs(u - 0.5) * 1.7);
      const lit = clamp((285 - cy) / 150);
      const g = p.createRadialGradient(cx - r * 0.2, cy - r * 0.25, 0, cx, cy, r);
      const colour = `${Math.round(mix(214, 255, lit))},${Math.round(mix(214, 248, lit))},${Math.round(mix(232, 238, lit))}`;
      g.addColorStop(0, `rgba(${colour},.62)`);
      g.addColorStop(0.55, `rgba(${colour},.34)`);
      g.addColorStop(1, `rgba(${colour},0)`);
      p.fillStyle = g;
      p.fillRect(0, 0, 700, 400);
    }
    puffs.set(seed, canvas);
  }
  c.globalAlpha = strength;
  c.drawImage(puffs.get(seed), x - size / 2, y - size * 0.3, size, size * 0.571);
  c.globalAlpha = 1;
}

/** The kite and its tail. The tail follows the way the kite has just come. */
function kite(c, t, place, size) {
  const k = kiteAt(t);
  const [x, y, scale] = place(k.x, k.y);
  const s = size * scale;
  const down = (time) => { const one = kiteAt(time); return place(one.x - Math.sin(one.turn) * size * 0.92, one.y - Math.cos(one.turn) * size * 0.92); };
  const lying = smooth(ramp(t, HIT - 0.1, HIT + 0.3)) * (1 - smooth(ramp(t, PULL, PULL + 0.5)));
  const tail = [];
  for (let i = 0; i <= 26; i += 1) {
    // Never the camera's own movement: only the kite's.
    const [px, py] = down(t - i * 0.016 * (1 - lying));
    const blown = i * s * 0.062;
    tail.push([px + blown * (0.62 + 0.42 * gust(t)) * (1 - lying * 0.3), Math.min(py + blown * mix(0.62, 0.02, lying) + Math.sin(t * 9 - i * 0.55) * i * s * 0.0075 * (1 - lying * 0.7), py + 2000)]);
  }
  c.lineCap = c.lineJoin = "round";
  line(c, GOLD, s * 0.045, poly(tail));
  for (let i = 5; i <= 26; i += 5) {
    const [bx, by] = tail[i];
    const a = Math.atan2(by - tail[i - 1][1], bx - tail[i - 1][0]) + Math.sin(t * 11 + i) * 0.35;
    c.save(); c.translate(bx, by); c.rotate(a + Math.PI / 2);
    for (const dir of [-1, 1]) fill(c, i % 2 ? "#fff3d6" : RED, poly([[0, 0], [dir * s * 0.17, -s * 0.075], [dir * s * 0.17, s * 0.075]]));
    c.restore();
  }
  c.save();
  c.translate(x, y);
  c.rotate(k.turn);
  c.scale(1, k.flat);
  const belly = 0.05 * Math.sin(t * 16) * gust(t);
  const w = s * (0.8 + belly * 0.35);
  const top = [0, -s];
  const bottom = [0, s * 0.92];
  fill(c, RED, () => { c.moveTo(...top); c.quadraticCurveTo(-w * 0.44, -s * 0.44, -w, -s * 0.12); c.quadraticCurveTo(-w * 0.46, s * 0.36, ...bottom); c.closePath(); });
  fill(c, DARK_RED, () => { c.moveTo(...top); c.quadraticCurveTo(w * 0.44, -s * 0.44, w, -s * 0.12); c.quadraticCurveTo(w * 0.46, s * 0.36, ...bottom); c.closePath(); });
  fill(c, GOLD, () => { c.arc(0, -s * 0.12, s * 0.27, 0, 7); });
  fill(c, "#d98a0c", () => { c.arc(0, -s * 0.12, s * 0.27, -Math.PI / 2, Math.PI / 2); });
  line(c, "rgba(60,14,14,.7)", s * 0.022, () => { c.moveTo(...top); c.lineTo(...bottom); c.moveTo(-w, -s * 0.12); c.quadraticCurveTo(0, -s * (0.34 + belly), w, -s * 0.12); });
  line(c, "rgba(255,236,200,.65)", s * 0.024, () => { c.moveTo(-w * 0.95, -s * 0.15); c.quadraticCurveTo(-w * 0.44, -s * 0.47, 0, -s * 0.97); });
  c.restore();
  return k;
}

/** The girl from behind and the side, in school uniform, with ribbons in her plaits. */
function girl(c, t, x, y, scale) {
  const { lean, brace, lookDown } = girlAt(t);
  const wind = gust(t);
  const pull = smooth(ramp(t, PULL - 0.25, PULL + 0.15));
  const base = c.getTransform();
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineCap = c.lineJoin = "round";
  const hip = [lean * 95 - pull * 16, -148 + brace * 16];
  const leg = (foot, knee) => {
    line(c, "#8a5238", 21, () => { c.moveTo(...hip); c.quadraticCurveTo(...knee, foot[0], foot[1] - 14); });
    line(c, "#f7f3ea", 22, () => { c.moveTo(mix(knee[0], foot[0], 0.72), mix(knee[1], foot[1], 0.62)); c.lineTo(foot[0], foot[1] - 13); });
    line(c, "#1d1b26", 19, () => { c.moveTo(foot[0] - 3, foot[1] - 6); c.lineTo(foot[0] + 19, foot[1] - 5); });
  };
  leg([-18 - brace * 24, 0], [-14 + brace * 4, -72]);
  leg([18 + brace * 66, 0], [22 + brace * 34, -80]);
  c.translate(...hip);
  c.rotate(lean);
  // Skirt, blown to the right.
  const flap = Math.sin(t * 10) * 7 * wind;
  fill(c, "#173a6b", () => { c.moveTo(-31, -20); c.lineTo(31, -20); c.quadraticCurveTo(52 + wind * 16, 18, 58 + wind * 34 + flap, 48 - wind * 9); c.quadraticCurveTo(12, 64 + flap * 0.4, -43 + wind * 10, 46); c.closePath(); });
  fill(c, "#102b52", () => { c.moveTo(6, -20); c.lineTo(31, -20); c.quadraticCurveTo(52 + wind * 16, 18, 58 + wind * 34 + flap, 48 - wind * 9); c.lineTo(24 + wind * 12, 57); c.closePath(); });
  // Shirt.
  fill(c, "#a9d3ee", () => { c.moveTo(-31, -14); c.quadraticCurveTo(-40, -70, -29, -112); c.quadraticCurveTo(0, -126, 29, -112); c.quadraticCurveTo(39, -66, 32, -14); c.closePath(); });
  fill(c, "#7fb2d6", () => { c.moveTo(8, -14); c.quadraticCurveTo(24, -60, 14, -117); c.quadraticCurveTo(24, -117, 29, -112); c.quadraticCurveTo(39, -66, 32, -14); c.closePath(); });
  // Arms: the hands hold the string where the film says they are.
  const reach = mix(0, 1, pull);
  const handA = [mix(66, 60, reach), mix(-132, -84, reach) + lookDown * 34];
  const handB = [mix(48, 30, reach), mix(-108, -66, reach) + lookDown * 30];
  const arm = (from, elbow, hand) => {
    line(c, "#a9d3ee", 25, () => { c.moveTo(...from); c.lineTo(mix(from[0], elbow[0], 0.7), mix(from[1], elbow[1], 0.7)); });
    line(c, "#8a5238", 16, () => { c.moveTo(mix(from[0], elbow[0], 0.7), mix(from[1], elbow[1], 0.7)); c.quadraticCurveTo(...elbow, ...hand); });
    fill(c, "#8a5238", () => c.arc(...hand, 10.5, 0, 7));
  };
  arm([22, -100], [54, -84 + pull * 14], handA);
  // Head and plaits.
  c.save();
  c.translate(2, -122);
  c.rotate(-lean * 0.55 - 0.34 + lookDown * 0.72);
  line(c, "#8a5238", 19, () => { c.moveTo(0, 6); c.lineTo(2, -14); });
  fill(c, "#9a5f42", () => c.ellipse(8, -44, 32, 36, 0.1, 0, 7));
  fill(c, "#9a5f42", () => c.arc(40, -38, 6, 0, 7));
  fill(c, "#1b1420", () => { c.moveTo(16, -80); c.quadraticCurveTo(-32, -92, -34, -46); c.quadraticCurveTo(-32, -10, -4, -8); c.quadraticCurveTo(10, -24, 7, -46); c.quadraticCurveTo(20, -58, 34, -62); c.quadraticCurveTo(32, -76, 16, -80); });
  fill(c, "#7d4830", () => c.ellipse(9, -38, 5, 8, 0, 0, 7));
  line(c, "#1b1420", 3.4, () => { c.moveTo(27, -46); c.quadraticCurveTo(31, -48 + lookDown * 3, 35, -46); });
  for (const [ox, seed] of [[-18, 0], [-4, 2]]) {
    const end = [];
    for (let i = 0; i <= 8; i += 1) end.push([ox + i * (2 + wind * 9.5), -14 + i * (11 - wind * 7.5) + Math.sin(t * 8 - i * 0.7 + seed) * i * 1.1 * wind]);
    line(c, "#1b1420", 14, poly(end));
    const [ex, ey] = end[8];
    const w = Math.sin(t * 12 + seed) * 0.3;
    c.save(); c.translate(ex, ey); c.rotate(w);
    for (const d of [-1, 1]) fill(c, RED, () => { c.moveTo(0, 0); c.quadraticCurveTo(10, d * 22, 25, d * 13); c.quadraticCurveTo(15, d * 2, 0, 0); });
    c.restore();
  }
  c.restore();
  arm([-16, -98], [14, -72 + pull * 18], handB);
  // Where the hand is on the picture, whatever the size it is drawn at.
  const m = base.inverse().multiply(c.getTransform());
  c.restore();
  return [m.a * handA[0] + m.c * handA[1] + m.e, m.b * handA[0] + m.d * handA[1] + m.f];
}

function grass(c, t, place, from, to, seed, colours, tall, groundAt, detail) {
  const wind = gust(t);
  const blades = Math.round(330 * detail);
  for (let i = 0; i < blades; i += 1) {
    const x = -120 + (i / blades) * 1330 + random(seed + i) * 6;
    const depth = random(seed + i * 3);
    const [px, py, s] = place(x, groundAt(x) - mix(from, to, depth));
    if (px < -80 || px > 1160 || py > 2000) continue;
    const h = tall * (0.55 + 0.7 * random(seed + i * 7)) * s;
    // A gust is a wave that runs over the hill.
    const wave = noise(x / 190 - t * (1.6 + wind * 2.4), 11) * 0.5 + 0.5;
    const bend = h * (0.12 + wind * (0.36 + 0.72 * wave)) + Math.sin(t * 13 + i) * 2.4 * wind * s;
    fill(c, colours[i % colours.length], () => { c.moveTo(px - 4 * s, py); c.quadraticCurveTo(px + bend * 0.2, py - h * 0.7, px + bend, py - h + bend * 0.32); c.quadraticCurveTo(px + bend * 0.32, py - h * 0.55, px + 5 * s, py); });
  }
}

/** Leaves and streaks of air: what lets itself be carried. */
function blown(c, t, place) {
  const strength = smooth(ramp(t, 1.45, 2.1)) * (1 - 0.55 * smooth(ramp(t, 3.6, 4.4)));
  if (!strength) return;
  for (let i = 0; i < 46; i += 1) {
    const speed = 900 + random(i * 3) * 900;
    const x = ((random(i) * 1700 + (t - 1.4) * speed) % 1700) - 300;
    const height = 60 + random(i * 5) * 1350 + noise(t * 1.6 + i, i) * 90;
    const [px, py, s] = place(x, height);
    if (py < -60 || py > 1980) continue;
    c.save(); c.globalAlpha = strength * (i % 3 ? 1 : 0.5); c.translate(px, py); c.rotate(t * (5 + random(i) * 6) + i);
    const size = (9 + random(i * 11) * 13) * s;
    fill(c, ["#d9772a", "#f0b43c", "#7c8f2f"][i % 3], () => c.ellipse(0, 0, size, size * (0.2 + 0.32 * Math.abs(Math.sin(t * 7 + i))), 0, 0, 7));
    c.restore();
  }
  c.lineCap = "round";
  for (let i = 0; i < 13; i += 1) {
    const x = ((random(i + 90) * 2000 + t * 2300) % 2000) - 500;
    const [px, py, s] = place(x, 140 + random(i * 13) * 1300);
    line(c, `rgba(255,250,235,${0.34 * strength})`, 3.2 * s, () => { c.moveTo(px, py); c.bezierCurveTo(px + 90, py - 16, px + 170, py + 16, px + 270, py - 4); });
  }
}

function words(c, t, { big, small }) {
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  const block = (lines, size, y, gap, start, weight, step) => {
    c.font = `${weight} ${size}px Mukta`;
    // Long lines get smaller letters, so that nothing touches the edge.
    const widest = Math.max(...lines.map((text) => c.measureText(text).width));
    c.font = `${weight} ${Math.round(size * Math.min(1, 930 / widest))}px Mukta`;
    let at = 0;
    lines.forEach((text, row) => {
      const list = text.split(" ");
      const space = c.measureText(" ").width;
      const widths = list.map((word) => c.measureText(word).width);
      let x = 540 - (widths.reduce((a, b) => a + b, 0) + space * (list.length - 1)) / 2;
      list.forEach((word, i) => {
        // Each word comes in from the right: it, too, goes against the wind.
        const p = (t - start - at * step) / 0.85;
        at += 1;
        if (p > 0) {
          c.save();
          c.globalAlpha = clamp(p * 3);
          c.translate(x + (1 - spring(p, 1.5, 5)) * 300, y + row * gap);
          c.rotate((1 - easeOut(clamp(p))) * 0.14);
          c.shadowColor = "rgba(6,28,74,.5)";
          c.shadowBlur = 26;
          c.fillStyle = "#fff";
          c.fillText(word, 0, 0);
          c.restore();
        }
        x += widths[i] + space;
      });
    });
  };
  block(big, 142, 390, 150, ABOVE + 0.45, 700, 0.16);
  block(small, 62, 668, 78, ABOVE + 1.75, 500, 0.09);
}

/** `detail`: 1 for a video file; less on a slow phone, which then draws less grass. */
export function draw(c, t, { text, logo, detail = 1 }) {
  const cam = cameraAt(t);
  const shift = noise(t * 0.5, 8) * 5;
  /** World to screen; `depth` 1 is where the girl stands, less is further away. */
  const place = (x, height, depth = 1) => {
    const zoom = mix(1, cam.zoom, depth);
    return [540 + (x - cam.x) * zoom + shift * depth, 960 - (height - cam.y * depth - (1 - depth) * 700) * zoom, zoom];
  };
  const high = smooth(ramp(cam.y, 1300, 5600));
  sky(c, high);

  if (cam.y < 5200) {
    glow(c, 170, 1120 + cam.y * 0.12, 900, "255,226,150", 0.85 * (1 - high));
    const y = (height, depth) => place(0, height, depth)[1];
    hills(c, y(640, 0.12), 210, "#8fb3b8", "#d6cfae", 21);
    hills(c, y(500, 0.2), 230, "#6f9f9b", "#c9c795", 33);
    const near = hills(c, y(330, 0.34), 220, "#4b8377", "#94a968", 47);
    // Houses with lit windows on the nearest hills.
    for (let i = 0; i < 9; i += 1) {
      const hx = 520 + i * 66 + random(i + 3) * 26;
      const hy = near(hx) + 16 + random(i * 7) * 90;
      fill(c, i % 2 ? "#f4e3c4" : "#e0a068", () => c.rect(hx, hy, 34, 24));
      fill(c, "#9c4a33", poly([[hx - 6, hy], [hx + 17, hy - 17], [hx + 40, hy]]));
      fill(c, "#ffd56b", () => c.rect(hx + 12, hy + 8, 8, 9));
    }
  }

  // Clouds on the way up, and the sea of clouds with the Himalaya over it.
  if (cam.y > 3600) {
    const rise = smooth(ramp(t, ABOVE - 0.7, 12.4));
    c.save();
    c.globalAlpha = smooth(ramp(cam.y, 5000, 5700));
    glow(c, 175, 985, 1000, "255,226,160", 0.8);
    fill(c, "#fff6dc", () => c.arc(175, 985, 58, 0, 7));
    const drop = (1 - rise) * 260 + 1310;
    for (const [x, top, w, h, seed] of [[60, 120, 420, 560, 3], [1000, 60, 470, 620, 5], [330, 190, 330, 480, 11], [790, 170, 330, 470, 17]]) mountain(c, x, drop + top, w, h, seed, "#dfe4f2", "#8fa6d0", "#7089bb");
    for (const [x, top, w, h, seed] of [[560, -10, 560, 700, 2], [130, 215, 430, 560, 8], [980, 240, 420, 520, 14]]) mountain(c, x, drop + top, w, h, seed, "#fff0d8", "#6f8fc6", "#3f5f9e");
    c.restore();
    for (let i = 0; i < 16; i += 1) cloud(c, ((i * 151 + t * 26) % 1500) - 200, 1800 + (i % 4) * 58 + (1 - rise) * 300, 760 + (i % 3) * 170, 1 + (i % 5), 0.95 * smooth(ramp(cam.y, 5000, 5800)));
  }
  for (let i = 0; i < 15; i += 1) {
    const [x, y] = place(random(i * 3 + 1) * 1300 - 110 + t * 34, 1900 + i * 215, 1);
    if (y > -400 && y < 2300) cloud(c, x, y, 560 + random(i) * 520, 1 + (i % 5), 0.72);
  }

  const ground = (x) => 26 * Math.sin(x / 330 + 0.6) - ((x - 420) / 620) ** 2 * 46;
  const onStage = cam.y < 2100;
  let hand = place(GIRL.x + 60, GIRL.hand - 60);
  if (onStage) {
    const g = c.createLinearGradient(0, place(0, 40)[1], 0, place(0, -560)[1]);
    g.addColorStop(0, "#a9b23f");
    g.addColorStop(0.3, "#5f8a34");
    g.addColorStop(1, "#1f4a2c");
    grass(c, t, place, -14, 10, 5, ["#c9bd4a", "#98a83a", "#b4b043"], 58, ground, detail);
    fill(c, g, () => {
      c.moveTo(-100, 2400);
      for (let x = -260; x <= 1340; x += 30) c.lineTo(...place(x, ground(x)).slice(0, 2));
      c.lineTo(1300, 2400);
    });
    grass(c, t, place, 20, 150, 60, ["#87a23a", "#6c9335", "#a6ac42"], 62, ground, detail);
    const [sx, sy, s] = place(GIRL.x, ground(GIRL.x) - 10);
    fill(c, "rgba(20,44,30,.32)", () => c.ellipse(sx + 30 * s, sy + 2, 92 * s, 13 * s, 0, 0, 7));
    hand = girl(c, t, sx, sy, s * 1.12);
  }

  // The string: slack in the grass, tight as soon as she pulls.
  const k = kiteAt(t);
  const [kx, ky, ks] = place(k.x, k.y);
  const tight = t < 2 ? 0.75 : t < PULL - 0.3 ? 0.75 - 0.75 * smooth(ramp(t, 2, 2.7)) : smooth(ramp(t, PULL - 0.3, PULL + 0.12));
  const hum = Math.exp(-Math.max(0, t - PULL) * 3.4) * (t > PULL ? 1 : 0) * Math.sin(t * 150) * 13;
  const from = onStage ? hand : [kx - 470, 2050];
  const sag = (1 - tight) * (t > 2.4 ? 190 : 260) + (onStage ? 0 : 60);
  const floor = place(0, 6)[1];
  line(c, `rgba(255,250,235,${onStage ? 0.9 : 0.62})`, (onStage ? 3 : 2.2) * ks, () => { c.moveTo(...from); c.quadraticCurveTo((from[0] + kx) / 2, Math.min((from[1] + ky) / 2 + sag, Math.max(floor + 40, (from[1] + ky) / 2)) + hum, kx, ky); });

  kite(c, t, place, mix(104, 150, smooth(ramp(t, 6, 8.4))) - 8 * smooth(ramp(t, ABOVE, 12)));

  if (onStage) {
    grass(c, t, place, 190, 420, 130, ["#3f6d2e", "#54802f", "#2f5a2b"], 104, ground, detail);
    // Dust and torn grass where it strikes.
    const p = ramp(t, HIT, HIT + 0.9);
    if (p > 0 && p < 1) for (let i = 0; i < 22; i += 1) {
      const a = Math.PI * (0.08 + 0.84 * random(i));
      const [dx, dy, s] = place(800 + Math.cos(a) * 260 * easeOut(p) * (0.4 + random(i * 3)) + p * 130, 50 + Math.sin(a) * 210 * easeOut(p) * (0.4 + random(i * 5)) - p * p * 130);
      fill(c, `rgba(${i % 2 ? "240,220,160" : "130,150,60"},${(1 - p) * 0.85})`, () => c.arc(dx, dy, (4 + 9 * random(i * 7)) * s, 0, 7));
    }
    blown(c, t, place);
  }

  // Through the cloud: white closes in, then opens on the light.
  const inside = smooth(ramp(cam.y, 3700, 4600)) * (1 - smooth(ramp(cam.y, 5150, 6000)));
  if (inside > 0) {
    for (let i = 0; i < 9; i += 1) cloud(c, random(i + 40) * 1080, ((random(i * 9) * 2600 + cam.y * 1.7) % 2700) - 300, 1500, 1 + (i % 5), inside);
    c.fillStyle = `rgba(255,250,240,${inside * 0.8})`;
    c.fillRect(0, 0, 1080, 1920);
  }
  glow(c, 120, mix(1050, 700, high), 1000, "255,214,130", 0.3 + 0.1 * high);

  if (t > ABOVE) {
    words(c, t, text);
    const p = smooth(ramp(t, ABOVE + 2.7, ABOVE + 3.4));
    c.save();
    c.globalAlpha = p;
    c.font = "700 44px Mukta";
    const w = c.measureText("Praavyo Desk").width + 88;
    c.beginPath(); c.roundRect(540 - w / 2, 1726, 68, 68, 16); c.save(); c.clip(); c.drawImage(logo, 540 - w / 2, 1726, 68, 68); c.restore();
    c.fillStyle = "#0b2f6e"; c.textAlign = "left"; c.textBaseline = "middle";
    c.fillText("Praavyo Desk", 540 - w / 2 + 88, 1763);
    c.restore();
  }
}
