// Small maths for films. Everything is a function of time, so any frame can be drawn on its own.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, x) => a + (b - a) * x;
/** 0 before `a`, 1 after `b`, in a straight line between. */
export const ramp = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (x) => x * x * (3 - 2 * x);
export const easeOut = (x) => 1 - (1 - x) ** 3;
export const easeInOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
/** Goes past its goal and swings back to it. */
export const spring = (x, swings = 2.2, damping = 5) => (x <= 0 ? 0 : 1 - Math.exp(-damping * x) * Math.cos(x * swings * Math.PI));

/** The same number for the same seed, 0 to 1. */
export const random = (seed) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Smooth wandering between -1 and 1. */
export const noise = (x, seed = 0) => {
  const i = Math.floor(x);
  return mix(random(i + seed * 57), random(i + 1 + seed * 57), smooth(x - i)) * 2 - 1;
};

/** A value that passes through [time, value] keys without a stop at each one. */
export function path(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys.length - 1;
  if (t >= keys[last][0]) return keys[last][1];
  const i = keys.findIndex(([time]) => time > t) - 1;
  const slope = (k) => (k <= 0 || k >= last ? 0 : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0]));
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  const h = t1 - t0;
  const x = (t - t0) / h;
  return (2 * x ** 3 - 3 * x ** 2 + 1) * a + (x ** 3 - 2 * x ** 2 + x) * h * slope(i) + (-2 * x ** 3 + 3 * x ** 2) * b + (x ** 3 - x ** 2) * h * slope(i + 1);
}
