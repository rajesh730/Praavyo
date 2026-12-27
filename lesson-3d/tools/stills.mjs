// node lesson-3d/tools/stills.mjs heart [1,5.5,12]   pictures of those seconds, side by side, in output/
import { runInBrowser } from "./browser.mjs";
const [name, list = ""] = process.argv.slice(2);
console.log(await runInBrowser(`stills("${name}", ${JSON.stringify(list.split(",").filter(Boolean).map(Number))})`, { minutes: 1.5 }));
