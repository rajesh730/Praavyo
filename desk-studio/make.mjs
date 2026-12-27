// The studio's one command. See README.md.
import { existsSync, readdirSync } from "node:fs";
import { putInPraavyo, putPostersInPraavyo, writeList } from "./engine/praavyo.mjs";
import { join } from "node:path";
import { OUTPUT, STUDIO, runInBrowser } from "./engine/browser.mjs";

const [name, what = "video", list] = process.argv.slice(2);

if (name === "list") {
  // node desk-studio/make.mjs list   writes the app's list of films again
  await writeList();
  process.exit();
}
if (name === "posters") {
  // node desk-studio/make.mjs posters app            all of them into Praavyo
  // node desk-studio/make.mjs posters quote-1 0,5,9  one, at those seconds
  const all = readdirSync(join(STUDIO, "posters")).map((file) => file.replace(".js", ""));
  if (what === "app") {
    const made = [];
    // Three at a time, so that the computer stays usable.
    for (let i = 0; i < all.length; i += 3) made.push(...await Promise.all(all.slice(i, i + 3).map(async (one) => [one, await runInBrowser(`bakePoster("${one}")`)])));
    console.log(await putPostersInPraavyo(made));
  } else if (all.includes(what)) {
    await runInBrowser(`poster("${what}", ${JSON.stringify((list || "0,3,6,9").split(",").map(Number))}, "${what}.png")`);
    console.log(join(OUTPUT, `${what}.png`));
  } else console.log(`Posters: ${all.join(", ")}`);
  process.exit();
}
const films = readdirSync(join(STUDIO, "films"));
const JOBS = {
  video: () => [`film("${name}", 1, 30, "${name}.mp4")`, `${name}.mp4`],
  draft: () => [`film("${name}", 0.5, 30, "${name}-draft.mp4")`, `${name}-draft.mp4`],
  stills: () => [`stills("${name}", ${JSON.stringify((list || "0,2,4,6,8,10,12,14").split(",").map(Number))}, 0.33, "${name}-stills.png")`, `${name}-stills.png`],
  check: () => [`check("${list || `${name}.mp4`}", "${name}", [0, 1, 2, 2.6, 3.3, 3.5, 4.5, 5.4, 5.6, 6, 6.6, 7.5, 9, 10, 10.6, 11, 11.5, 12, 13, 14, 15.9], "${name}-check.png")`, `${name}-check.png`],
  app: () => [`cover("${name}", 15.9, "${name}-cover.webp")`, `${name}-cover.webp`],
  picture: () => [`stills("${name}", [${Number(list) || 0}], 1, "${name}.png")`, `${name}.png`],
};

if (!films.includes(name) || !Object.hasOwn(JOBS, what)) {
  console.log(`node desk-studio/make.mjs <film> [${Object.keys(JOBS).join(" | ")}]\nFilms: ${films.join(", ")}`);
  process.exit(1);
}
const started = Date.now();
const [job, file] = JOBS[what]();
const report = await runInBrowser(job);
if (!existsSync(join(OUTPUT, file))) throw new Error("Nothing was saved");
if (what === "app") console.log(await putInPraavyo(name, join(OUTPUT, file)));
else console.log(report, `\n${join(OUTPUT, file)} (${Math.round((Date.now() - started) / 1000)} s)`);
