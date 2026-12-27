// node lesson-3d/tools/pictures.mjs heart [wide] [high]   the player itself, in output/player-*.png
import { join } from "node:path";
import { runInBrowser } from "./browser.mjs";
import { HOME } from "./server.mjs";
const [name, wide = 360, high = 740] = process.argv.slice(2);
const wait = "new Promise((done) => setTimeout(done, 500))";
const steps = [["start", "1"], ["fist", "lesson.look(lesson.times.cue.fist.to - 0.4)"], ["right", "lesson.look(lesson.times.cue.right.to - 0.4)"], ["lungs", "lesson.look(lesson.times.cue.lungs.to)"], ["left", "lesson.look(lesson.times.cue.left.to)"], ["body", "lesson.look(lesson.times.cue.body.to)"],
  ["ask", "finish()"], ["wrong", "document.querySelector('#ask button').click()"], ["ask2", "document.querySelector('#ask .next').click()"], ["right2", "document.querySelectorAll('#ask button')[1].click()"], ["score", "document.querySelector('#ask .next').click()"], ["english", "document.getElementById('language').click()"]];
console.log(await runInBrowser("new Promise((done) => { const look = () => window.lesson ? done(innerWidth + ' ' + document.documentElement.scrollWidth) : setTimeout(look, 50); look(); })", {
  page: `index.html?lesson=${name}`, wide: Number(wide), high: Number(high), minutes: 1.3,
  shots: steps.map(([file, run]) => ({ run: `${run}; ${wait}`, file: join(HOME, "output", `player-${file}.png`) })),
}));
