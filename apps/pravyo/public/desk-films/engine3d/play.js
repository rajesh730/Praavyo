// Plays one 3D lesson in any page: the picture on `canvas`, its words in `layer` (a box of the same size above it).
import { timesOf } from "./kit.js";
import { unpack } from "./blob.js";
import { playSound } from "./sound.js";

const nepaliDigits = (text) => text.replace(/\d/g, (d) => "०१२३४५६७८९"[d]);
const LABEL = "position:absolute;left:0;top:0;white-space:nowrap;font-weight:700;font-size:clamp(14px,4.4cqw,24px);line-height:1.5;padding:.1em .7em;border-radius:99px;background:#140a18b8;color:#fff;opacity:0";
const WORDS = "position:absolute;inset:auto 20px var(--words-from-below,40px);margin:0;text-align:center;text-wrap:balance;font-weight:700;font-size:clamp(18px,5.6cqw,30px);line-height:1.38;color:#fff;text-shadow:0 1px 6px #000a";
const SHADE = "position:absolute;inset:52% 0 0;background:linear-gradient(transparent,#0b0710d9 62%)";
const make = (kind, style, box) => { const one = document.createElement(kind); one.style.cssText = style; box.append(one); return one; };

/** Time that can stand still, for when the browser gives no sound. */
function plainClock() {
  let before = 0;
  let since = performance.now();
  let going = true;
  return {
    now: () => before + (going ? (performance.now() - since) / 1000 : 0),
    pause: () => { if (going) before += (performance.now() - since) / 1000; going = false; },
    go: () => { if (!going) since = performance.now(); going = true; },
  };
}

/**
 * `place`: the lesson's folder. `audio`: an AudioContext made in a tap, or null. The sound is the clock.
 * After the end the picture goes on moving behind whatever the page shows.
 */
export async function openLesson({ place, canvas, layer, audio = null, language = "ne", onEnd = () => {} }) {
  const get = async (file, kind) => { const answer = await fetch(`${place}/${file}`); if (!answer.ok) throw new Error(`${file}: ${answer.status}`); return answer[kind](); };
  const [words, lengths, shapes, { open }] = await Promise.all([get("words.json", "json"), get("lengths.json", "json"), get("shapes.bin", "arrayBuffer"), import(new URL(`${place}/film.js`, document.baseURI).href)]);
  const voices = audio && await Promise.all(words.says.map(async ({ id }) => audio.decodeAudioData(await get(`voice/${id}.m4a`, "arrayBuffer")))).catch(() => null);
  if (audio) await Promise.race([audio.resume(), new Promise((done) => { setTimeout(done, 400); })]).catch(() => {});
  const heard = Boolean(voices) && audio.state === "running";
  const times = timesOf(words, lengths);
  const film = open(canvas, times, unpack(shapes));

  layer.replaceChildren();
  layer.style.containerType = "size";
  make("div", SHADE, layer);
  const line = make("p", WORDS, layer);
  const labels = new Map();
  let wide = 0;
  let high = 0;
  let quality = 1.75;
  const fit = () => {
    [wide, high] = [canvas.clientWidth || 360, canvas.clientHeight || 640];
    // Never more dots than a phone needs: it keeps the film smooth.
    film.size(wide, high, Math.min(window.devicePixelRatio || 1, quality, 1100 / wide));
  };

  const clock = heard ? { now: () => audio.currentTime, pause: () => audio.suspend(), go: () => audio.resume() } : plainClock();
  let sound = null;
  let start = 0;
  let quiet = false;
  let next = 0;
  let over = 0; // when the film ended
  let t = times.lines[0].from + 1.6; // the picture before it plays

  const draw = () => {
    const here = new Set();
    for (const { id, x, y, show, value } of film.draw(t)) {
      if (show < 0.02 || (over && id === "end")) continue;
      here.add(id);
      if (!labels.has(id)) labels.set(id, make("span", LABEL, layer));
      const label = labels.get(id);
      const number = value === undefined ? "" : language === "ne" ? nepaliDigits(value.toLocaleString("en-IN")) : value.toLocaleString("en-US");
      const text = (words.labels[id]?.[language] || id).replace("#", number);
      if (label.textContent !== text) label.textContent = text;
      const half = label.offsetWidth / 2 + 8;
      label.style.opacity = show;
      label.style.transform = `translate(${Math.min(wide - half, Math.max(half, x * wide))}px, ${y * high}px) translate(-50%, -50%)`;
    }
    labels.forEach((label, id) => { if (!here.has(id)) label.style.opacity = 0; });
    const said = over ? null : times.lines.findLast(({ from }) => t >= from - 0.1);
    const text = said && t < said.to + 0.5 ? said[language] : "";
    if (line.textContent !== text) { line.textContent = text; line.lang = language; }
  };

  let last = 0;
  let slow = 0;
  const step = (now) => {
    next = requestAnimationFrame(step);
    // A phone that cannot keep up gets fewer dots, not a stumbling film.
    slow = now - last > 40 && now - last < 400 ? slow + 1 : Math.max(0, slow - 0.2);
    last = now;
    if (slow > 12 && quality > 0.8) { quality = quality > 1.3 ? 1.2 : 0.75; slow = 0; fit(); }
    t = over ? times.seconds + (now - over) / 1000 : Math.max(0, clock.now() - start);
    if (!over && t >= times.seconds) { over = now; sound?.stop(); sound = null; draw(); onEnd(); return; }
    draw();
  };
  const watch = new ResizeObserver(() => { fit(); draw(); });
  fit();
  draw();
  watch.observe(canvas);

  return {
    heard,
    seconds: times.seconds,
    times,
    at: () => t,
    play(from = 0) {
      cancelAnimationFrame(next);
      clock.go();
      if (over || !start || from) {
        over = 0;
        sound?.stop();
        start = clock.now() + 0.06 - from;
        sound = heard ? playSound(audio, { times, voices, from, start }) : null;
        sound?.mute(quiet);
      }
      next = requestAnimationFrame(step);
    },
    pause() { cancelAnimationFrame(next); clock.pause(); },
    mute(off) { quiet = off; sound?.mute(off); },
    speak(to) { language = to; draw(); },
    look(second) { t = second; draw(); },
    stop() { cancelAnimationFrame(next); watch.disconnect(); sound?.stop(); sound = null; layer.replaceChildren(); film.close(); },
  };
}
