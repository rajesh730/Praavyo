// Plays a 3D lesson: ?lesson=heart. The questions come only when the film is over.
import { openLesson } from "./engine/play.js";

const name = (new URLSearchParams(location.search).get("lesson") || "heart").replace(/[^a-z0-9-]/g, "");
const $ = (id) => document.getElementById(id);
const get = async (file, kind) => { const answer = await fetch(`./lessons/${name}/${file}`); if (!answer.ok) throw new Error(`${file}: ${answer.status}`); return answer[kind](); };
const SAY = {
  subject: { Science: { ne: "विज्ञान", en: "Science" } },
  question: { ne: "प्रश्न", en: "Question" }, right: { ne: "सही!", en: "Right!" }, wrong: { ne: "सही उत्तर हरियोमा छ।", en: "The right answer is in green." },
  next: { ne: "अर्को प्रश्न", en: "Next question" }, end: { ne: "नतिजा हेर", en: "See the result" }, again: { ne: "फेरि हेर", en: "Watch again" },
  score: { ne: (a, b) => `${b} मध्ये ${a} सही`, en: (a, b) => `${a} of ${b} right` },
};
const nepaliDigits = (text) => text.replace(/\d/g, (d) => "०१२३४५६७८९"[d]);
const count = (n) => (language === "ne" ? nepaliDigits(n.toLocaleString("en-IN")) : n.toLocaleString("en-US"));

let language = "ne";
let playing = false;
let over = false;
const words = await get("words.json", "json");
const film = $("film");
// The sound may start only in a tap, so the film is opened silently first and again with sound.
let lesson = await open(null);
function open(audio) {
  const canvas = $("picture").cloneNode();
  $("picture").replaceWith(canvas);
  return openLesson({ place: `./lessons/${name}`, canvas, layer: $("words"), audio, language, onEnd: finish });
}
const show = () => { film.classList.toggle("playing", playing); film.classList.toggle("asking", over); };
let audio = null;
async function pauseOrGoOn() {
  if (over) return;
  if (!audio) { audio = new AudioContext(); lesson.stop(); lesson = await open(audio); window.lesson = lesson; }
  playing = !playing;
  if (playing) lesson.play(); else lesson.pause();
  show();
}
function finish() { over = true; playing = false; show(); ask(0, 0); }
function replay() { over = false; playing = true; $("ask").hidden = true; show(); lesson.play(); }
(function tell() { $("line").firstElementChild.style.transform = `scaleX(${Math.min(1, playing || over ? lesson.at() / lesson.seconds : 0)})`; requestAnimationFrame(tell); })();

const button = (text, press, kind = "") => { const one = document.createElement("button"); one.type = "button"; one.className = kind; one.textContent = text; one.onclick = press; return one; };
const said = (tag, text) => { const one = document.createElement(tag); one.textContent = text; return one; };
let again = () => {};
function ask(n, right) {
  again = () => ask(n, right);
  const box = $("ask");
  box.hidden = false;
  const all = words.questions.length;
  if (n === all) {
    box.replaceChildren(said("h2", SAY.score[language](count(right), count(all))), button(SAY.again[language], replay, "next"));
    return;
  }
  const question = words.questions[n];
  const answers = question.answers.map((answer) => button(answer[language], (event) => {
    answers.forEach((one, i) => { one.disabled = true; if (question.answers[i].right) one.className = "right"; });
    if (!answer.right) event.currentTarget.className = "wrong";
    again = () => ask(n, right); // a change of language asks it again
    const next = button(SAY[n + 1 < all ? "next" : "end"][language], () => ask(n + 1, right + (answer.right ? 1 : 0)), "next");
    box.append(said("p", SAY[answer.right ? "right" : "wrong"][language]), next);
    next.focus({ preventScroll: true });
  }));
  box.replaceChildren(said("small", `${SAY.question[language]} ${count(n + 1)} / ${count(all)}`), said("h2", question[language]), ...answers);
}

function speak() {
  document.documentElement.lang = language;
  $("title").textContent = words.title[language];
  $("subject").textContent = SAY.subject[words.subject]?.[language] || words.subject;
  $("language").textContent = language === "ne" ? "English" : "नेपाली";
  if (over) again();
  lesson.speak(language);
}
$("language").onclick = () => { language = language === "ne" ? "en" : "ne"; speak(); };
$("touch").onclick = pauseOrGoOn;
addEventListener("keydown", (event) => { if (event.code === "Space" && event.target === document.body) { event.preventDefault(); pauseOrGoOn(); } });
document.addEventListener("visibilitychange", () => { if (document.hidden && playing) pauseOrGoOn(); });
speak();
window.lesson = lesson;
window.finish = finish; // for tools/pictures.mjs
