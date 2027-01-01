/** Praavyo Desk: three posts a day under Praavyo's own name, a day on the Wall and then in Learn. */
let mockSaved = null;
jest.mock("@/lib/khoj/words", () => ({ khojCard: jest.fn(async () => null), khojFeed: jest.fn(async () => ({ me: { words: 0, level: "" }, list: [] })) }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db/models/Desk", () => {
  class Desk {
    constructor(data) { Object.assign(this, { on: false, posts: [], readyAdded: [] }, data); }
    toObject() { return JSON.parse(JSON.stringify(this)); }
    set(data) { Object.assign(this, data); }
    async save() { mockSaved = this.toObject(); }
    static findById() {
      const found = mockSaved && new Desk(JSON.parse(JSON.stringify(mockSaved)));
      return Object.assign(Promise.resolve(found), { lean: async () => mockSaved });
    }
  }
  return { __esModule: true, default: Desk };
});
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));

jest.mock("next-auth", () => ({ getServerSession: jest.fn(async () => ({ user: { role: "STUDENT" } })) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@/lib/students/mySchool", () => ({ wallCard: jest.fn(async () => null) }));
jest.mock("@/components/student/SchoolWallFeed", () => ({ __esModule: true, default: () => "the wall" }));
jest.mock("@/lib/client/useAnswer", () => ({ __esModule: true, default: () => ({ answer: { data: { posts: [["p1", "Eight giants"], ["p2", "A flag"]].map(([id, title]) => ({ id, title, column: "Know Nepal", day: "2026-12-30", isToday: true, en: "Nepal has eight.", ne: "", task: { en: "", ne: "" }, answer: null })) } } }) }));

import fs from "fs";
import path from "path";
import StudentSchoolWallPage from "@/app/student/school-wall/page";
import { DeskRow, DeskSwitch } from "@/components/admin/DeskManager";
import DeskCard from "@/components/desk/DeskCard";
import DeskFeed from "@/components/desk/DeskFeed";
import DeskItem from "@/components/desk/DeskItem";
import LessonQuestion from "@/components/desk/LessonQuestion";
import DeskReels from "@/components/desk/DeskReels";
import { changeDesk, deskForAdmin } from "@/lib/admin/desk";
import { deskIdea, deskLessons, deskLibrary, deskPosts } from "@/lib/desk/desk";
import { DESK_COLUMNS, DESK_LOOKS, arrange, library, mixed, move, onWall, withHours } from "@/lib/desk/deskPlan";
import { READY_FILMS, READY_LESSONS } from "@/lib/desk/readyFilms";
import { READY_POSTS } from "@/lib/desk/readyPosts";
import { READY_QUOTES } from "@/lib/desk/readyQuotes";
import { READY_SCENES } from "@/lib/desk/readyScenes";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

const TODAY = "2026-12-30";
const NOON = `${TODAY}T12`;
/** `when`: "2026-12-30T07", or nothing for a post that waits. The first letters of the id say its kind. */
const post = (id, when = "", patch) => ({ id, kind: { q: "poster", f: "video", l: "lesson" }[id[0]] || "post", day: when.slice(0, 10), hour: when ? Number(when.slice(11)) : null, column: "Riddle Time", title: `Title ${id}`, en: `Text ${id}`, ne: "", task: { en: "", ne: "" }, answer: { en: "", ne: "" }, ...patch });
const times = (posts) => posts.map(({ id, day, hour }) => (day ? `${id} ${day.slice(5)} ${hour}` : id));
const ids = (posts) => posts.map(({ id }) => id).join(" ");

beforeEach(() => { mockSaved = null; jest.useFakeTimers({ now: new Date("2026-12-30T06:15:00Z"), doNotFake: ["nextTick", "setImmediate"] }); });
afterEach(() => jest.useRealTimers());

describe("the times", () => {
  it("are three a day, each with its own kind, over the new year", () => {
    const posts = ["p1", "p2", "q1", "q2", "l1", "l2"].map((id) => post(id));
    expect(times(arrange(posts, "2026-12-30T19", true))).toEqual(["q1 12-31 7", "l1 12-31 13", "p1 12-31 18", "q2 01-01 7", "l2 01-01 13", "p2 01-01 18"]);
  });

  it("begin with the next one, never with one that has passed", () => {
    expect(times(arrange([post("q1"), post("p1")], NOON, true))).toEqual(["q1 12-30 13", "p1 12-30 18"]);
    expect(times(arrange([post("l1")], `${TODAY}T13`, true))).toEqual(["l1 12-30 18"]);
  });

  it("are never empty while anything waits: the kind with the most left goes instead", () => {
    const posts = ["p1", "p2", "p3", "q1"].map((id) => post(id));
    expect(times(arrange(posts, `${TODAY}T01`, true))).toEqual(["q1 12-30 7", "p1 12-30 13", "p2 12-30 18", "p3 12-31 7"]);
  });

  it("stay as they are for what is out, and wait while the desk is off", () => {
    const off = arrange([post("p1", "2026-12-20T18"), post("p2", "2026-12-31T18")], NOON, false);
    expect(times(off)).toEqual(["p1 12-20 18", "p2"]);
    expect(times(arrange(off, "2027-02-01T08", true))).toEqual(["p1 12-20 18", "p2 02-01 13"]);
  });

  it("are given to posts saved with only a day, in turn", () => {
    const old = ["p1", "q1", "p2", "l1", "p3"].map((id) => post(id, "", { day: TODAY, hour: undefined }));
    expect(times(withHours(old))).toEqual(["p1 12-30 7", "q1 12-30 7", "p2 12-30 13", "l1 12-30 13", "p3 12-30 18"]);
  });

  it("move only among the waiting posts of one card", () => {
    const posts = [post("p0", `${TODAY}T07`), post("q1"), ...["p1", "p2", "p3"].map((id) => post(id))];
    const after = (id, to) => ids(move(posts, id, to, NOON).filter(({ kind }) => kind === "post"));
    expect([after("p3", "next"), after("p2", "up"), after("p1", "down"), after("p1", "up"), after("p3", "down"), after("p0", "down")])
      .toEqual(["p0 p3 p1 p2", "p0 p2 p1 p3", "p0 p2 p1 p3", "p0 p1 p2 p3", "p0 p1 p2 p3", "p0 p1 p2 p3"]);
  });
});

describe("what readers see", () => {
  const riddle = post("a", "2026-12-29T18", { answer: { en: "A map", ne: "नक्सा" } });
  const kept = (desk, now, film) => Object.values(library(desk, now, film)).map(ids);

  it("is on the Wall for 24 hours, the oldest first, and after that in Learn for good", () => {
    const desk = { on: true, posts: [post("q1", `${TODAY}T07`), riddle, post("l1", `${TODAY}T13`, { film: "moon" })] };
    const see = (now) => [ids(onWall(desk, now)), ...kept(desk, now)];
    expect(see("2026-12-29T17")).toEqual(["", "", "", ""]);
    expect(see(NOON)).toEqual(["a q1", "", "", ""]);
    expect(see(`${TODAY}T17`)).toEqual(["a q1 l1", "", "", ""]);
    expect(see(`${TODAY}T18`)).toEqual(["q1 l1", "", "", "a"]);
    expect(see("2027-06-01T07")).toEqual(["", "l1", "q1", "a"]);
    // A lesson somebody shared opens in Learn at once.
    expect(kept(desk, `${TODAY}T17`, "moon")).toEqual(["l1", "", ""]);
  });

  it("can be in Learn before its turn on the Wall, without a date or an answer", () => {
    const riddles = { on: true, posts: [riddle, { ...riddle, id: "b", early: true, day: "2027-01-02" }, { ...riddle, id: "c", early: true, day: "" }] };
    expect(kept(riddles, NOON)).toEqual(["", "", "b c"]);
    expect(library(riddles, NOON).reply).toMatchObject([{ day: "", answer: null }, { day: "", answer: null }]);
    expect(ids(onWall(riddles, "2027-01-02T19"))).toBe("b");
    expect(kept(riddles, "2027-01-02T19")).toEqual(["", "", "b a c"]);
  });

  it("has an answer only the day after", () => {
    const desk = { on: true, posts: [riddle] };
    expect(JSON.stringify(onWall(desk, "2026-12-29T19"))).not.toContain("A map");
    expect(onWall(desk, "2026-12-29T19")).toMatchObject([{ isToday: true, answer: null }]);
    expect(onWall(desk, NOON)).toMatchObject([{ isToday: false, answer: { en: "A map" } }]);
  });

  it("leaves the Wall but not Learn while the desk is off", () => {
    expect(onWall({ on: false, posts: [riddle] }, NOON)).toEqual([]);
    expect(kept({ on: false, posts: [riddle] }, NOON)).toEqual(["", "", "a"]);
    expect([onWall(null, NOON), ...kept(null, NOON)]).toEqual([[], "", "", ""]);
  });

  it("has Praavyo Desk's name, and Write yours only for someone who can write", () => {
    const shown = { ...onWall({ on: true, posts: [{ ...riddle, ne: "नेपाली पाठ" }] }, NOON)[0], en: "*Curious* means" };
    const html = draw(<DeskCard post={shown} writeHref="/go" />);
    expect(words(html)).toBe("Praavyo Desk Riddle Time · Poush 14, 2083 नेपाली Title a Curious means Write yours Answer: A map");
    expect(linkTo(html, "Write yours")).toBe("/go");
    expect(actions(draw(<DeskCard post={shown} />))).toEqual(["नेपाली"]);
  });
});

describe("a signed-in student", () => {
  it("sees one card for each kind on the Wall, above the writing, with its newest post", async () => {
    const html = draw(await StudentSchoolWallPage());
    expect(words(html)).toBe("Search friends by name or ID ? Write something Students reply A flag New the wall");
    const posts = ["p1", "q1", "f1", "l1", "p2"].map((id) => post(id, `${TODAY}T07`));
    expect(words(draw(<DeskFeed posts={posts} student />))).toBe("Learn with video Title l1 New Motivation Title f1 New Students reply Title p2 New");
    expect(actions(draw(<DeskFeed posts={posts.slice(0, 2)} />))).toHaveLength(2);
  });

  it("has all that left the Wall in one feed in Learn, mixed, without tabs", () => {
    const old = ["p1", "p2", "p3", "q1", "q2", "l1"].map((id, index) => post(id, `2026-12-${20 - index}T07`, id === "l1" ? { film: "moon" } : {}));
    const all = library({ on: true, posts: old }, NOON);
    expect(ids(mixed(all))).toBe("l1 q1 p1 q2 p2 p3");
    const html = draw(<DeskReels library={all} />);
    expect(html).not.toContain('role="tab"');
    expect(html.match(/<li /g)).toHaveLength(6);
    // Only those near the one on the screen are drawn.
    expect(words(html)).toMatch(/Title l1.*Text q1.*Title p1/);
    expect(words(html)).not.toContain("q2");
    expect(words(draw(<DeskReels library={library(null, NOON)} />))).toBe("Nothing here yet");
  });
});

describe("Super Admin", () => {
  it("adds the ready posts once, turns the desk on, and a deleted one does not come back", async () => {
    expect(await deskForAdmin()).toMatchObject({ on: false, waiting: [], shown: [], readyCount: READY_POSTS.length });
    const added = await changeDesk({ action: "addReady" });
    expect(added).toMatchObject({ message: "45 posts added", desk: { on: false, readyCount: 0 } });
    const { desk } = await changeDesk({ action: "switch", on: true });
    expect([desk.shown.length, times(desk.waiting)[0], desk.waiting.at(-1).day]).toEqual([0, "ready-1 12-30 13", "2027-01-14"]);
    expect([await deskPosts(), await deskIdea("ready-1")]).toEqual([[], null]);
    jest.setSystemTime(new Date("2026-12-30T07:20:00Z")); // 13:05 in Nepal
    expect(await deskPosts()).toMatchObject([{ id: "ready-1", title: "Curious" }]);
    jest.setSystemTime(new Date("2027-01-05T07:20:00Z"));
    // Still open to write about from Learn.
    expect(await deskIdea("ready-1")).toMatchObject({ title: "Curious" });
    const after = (await changeDesk({ action: "remove", id: "ready-1" })).desk;
    expect([after.shown.some(({ id }) => id === "ready-1"), after.shown.length + after.waiting.length, after.readyCount]).toEqual([false, 44, 0]);
  });

  it("writes, changes and moves posts, and refuses an empty or unknown one", async () => {
    const write = (title, id) => changeDesk({ action: "save", id, post: { ...post("x"), title } });
    await write("One");
    const { desk } = await write("Two");
    expect(desk.waiting.map(({ title }) => title)).toEqual(["One", "Two"]);
    const two = desk.waiting[1].id;
    await changeDesk({ action: "move", id: two, to: "next" });
    expect((await write("Two again", two)).desk.waiting.map(({ title }) => title)).toEqual(["Two again", "One"]);
    await expect(write(" ")).rejects.toMatchObject({ status: 400 });
    await expect(write("Lost", "nobody")).rejects.toMatchObject({ status: 404 });
    await expect(changeDesk({ action: "constructor" })).rejects.toMatchObject({ status: 400 });
    await expect(changeDesk(null)).rejects.toMatchObject({ status: 400 });
  });

  it("sees whether it is on, the three times, and how long the posts last", () => {
    const see = (desk) => words(draw(<DeskSwitch desk={{ shown: [], waiting: [], ...desk }} />));
    expect(see({ on: true, waiting: [post("a", "2026-12-31T18")] })).toMatch(/^On 1 post left, until Poush 16, 2083 Motivation at 7 .* Turn off$/);
    expect(see({ on: false, waiting: [post("a")] })).toMatch(/^Off 1 post left Motivation at 7/);
    expect(see({ on: true })).toContain("No posts left. Add more to go on.");
    expect(words(draw(<DeskRow post={post("a", `${TODAY}T18`)} now options={[]} />))).toContain("Title a Today, evening · Riddle Time");
  });
});

describe("posters and videos", () => {
  const good = (id, words) => changeDesk({ action: "good", id, post: words });
  const kinds = (posts) => posts.map(({ kind, day }) => `${kind} ${day}`);

  it("wait for Super Admin's yes, and nobody sees them before", async () => {
    await changeDesk({ action: "switch", on: true });
    const { check } = await deskForAdmin();
    expect(check).toHaveLength(READY_QUOTES.length + READY_FILMS.length + READY_LESSONS.length);
    expect(await deskPosts()).toEqual([]);
  });

  it("take the next free time, and never ask for writing", async () => {
    await changeDesk({ action: "addReady" });
    await changeDesk({ action: "switch", on: true });
    expect((await good("quote-3")).message).toBe("Good. It comes out tomorrow, in the morning");
    expect((await good("quote-1", { en: "My words", ne: "", look: "river" })).message).toBe("Good. It comes out in 2 days, in the morning");
    const { desk, message } = await good("lesson-moon");
    expect(message).toBe("Good. It comes out today, in the afternoon");
    expect(desk.waiting.find(({ id }) => id === "quote-1")).toMatchObject({ day: "2027-01-01", hour: 7, en: "My words", look: "river" });
    jest.setSystemTime(new Date("2026-12-31T06:15:00Z"));
    const seen = await deskPosts();
    expect(seen.map(({ kind }) => kind)).toEqual(["lesson", "post", "poster"]);
    expect(await deskIdea("quote-3")).toBe(null);
    expect(seen.filter((one) => actions(draw(<DeskItem post={one} writeHref="/go" />)).includes("Write yours")).map(({ kind }) => kind)).toEqual(["post"]);
    await expect(good("quote-3")).rejects.toMatchObject({ status: 409 });
  });

  it("go back to be checked when they are taken back, and moving one leaves the posts alone", async () => {
    await changeDesk({ action: "addReady" });
    for (const id of ["quote-1", "quote-2"]) await good(id);
    const { desk } = await changeDesk({ action: "move", id: "quote-2", to: "up" });
    expect(desk.waiting.filter(({ kind }) => kind === "poster").map(({ id }) => id)).toEqual(["quote-2", "quote-1"]);
    expect(desk.waiting.filter(({ kind }) => kind !== "poster")).toHaveLength(READY_POSTS.length);
    const back = await changeDesk({ action: "remove", id: "quote-1" });
    expect([back.message, back.desk.check.some(({ id }) => id === "quote-1")]).toEqual(["Taken back to To check", true]);
  });

  it("can be written by Super Admin, but not without words or a picture", async () => {
    const write = (patch) => changeDesk({ action: "save", post: { kind: "poster", en: "Go on.", ne: "", look: "road", ...patch } });
    expect((await write()).message).toBe("Poster added");
    for (const patch of [{ en: " " }, { look: "constructor" }, { en: "a".repeat(121) }]) await expect(write(patch)).rejects.toMatchObject({ status: 400 });
  });

  it("are all complete: every quote has a picture, every film its few files", () => {
    expect(READY_QUOTES.filter(({ look, en, ne }) => !Object.hasOwn(DESK_LOOKS, look) || !en || !ne)).toEqual([]);
    const place = path.join(process.cwd(), "public/desk-films");
    const drawn = [...READY_FILMS, ...READY_LESSONS].filter(({ in3d }) => !in3d);
    const sizes = ["engine/motion.js", "engine/sound.js", "engine/record.js", "engine/mp4.js", "engine/lesson.js", "engine/music.js", ...drawn.flatMap(({ film }) => ["film.js", "sound.js", "words.json", "cover.webp"].map((file) => `films/${film}/${file}`))].map((file) => fs.statSync(path.join(place, file)).size);
    // Code, never a video file.
    expect(Math.max(...sizes)).toBeLessThan(100000);
    expect(fs.readdirSync(path.join(place, "films")).sort()).toEqual([...READY_FILMS, ...READY_LESSONS].map(({ film }) => film).sort());
  });

  it("show a quote's own moving picture, first in the list, with a still until it moves", async () => {
    const { check } = await deskForAdmin();
    const names = Object.keys(READY_SCENES);
    expect(check.slice(0, names.length).map(({ id, look }) => [id, look])).toEqual(names.map((name) => [name, name]));
    const { desk } = await good("quote-13");
    expect([...desk.shown, ...desk.waiting].find(({ id }) => id === "quote-13")).toMatchObject({ look: "quote-13" });
    expect(draw(<DeskFeed posts={[check[0]]} />)).toContain("/desk-films/posters/quote-1/still.webp");

    const place = path.join(process.cwd(), "public/desk-films/posters");
    expect(fs.readdirSync(place).sort()).toEqual([...names].sort());
    for (const name of names) {
      const folder = path.join(place, name);
      const saved = fs.readFileSync(path.join(folder, "ready.json"), "utf8");
      const needed = ["ready.json", "scene.js", "still.webp", ...[...saved.matchAll(/"picture":(\d+)/g)].map(([, number]) => `${number}.webp`)];
      expect(fs.readdirSync(folder).sort()).toEqual(needed.sort());
      expect(needed.reduce((sum, file) => sum + fs.statSync(path.join(folder, file)).size, 0)).toBeLessThan(250000);
    }
  });
});

describe("lessons", () => {
  const good = (id) => changeDesk({ action: "good", id });

  it("come out one by one, and stay for ever", async () => {
    await changeDesk({ action: "switch", on: true });
    for (const { film } of READY_LESSONS) await good(`lesson-${film}`);
    expect(await deskLessons()).toEqual([]);
    jest.setSystemTime(new Date("2027-03-01T06:15:00Z"));
    await changeDesk({ action: "switch", on: false });
    expect(await deskPosts()).toEqual([]);
    const all = READY_LESSONS.map(({ film }) => film).sort();
    expect((await deskLessons()).map(({ film }) => film).sort()).toEqual(all);
    expect((await deskLibrary()).learn.map(({ film }) => film).sort()).toEqual(all);
    await expect(changeDesk({ action: "save", id: "lesson-moon", post: { en: "x" } })).rejects.toMatchObject({ status: 400 });
    expect((await changeDesk({ action: "remove", id: "lesson-moon" })).message).toBe("Taken back to To check");
    expect(await deskLessons()).toHaveLength(READY_LESSONS.length - 1);
  });

  it("in 3D have their code, shapes and one small voice for every line, never a video", () => {
    const place = path.join(process.cwd(), "public/desk-films");
    for (const file of ["play.js", "three.js", "blob.js", "kit.js", "sound.js", "three-LICENSE.txt"]) expect(fs.existsSync(path.join(place, "engine3d", file))).toBe(true);
    const in3d = READY_LESSONS.filter((lesson) => lesson.in3d);
    expect(in3d.length).toBeGreaterThan(0);
    for (const { film } of in3d) {
      const folder = path.join(place, "films", film);
      const { says } = JSON.parse(fs.readFileSync(path.join(folder, "words.json"), "utf8"));
      const files = [...["cover.webp", "film.js", "lengths.json", "shapes.bin", "voice-credit.txt", "words.json"], ...says.map(({ id }) => `voice/${id}.m4a`)];
      expect(fs.readdirSync(folder, { recursive: true }).map((file) => String(file).replaceAll("\\", "/")).filter((file) => file !== "voice").sort()).toEqual([...files].sort());
      expect(files.reduce((sum, file) => sum + fs.statSync(path.join(folder, file)).size, 0)).toBeLessThan(1500000);
    }
  });

  it("stand one on a screen, with only a Share button, the shared one first", () => {
    const lessons = READY_LESSONS.map(({ film, subject, title, ne }) => ({ id: film, kind: "lesson", film, column: subject, title, ne }));
    const html = draw(<DeskReels library={{ learn: lessons, motivation: [], reply: [] }} first="moon" />);
    expect(html.match(/films\/([a-z]+)\/cover\.webp/g)[0]).toContain("moon");
    expect(words(html).match(/Share/g)).toHaveLength(3);
    expect(words(html)).not.toMatch(/Like|Comment|Repost|Download/);
  });

  it("have complete questions in both languages, and none stops the film", () => {
    expect([...new Set(READY_LESSONS.map(({ subject }) => subject))].sort()).toEqual(["History", "Maths", "Science"]);
    for (const { film, questions } of READY_LESSONS) {
      const place = path.join(process.cwd(), "public/desk-films/films", film);
      const saved = JSON.parse(fs.readFileSync(path.join(place, "words.json"), "utf8"));
      const { says } = saved.lesson || saved;
      expect(questions.length).toBeGreaterThan(1);
      expect(questions.filter((question) => "at" in question)).toEqual([]);
      const texts = [...says, ...questions.flatMap(({ ask, choices, why }) => [ask, ...choices, why])];
      expect(texts.filter(({ en, ne }) => !en || !/[\u0900-\u097f]/.test(ne))).toEqual([]);
      expect(questions.filter(({ choices, right }) => !choices[right])).toEqual([]);
    }
    expect(actions(draw(<LessonQuestion question={READY_LESSONS[0].questions[0]} />))).toHaveLength(3);
  });
});

describe("the ready posts", () => {
  it("are the ones in docs/praavyo-desk (node scripts/maintenance/desk-posts.mjs)", () => {
    const folder = path.join(process.cwd(), "../../docs/praavyo-desk");
    const heads = fs.readdirSync(folder).filter((name) => /^posts-/.test(name)).flatMap((name) => fs.readFileSync(path.join(folder, name), "utf8").match(/^## Day .*$/gm).map((head) => head.trim()));
    expect(READY_POSTS.map(({ ready, column, title }) => `## Day ${ready} | ${column} | ${title}`).sort()).toEqual(heads.sort());
    expect(READY_POSTS.filter(({ column }) => !DESK_COLUMNS.includes(column))).toEqual([]);
  });
});
