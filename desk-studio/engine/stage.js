// Runs inside the browser: loads a film, then draws stills or the whole video.
import { recordFilm } from "./record.js";

const WIDTH = 1080;
const HEIGHT = 1920;

async function open(name) {
  for (const [weight, script] of [500, 700].flatMap((weight) => ["latin", "devanagari"].map((script) => [weight, script]))) {
    const face = new FontFace("Mukta", `url(/assets/Mukta-${script}-${weight}.woff2)`, { weight, unicodeRange: script === "latin" ? "U+0-2FF,U+2000-206F" : "U+900-97F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF" });
    document.fonts.add(await face.load());
  }
  const [film, sound, text, logo] = await Promise.all([
    import(`/films/${name}/film.js`),
    import(`/films/${name}/sound.js`),
    fetch(`/films/${name}/words.json`).then((answer) => answer.json()),
    fetch("/assets/app-icon-192.png").then((answer) => answer.blob()).then(createImageBitmap),
  ]);
  return { film, sound, extras: { text, logo } };
}

function drawer({ film, extras }, scale) {
  const canvas = new OffscreenCanvas(WIDTH * scale, HEIGHT * scale);
  const c = canvas.getContext("2d");
  return { canvas, frame(t) { c.setTransform(scale, 0, 0, scale, 0, 0); film.draw(c, t, extras); } };
}

const save = async (file, body) => { const { ok } = await fetch(`/save/${file}`, { method: "POST", body }); if (!ok) throw new Error(`Could not save ${file}`); };

/** One picture with the film at the given seconds, side by side. */
window.stills = async (name, times, scale, file) => {
  const { canvas, frame } = drawer(await open(name), scale);
  const across = Math.min(times.length, 6);
  const sheet = new OffscreenCanvas(canvas.width * across, canvas.height * Math.ceil(times.length / across));
  const s = sheet.getContext("2d");
  times.forEach((t, i) => { frame(t); s.drawImage(canvas, (i % across) * canvas.width, Math.floor(i / across) * canvas.height); });
  await save(file, await sheet.convertToBlob({ type: "image/png" }));
  return `${times.length} pictures`;
};

window.film = async (name, scale, fps, file) => {
  const opened = await open(name);
  const { canvas, frame } = drawer(opened, scale);
  const { video, report } = await recordFilm({ canvas, frame, fps, seconds: opened.film.seconds, sound: opened.sound, cues: opened.film.cues });
  await save(file, video);
  return report;
};

/** The still that stands for a film until it is played. */
window.cover = async (name, t, file) => {
  const { canvas, frame } = drawer(await open(name), 0.5);
  frame(t);
  await save(file, await canvas.convertToBlob({ type: "image/webp", quality: 0.82 }));
};

/** Reads a finished video back, as a phone would: pictures from it, and what its sound does. */
window.check = async (file, name, times, picture) => {
  const { cues, seconds } = await import(`/films/${name}/film.js`);
  const data = await fetch(`/output/${file}`).then((answer) => answer.blob());
  const video = document.createElement("video");
  video.muted = true;
  video.src = URL.createObjectURL(data);
  await new Promise((done, fail) => { video.onloadeddata = done; video.onerror = () => fail(new Error(video.error.message)); });
  const sheet = new OffscreenCanvas(270 * Math.min(times.length, 8), 480 * Math.ceil(times.length / 8));
  const s = sheet.getContext("2d");
  for (const [i, t] of times.entries()) {
    await new Promise((done, fail) => { video.onseeked = done; video.onerror = () => fail(new Error(video.error.message)); video.currentTime = t; });
    // The new picture arrives a moment after the browser says it is there.
    await new Promise((done) => setTimeout(done, 120));
    s.drawImage(video, (i % 8) * 270, Math.floor(i / 8) * 480, 270, 480);
  }
  await save(picture, await sheet.convertToBlob({ type: "image/png" }));
  const heard = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await data.arrayBuffer());
  const side = heard.getChannelData(0);
  let peak = 0;
  for (const value of side) peak = Math.max(peak, Math.abs(value));
  const level = (t) => { let all = 0; const at = Math.round(t * 48000); for (let i = at; i < at + 480; i += 1) all += (side[i] || 0) ** 2; return Math.sqrt(all / 480); };
  // The clearest cue is the string that goes tight: where does the sound jump?
  let jump = [0, 0];
  for (let t = cues.pull - 0.15; t < cues.pull + 0.15; t += 0.002) { const rise = level(t + 0.01) - level(t - 0.01); if (rise > jump[0]) jump = [rise, t + 0.01]; }
  return { wanted: seconds, video: +video.duration.toFixed(3), size: `${video.videoWidth}x${video.videoHeight}`, soundSeconds: +heard.duration.toFixed(3), peakDb: +(20 * Math.log10(peak)).toFixed(1), stringShouldBe: cues.pull, stringHeard: +jump[1].toFixed(3), levels: Array.from({ length: Math.floor(seconds) }, (_, t) => +(20 * Math.log10(level(t + 0.5) + 1e-6)).toFixed(0)) };
};
