/** Praavyo Desk: one post a day under Praavyo's own name, run by Super Admin. */
let mockSaved = null;
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db/models/Desk", () => {
  class Desk {
    constructor(data) { Object.assign(this, { on: false, perDay: 1, posts: [], readyAdded: [] }, data); }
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
jest.mock("@/components/student/SchoolWallFeed", () => ({ __esModule: true, default: () => "the wall" }));
jest.mock("@/lib/client/useAnswer", () => ({ __esModule: true, default: () => ({ answer: { data: { posts: [["p1", "Eight giants"], ["p2", "A flag"]].map(([id, title]) => ({ id, title, column: "Know Nepal", day: "2026-12-30", isToday: true, en: "Nepal has eight.", ne: "", task: { en: "", ne: "" }, answer: null })) } } }) }));

import fs from "fs";
import path from "path";
import StudentSchoolWallPage from "@/app/student/school-wall/page";
import { DeskRow, DeskSwitch } from "@/components/admin/DeskManager";
import DeskCard from "@/components/desk/DeskCard";
import { changeDesk, deskForAdmin } from "@/lib/admin/desk";
import { deskIdea, deskPosts } from "@/lib/desk/desk";
import { DESK_COLUMNS, addDays, arrange, move, readersSee } from "@/lib/desk/deskPlan";
import { READY_POSTS } from "@/lib/desk/readyPosts";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

const TODAY = "2026-12-30";
const post = (id, day = "", patch) => ({ id, day, column: "Riddle Time", title: `Title ${id}`, en: `Text ${id}`, ne: "", task: { en: "", ne: "" }, answer: { en: "", ne: "" }, ...patch });
const days = (posts) => posts.map(({ id, day }) => `${id} ${day}`.trim());

beforeEach(() => { mockSaved = null; jest.useFakeTimers({ now: new Date("2026-12-30T06:15:00Z"), doNotFake: ["nextTick", "setImmediate"] }); });
afterEach(() => jest.useRealTimers());

describe("the days", () => {
  it("follow one another over the new year, and start today when nothing stands today", () => {
    expect(days(arrange([post("a"), post("b"), post("c")], TODAY, true))).toEqual(["a 2026-12-30", "b 2026-12-31", "c 2027-01-01"]);
    expect(days(arrange([post("a", TODAY), post("b")], TODAY, true))).toEqual(["a 2026-12-30", "b 2026-12-31"]);
  });

  it("carry up to three posts, and fill today first when more are wanted", () => {
    const posts = [post("a", TODAY), post("b", "2026-12-31"), post("c", "2027-01-01"), post("d", "2027-01-02")];
    expect(days(arrange(posts, TODAY, true, 3))).toEqual(["a 2026-12-30", "b 2026-12-30", "c 2026-12-30", "d 2026-12-31"]);
    expect(days(arrange(arrange(posts, TODAY, true, 3), TODAY, true, 1)).at(-1)).toBe("d 2026-12-31");
  });

  it("wait while the desk is off, and go on from the day it is on again", () => {
    const off = arrange([post("a", "2026-12-20"), post("b", "2026-12-31")], TODAY, false);
    expect(days(off)).toEqual(["a 2026-12-20", "b"]);
    expect(days(arrange(off, "2027-02-01", true))).toEqual(["a 2026-12-20", "b 2027-02-01"]);
  });

  it("move only among the posts still to come", () => {
    const posts = [post("a", TODAY), post("b", "2026-12-31"), post("c", "2027-01-01"), post("d", "2027-01-02")];
    const ids = (id, to) => move(posts, id, to, TODAY).map((one) => one.id).join("");
    expect([ids("d", "next"), ids("c", "up"), ids("b", "down"), ids("b", "up"), ids("d", "down"), ids("a", "down")]).toEqual(["adbc", "acbd", "acbd", "abcd", "abcd", "abcd"]);
  });
});

describe("what readers see", () => {
  const riddle = post("a", "2026-12-29", { answer: { en: "A map", ne: "नक्सा" } });

  it("is the newest first, and an answer only the day after", () => {
    const desk = { on: true, posts: [riddle, post("b", TODAY)] };
    expect(readersSee(desk, "2026-12-29")).toMatchObject([{ id: "a", isToday: true, answer: null }]);
    expect(JSON.stringify(readersSee(desk, "2026-12-29"))).not.toContain("A map");
    expect(readersSee(desk, TODAY)).toMatchObject([{ id: "b", isToday: true }, { id: "a", isToday: false, answer: { en: "A map" } }]);
  });

  it("stays a week, then goes, and is nothing while the desk is off", () => {
    const posts = [riddle];
    expect(readersSee({ on: true, posts }, addDays("2026-12-29", 6))).toHaveLength(1);
    expect(readersSee({ on: true, posts }, addDays("2026-12-29", 7))).toEqual([]);
    expect(readersSee({ on: false, posts }, "2026-12-29")).toEqual([]);
    expect(readersSee(null, TODAY)).toEqual([]);
  });

  it("has Praavyo Desk's name, and Write yours only for someone who can write", () => {
    const shown = { ...readersSee({ on: true, posts: [{ ...riddle, ne: "नेपाली पाठ" }] }, TODAY)[0], en: "*Curious* means" };
    const html = draw(<DeskCard post={shown} writeHref="/go" />);
    expect(words(html)).toBe("Praavyo Desk Riddle Time · Poush 14, 2083 नेपाली Title a Curious means Write yours Answer: A map");
    expect(linkTo(html, "Write yours")).toBe("/go");
    expect(actions(draw(<DeskCard post={shown} />))).toEqual(["नेपाली"]);
  });
});

describe("a signed-in student", () => {
  it("sees it on the School Wall, above the writing, and can write about it", async () => {
    const html = draw(await StudentSchoolWallPage());
    expect(words(html)).toMatch(/^Praavyo Desk Know Nepal · Today Eight giants .*Write yours the wall$/);
    expect(linkTo(html, "Write yours")).toBe("/student/writing/new?desk=p1");
  });
});

describe("Super Admin", () => {
  it("adds the ready posts once, turns the desk on, and a deleted one does not come back", async () => {
    expect(await deskForAdmin()).toMatchObject({ on: false, waiting: [], shown: [], readyCount: READY_POSTS.length });
    const added = await changeDesk({ action: "addReady" });
    expect(added).toMatchObject({ message: "45 posts added", desk: { on: false, readyCount: 0 } });
    expect(await deskPosts()).toEqual([]);
    const { desk } = await changeDesk({ action: "switch", on: true });
    expect([desk.shown.length, desk.waiting.length, desk.waiting.at(-1).day]).toEqual([1, 44, "2027-02-12"]);
    const now = desk.shown[0].id;
    expect(await deskPosts()).toMatchObject([{ id: now, title: "Curious" }]);
    expect(await deskIdea(now)).toMatchObject({ title: "Curious" });
    expect(await deskIdea(desk.waiting[0].id)).toBe(null);
    const after = (await changeDesk({ action: "remove", id: now })).desk;
    expect([after.shown.length, after.waiting.length, after.readyCount]).toEqual([1, 43, 0]);
  });

  it("chooses how many posts a day", async () => {
    await changeDesk({ action: "addReady" });
    await changeDesk({ action: "switch", on: true });
    const { desk, message } = await changeDesk({ action: "pace", perDay: 3 });
    expect([message, desk.perDay, desk.shown.length, desk.waiting.length, desk.waiting.at(-1).day]).toEqual(["3 posts a day", 3, 3, 42, "2027-01-13"]);
    expect(await deskPosts()).toHaveLength(3);
    for (const perDay of [0, 4, 1.5, "3"]) await expect(changeDesk({ action: "pace", perDay })).rejects.toMatchObject({ status: 400 });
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

  it("sees whether it is on and how long the posts last", () => {
    const see = (desk) => words(draw(<DeskSwitch desk={{ perDay: 1, shown: [], waiting: [], ...desk }} />));
    expect(see({ on: true, waiting: [post("a", "2026-12-31")] })).toMatch(/^On 1 post left, until Poush 16, 2083 Posts a day 1 2 3 Turn off$/);
    expect(see({ on: false, waiting: [post("a")] })).toBe("Off 1 post left Posts a day 1 2 3 Turn on");
    expect(see({ on: true })).toBe("On No posts left. Add more to go on. Posts a day 1 2 3 Turn off");
    expect(words(draw(<DeskRow post={post("a", TODAY)} now options={[]} />))).toContain("Title a Today\u00a0· Riddle Time".replace("\u00a0", " "));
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
