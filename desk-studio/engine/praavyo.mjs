// Copies a finished film into Praavyo: its code and a cover, never a video file.
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { STUDIO } from "./browser.mjs";

const APP = join(STUDIO, "../apps/pravyo");
const FILMS = join(APP, "public/desk-films");
/** What a browser needs to play a film and to make its video file. */
const ENGINE = ["motion.js", "sound.js", "record.js", "mp4.js"];

export async function putInPraavyo(name, cover) {
  if (!existsSync(APP)) throw new Error("Praavyo is not beside this folder");
  const place = join(FILMS, "films", name);
  await mkdir(join(FILMS, "engine"), { recursive: true });
  await mkdir(place, { recursive: true });
  for (const file of ENGINE) await cp(join(STUDIO, "engine", file), join(FILMS, "engine", file));
  for (const file of ["film.js", "sound.js", "words.json"]) await cp(join(STUDIO, "films", name, file), join(place, file));
  await cp(cover, join(place, "cover.webp"));

  const list = await Promise.all((await readdir(join(FILMS, "films"))).sort().map(async (film) => {
    const { big, small } = JSON.parse(await readFile(join(FILMS, "films", film, "words.json"), "utf8"));
    return { film, title: big.join(" "), ne: small.join(" ") };
  }));
  await writeFile(join(APP, "lib/desk/readyFilms.js"), `// Made by "node desk-studio/make.mjs <film> app". One line for each film in public/desk-films/films.\nexport const READY_FILMS = [\n${list.map((one) => `  ${JSON.stringify(one)},`).join("\n")}\n];\n`);
  return `${name} is in Praavyo. Commit and push to put it on the site.`;
}
