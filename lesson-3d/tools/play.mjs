// node lesson-3d/tools/play.mjs heart   plays the lesson once, start to end, as a viewer does, and measures it
import { runInBrowser } from "./browser.mjs";
const [name] = process.argv.slice(2);
console.log(await runInBrowser(`(async () => {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  while (!window.lesson) await wait(50);
  const faults = []; addEventListener("error", (e) => faults.push(e.message)); addEventListener("unhandledrejection", (e) => faults.push(String(e.reason)));
  const ask = document.getElementById("ask"); const began = performance.now(); let frames = 0; let slow = 0; let last = began; let early = false; let askedAt = 0; const lines = new Set();
  const count = (now) => { frames += 1; if (now - last > 50) slow += 1; last = now; requestAnimationFrame(count); }; requestAnimationFrame(count);
  document.getElementById("touch").click();
  while (performance.now() - began < 45000) { await wait(100); const text = document.getElementById("words").textContent; if (text) lines.add(text); if (!ask.hidden) { askedAt = (performance.now() - began) / 1000; break; } }
  const played = (performance.now() - began) / 1000;
  document.querySelectorAll("#ask button")[1].click(); document.querySelector("#ask .next").click(); document.querySelectorAll("#ask button")[1].click(); document.querySelector("#ask .next").click();
  const score = ask.innerText.replace(/\\n+/g, " | ");
  document.querySelector("#ask .next").click(); await wait(1500);
  const again = ask.hidden && document.getElementById("film").classList.contains("playing");
  document.getElementById("touch").click(); await wait(300);
  return { filmSeconds: lesson.times.seconds, questionsCameAt: askedAt, linesShown: lines.size, perSecond: Math.round(frames / played), slowPictures: slow, score, playsAgain: again, pauses: !document.getElementById("film").classList.contains("playing"), faults };
})()`, { page: `index.html?lesson=${name}`, minutes: 1.2 }));
