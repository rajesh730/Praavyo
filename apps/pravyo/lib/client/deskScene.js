/**
 * A poster's moving picture: a small program in public/desk-films/posters,
 * with the parts that are slow to work out already drawn (made in desk-studio).
 */
const placeOf = (name) => `/desk-films/posters/${encodeURIComponent(name)}`;
const WIDTH = 720;
const HEIGHT = 900;
const SMOOTH = 1000 / 30;
const CALM = 1000 / 15;

export const sceneStill = (name) => `${placeOf(name)}/still.webp`;

const picture = (address) => fetch(address).then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error("No picture")))).then(createImageBitmap);

/** Puts the drawn parts back in their places: `{ picture: 2 }` is the file 2.webp. */
async function filled(value, place) {
  if (Array.isArray(value)) return typeof value[0] === "number" ? value : Promise.all(value.map((one) => filled(one, place)));
  return typeof value?.picture === "number" ? picture(`${place}/${value.picture}.webp`) : value;
}

async function openScene(name) {
  const place = placeOf(name);
  const [scene, saved] = await Promise.all([
    import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${place}/scene.js`),
    fetch(`${place}/ready.json`).then((answer) => answer.json()),
  ]);
  const parts = await Promise.all(Object.entries(saved).map(async ([key, value]) => [key, await filled(value, place)]));
  return { scene, ready: { ...Object.fromEntries(parts), ...scene.prepare?.() } };
}

/**
 * Plays a scene on `canvas`, over and over. A slow device gets smaller pictures and
 * fewer a second, and one that is too slow for that keeps the still: `onEnd`.
 */
export async function playScene(name, canvas, onEnd) {
  const { scene, ready } = await openScene(name);
  const c = canvas.getContext("2d", { alpha: false });
  let wide = 0;
  const size = (most) => {
    wide = Math.min(most, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2)) || 480);
    canvas.width = wide;
    canvas.height = Math.round((wide * HEIGHT) / WIDTH);
  };
  size(WIDTH);
  const draw = (t) => { c.setTransform(wide / WIDTH, 0, 0, wide / WIDTH, 0, 0); scene.draw(c, t, ready); };

  let t = 0;
  let last = 0;
  let next = 0;
  let every = SMOOTH;
  let gaps = [];
  let going = false;
  const step = (now) => {
    next = requestAnimationFrame(step);
    if (now - last < every - 4) return;
    // A picture that was away, or a phone that was locked, goes on where it stopped.
    t = (t + Math.min(now - last, 200) / 1000) % scene.seconds;
    gaps.push(now - last);
    last = now;
    draw(t);
    if (gaps.length < 12) return;
    // The time from one picture to the next tells how this device copes, whatever holds it up.
    const usual = gaps.sort((a, b) => a - b)[6];
    gaps = [];
    if (every === SMOOTH && usual > 55) { every = CALM; size(400); } else if (usual > 300) { cancelAnimationFrame(next); going = false; onEnd(); }
  };
  draw(0);
  return {
    go: () => { if (!going) { going = true; gaps = []; last = performance.now(); next = requestAnimationFrame(step); } },
    pause: () => { going = false; cancelAnimationFrame(next); },
  };
}
