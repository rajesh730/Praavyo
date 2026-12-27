// node lesson-3d/tools/shapes.mjs heart   works out a lesson's shapes once, into its shapes.bin
import { rename } from "node:fs/promises";
import { join } from "node:path";
import { runInBrowser } from "./browser.mjs";
import { HOME } from "./server.mjs";
const [name] = process.argv.slice(2);
console.log(await runInBrowser(`shapes("${name}")`, { minutes: 1.5 }));
await rename(join(HOME, "output", "shapes.bin"), join(HOME, "lessons", name, "shapes.bin"));
