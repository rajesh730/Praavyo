// node lesson-3d/tools/app.mjs heart   copies a finished lesson into Praavyo: code, shapes, a small voice and a cover. Never a video.
import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { runInBrowser } from "./browser.mjs";
import { HOME } from "./server.mjs";
const [name] = process.argv.slice(2);
const from = join(HOME, "lessons", name);
const films = join(HOME, "..", "apps", "pravyo", "public", "desk-films");
const place = join(films, "films", name);
const engine = join(films, "engine3d");
await runInBrowser(`cover("${name}")`, { minutes: 1 });
await rm(place, { recursive: true, force: true });
await mkdir(join(place, "voice"), { recursive: true });
await mkdir(engine, { recursive: true });
for (const file of ["three.js", "three-LICENSE.txt", "blob.js", "kit.js", "sound.js", "play.js"]) await cp(join(HOME, "engine", file), join(engine, file));
await writeFile(join(place, "film.js"), (await readFile(join(from, "film.js"), "utf8")).replaceAll('"../../engine/', '"../../engine3d/'));
for (const file of ["words.json", "lengths.json", "shapes.bin", "voice-credit.txt"]) await cp(join(from, file), join(place, file));
for (const file of (await readdir(join(from, "voice"))).filter((one) => one.endsWith(".m4a"))) await cp(join(from, "voice", file), join(place, "voice", file));
await cp(join(HOME, "output", `${name}-cover.webp`), join(place, "cover.webp"));
// The list the app reads is written by desk-studio, for both kinds of film.
spawnSync(process.execPath, [join(HOME, "..", "desk-studio", "make.mjs"), "list"], { stdio: "inherit" });
