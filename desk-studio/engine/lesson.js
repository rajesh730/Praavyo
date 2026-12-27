// What every lesson shares: the words under the picture, and labels in it.
import { clamp, ramp, smooth } from "./motion.js";

/** The picture ends here; the words stand below. */
export const FLOOR = 1450;

function wrap(c, text, width) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (c.measureText(longer).width > width && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = longer;
  }
  return lines;
}

/** `says`: { from, en, ne } in order; each stays until the next one. */
export function words(c, t, says) {
  c.fillStyle = "#052a5e";
  c.fillRect(0, FLOOR, 1080, 1920 - FLOOR);
  c.fillStyle = "#fbab00";
  c.fillRect(0, FLOOR, 1080, 8);
  const now = says.findLast(({ from }) => t >= from);
  if (!now) return;
  c.save();
  c.globalAlpha = smooth(clamp((t - now.from) / 0.35));
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  let y = FLOOR + 92;
  for (const [text, font, colour, step] of [[now.en, "700 55px Mukta, sans-serif", "#fff", 66], [now.ne, "500 45px Mukta, sans-serif", "#ffdd94", 62]]) {
    c.font = font;
    c.fillStyle = colour;
    for (const line of wrap(c, text, 960)) { c.fillText(line, 60, y); y += step; }
    y += 14;
  }
  c.restore();
}

export function label(c, text, x, y, size = 64, colour = "#fff", back = "") {
  c.save();
  c.font = `700 ${size}px Mukta, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (back) {
    const w = c.measureText(text).width + size * 0.7;
    c.fillStyle = back;
    c.beginPath(); c.roundRect(x - w / 2, y - size * 0.68, w, size * 1.3, size * 0.32); c.fill();
  }
  c.fillStyle = colour;
  c.fillText(text, x, y + size * 0.06);
  c.restore();
}
export const shape = (c, colour, points) => { c.fillStyle = colour; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
/** Shows something between two times, soft at both ends. */
export const during = (c, t, from, to, draw, soft = 0.5) => {
  const a = smooth(ramp(t, from, from + soft)) * (1 - smooth(ramp(t, to - soft, to)));
  if (a <= 0) return;
  c.save(); c.globalAlpha *= a; draw(a); c.restore();
};
