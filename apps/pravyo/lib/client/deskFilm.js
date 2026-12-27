/**
 * Praavyo Desk's videos are not files: each is a small program in
 * public/desk-films that draws any moment of itself (made in desk-studio).
 * It is fetched only when somebody presses play.
 */
import { READY_LESSONS } from "../desk/readyFilms.js";

const PLACE = "/desk-films";
const load = (path) => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${PLACE}/${path}`);
const WIDTH = 1080;
const HEIGHT = 1920;

/** A lesson made in lesson-3d. It has no video file to download. */
export const isIn3d = (film) => READY_LESSONS.some((lesson) => lesson.film === film && lesson.in3d);

export const filmCover = (film) => `${PLACE}/films/${encodeURIComponent(film)}/cover.webp`;

async function openFilm(name) {
  const [film, sound, text, logo] = await Promise.all([
    load(`films/${name}/film.js`),
    load(`films/${name}/sound.js`),
    fetch(`${PLACE}/films/${name}/words.json`).then((answer) => answer.json()),
    fetch("/app-icon-192.png").then((answer) => answer.blob()).then(createImageBitmap),
  ]);
  const said = [...text.big, ...text.small, "Praavyo Desk"].join(" ");
  await Promise.all([500, 700].map((weight) => document.fonts.load(`${weight} 40px Mukta`, said)));
  return { film, sound, extras: { text, logo } };
}

/** Time that can stand still, for when the browser gives no sound. */
function plainClock() {
  let before = 0;
  let since = performance.now();
  let going = true;
  return {
    now: () => before + (going ? (performance.now() - since) / 1000 : 0),
    pause: () => { if (going) { before += (performance.now() - since) / 1000; going = false; } },
    go: () => { if (!going) { since = performance.now(); going = true; } },
  };
}

/**
 * Plays a film on `canvas`, which stands alone in a box and is given its size here.
 * `audio`: an AudioContext made in the tap itself, or a phone stays silent. `layer`: a box above it, for the words of a 3D lesson.
 * The sound is the clock, so picture and sound stay together on a slow phone too.
 */
export async function playFilm(name, { canvas, layer, audio, onEnd }) {
  if (isIn3d(name)) {
    canvas.style.cssText = "width:100%;height:100%";
    const lesson = await (await load("engine3d/play.js")).openLesson({ place: `${PLACE}/films/${name}`, canvas, layer, audio, onEnd });
    lesson.play();
    return lesson;
  }
  canvas.style.cssText = "width:min(100cqw,56.25cqh);aspect-ratio:9/16";
  const [{ film, sound, extras }, { renderSound }] = await Promise.all([openFilm(name), load("engine/sound.js")]);
  const wide = Math.min(720, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2)) || 540);
  canvas.width = wide;
  canvas.height = Math.round((wide * HEIGHT) / WIDTH);
  const c = canvas.getContext("2d", { alpha: false });
  const draw = (t, detail) => { c.setTransform(wide / WIDTH, 0, 0, wide / WIDTH, 0, 0); film.draw(c, t, { ...extras, detail }); };

  // How long one busy moment takes here decides how much detail this device draws.
  draw(film.cues.pull, 1);
  const before = performance.now();
  for (const t of [0.1, 0.2, 0.3]) draw(film.cues.pull + t, 1);
  const each = (performance.now() - before) / 3;
  const detail = each > 20 ? 0.35 : each > 11 ? 0.6 : 1;
  draw(0, detail);

  let buffer = null;
  if (audio) {
    buffer = await renderSound(sound, { seconds: film.seconds, cues: film.cues, rate: 32000 }).catch(() => null);
    await Promise.race([audio.resume(), new Promise((done) => { setTimeout(done, 400); })]).catch(() => {});
  }
  const heard = Boolean(buffer) && audio.state === "running";
  const clock = heard ? { now: () => audio.currentTime, pause: () => audio.suspend(), go: () => audio.resume() } : plainClock();
  const level = heard ? audio.createGain() : null;
  level?.connect(audio.destination);

  let source = null;
  let start = 0;
  let next = 0;
  let ended = false;
  const step = () => {
    const t = clock.now() - start;
    draw(Math.min(Math.max(t, 0), film.seconds - 0.03), detail);
    if (t < film.seconds) { next = requestAnimationFrame(step); return; }
    ended = true;
    onEnd();
  };
  const play = () => {
    cancelAnimationFrame(next);
    if (ended || !start) {
      ended = false;
      start = clock.now() + 0.05;
      if (heard) { source = audio.createBufferSource(); source.buffer = buffer; source.connect(level); source.start(start); }
    }
    clock.go();
    next = requestAnimationFrame(step);
  };
  play();
  return {
    heard,
    play,
    pause: () => { cancelAnimationFrame(next); clock.pause(); },
    mute: (off) => { if (level) level.gain.value = off ? 0 : 1; },
    stop: () => { cancelAnimationFrame(next); try { source?.stop(); } catch { /* It had not begun. */ } },
  };
}

/** Makes the video file on this computer, for sharing elsewhere. Nothing is uploaded. */
export async function downloadFilm(name, onProgress) {
  if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined") throw new Error("This browser cannot make a video. Use Chrome or Edge on a computer.");
  const [{ film, sound, extras }, { recordFilm }] = await Promise.all([openFilm(name), load("engine/record.js")]);
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
  const c = canvas.getContext("2d");
  const { video } = await recordFilm({ canvas, frame: (t) => film.draw(c, t, extras), fps: 30, seconds: film.seconds, sound, cues: film.cues, onProgress });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(video);
  link.download = `praavyo-${name}.mp4`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
