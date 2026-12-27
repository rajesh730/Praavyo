// node lesson-3d/tools/listen.mjs heart   measures the lesson's sound
import { runInBrowser } from "./browser.mjs";
const [name] = process.argv.slice(2);
console.log(await runInBrowser(`listen("${name}")`, { page: "listen.html", minutes: 1 }));
