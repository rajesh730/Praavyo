// Copies a finished film into Praavyo: its code and a cover, never a video file.
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { OUTPUT, STUDIO } from "./browser.mjs";

const APP = join(STUDIO, "../apps/pravyo");
const FILMS = join(APP, "public/desk-films");
/** What a browser needs to play a film and to make its video file. */
const ENGINE = ["motion.js", "sound.js", "record.js", "mp4.js", "land.js", "paint.js", "lesson.js", "music.js"];

export async function putInPraavyo(name, cover) {
  if (!existsSync(APP)) throw new Error("Praavyo is not beside this folder");
  const place = join(FILMS, "films", name);
  await mkdir(join(FILMS, "engine"), { recursive: true });
  await mkdir(place, { recursive: true });
  for (const file of ENGINE) await cp(join(STUDIO, "engine", file), join(FILMS, "engine", file));
  for (const file of ["film.js", "sound.js", "words.json"]) await cp(join(STUDIO, "films", name, file), join(place, file));
  await cp(cover, join(place, "cover.webp"));
  await writeList();
  return `${name} is in Praavyo. Commit and push to put it on the site.`;
}

/** The list of films the app reads: those made here, and the 3D lessons made in lesson-3d. */
export async function writeList() {
  const list = await Promise.all((await readdir(join(FILMS, "films"))).sort().map(async (film) => {
    const words = JSON.parse(await readFile(join(FILMS, "films", film, "words.json"), "utf8"));
    if (words.says) {
      const questions = words.questions.map(({ en, ne, answers, why }) => ({ ask: { en, ne }, choices: answers.map((one) => ({ en: one.en, ne: one.ne })), right: answers.findIndex(({ right }) => right), why }));
      return { film, title: words.title.en, ne: words.title.ne, in3d: true, subject: words.subject, questions };
    }
    const { big, small, lesson } = words;
    return { film, title: big.join(" "), ne: small.join(" "), ...(lesson && { subject: lesson.subject, questions: lesson.questions }) };
  }));
  const lines = (films) => films.map((one) => `  ${JSON.stringify(one)},`).join("\n");
  await writeFile(join(APP, "lib/desk/readyFilms.js"), `// Made by "node desk-studio/make.mjs <film> app". One line for each film in public/desk-films/films.\n\n/** Quotes as films. */\nexport const READY_FILMS = [\n${lines(list.filter(({ subject }) => !subject))}\n];\n\n/** Lessons. The questions come after the film. \`right\`: the place of the right choice. \`in3d\`: made in lesson-3d. */\nexport const READY_LESSONS = [\n${lines(list.filter(({ subject }) => subject))}\n];\n`);
}

/** Copies posters into Praavyo: the drawing, the pictures the studio worked out for it, and a still. */
export async function putPostersInPraavyo(made) {
  if (!existsSync(APP)) throw new Error("Praavyo is not beside this folder");
  await mkdir(join(FILMS, "engine"), { recursive: true });
  for (const file of ["motion.js", "land.js", "paint.js"]) await cp(join(STUDIO, "engine", file), join(FILMS, "engine", file));
  for (const [name, { files }] of made) {
    const place = join(FILMS, "posters", name);
    await mkdir(place, { recursive: true });
    await writeFile(join(place, "scene.js"), (await readFile(join(STUDIO, "posters", `${name}.js`), "utf8")).replaceAll('"../engine/', '"../../engine/'));
    await cp(join(OUTPUT, `${name}.json`), join(place, "ready.json"));
    await cp(join(OUTPUT, `${name}.still.webp`), join(place, "still.webp"));
    for (const [i, file] of files.entries()) await cp(join(OUTPUT, file), join(place, `${i}.webp`));
  }
  const scenes = Object.fromEntries(made.map(([name, { title }]) => [name, title]).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })));
  await writeFile(join(APP, "lib/desk/readyScenes.js"), `// Made by "node desk-studio/make.mjs posters app". The moving pictures in public/desk-films/posters, each with its name.\nexport const READY_SCENES = ${JSON.stringify(scenes, null, 2)};\n`);
  return `${made.length} posters are in Praavyo.`;
}
