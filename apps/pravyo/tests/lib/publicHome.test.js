// The home page, Student Voices and one public piece of writing, as a visitor sees them.
function mockRows(rows) { const q = {}; for (const m of ["select", "populate", "sort", "limit"]) q[m] = () => q; q.lean = async () => rows; return q; }
function mockModel() { return { __esModule: true, default: { find: jest.fn(() => mockRows([])), findOne: jest.fn(() => mockRows(null)), distinct: jest.fn(async () => []) } }; }
jest.mock("@/lib/khoj/words", () => ({ khojCard: jest.fn(async () => null), khojFeed: jest.fn(async () => ({ me: { words: 0, level: "" }, list: [] })) }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Event", () => mockModel());
jest.mock("@/models/MagazineIssue", () => mockModel());
jest.mock("@/models/SchoolMagazineArticle", () => mockModel());
jest.mock("@/models/SchoolShowcaseProfile", () => mockModel());
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/User", () => mockModel());
jest.mock("@/components/public/PublicSiteNav", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/public/PublicExplorePanel", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/public/PublicSmallPrint", () => ({ __esModule: true, default: () => null }));
jest.mock("@/lib/client/useRealtimeChannel", () => ({ __esModule: true, default: () => {} }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("next/cache", () => ({ unstable_cache: (load) => load }));
jest.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));
jest.mock("@/lib/public/publicSchools", () => ({ getPublicSchools: jest.fn(async () => []) }));
jest.mock("@/lib/trainings/publicTrainings", () => ({ getPublicTrainings: jest.fn(async () => [{ id: "t1" }]) }));
jest.mock("@/lib/desk/desk", () => ({ deskPosts: jest.fn(async () => []), deskLessons: jest.fn(async () => [{ film: "moon" }]) }));
jest.mock("@/lib/public/starStudents", () => ({ publicStars: jest.fn() }));

import fs from "fs";
import path from "path";
import Event from "@/models/Event";
import MagazineIssue from "@/models/MagazineIssue";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import Home from "@/app/page";
import sitemap from "@/app/sitemap";
import StudentVoicesPage from "@/app/student-voices/page";
import WritingPage from "@/app/writings/[id]/page";
import HomepageHeroCarousel from "@/components/public/HomepageHeroCarousel";
import { IssueCard } from "@/components/writing/MagazineIssue";
import WritingCard from "@/components/writing/WritingCard";
import { deskPosts } from "@/lib/desk/desk";
import { getPublicSchools } from "@/lib/public/publicSchools";
import { publicStudentHref } from "@/lib/public/publicStudent";
import { publicWriting } from "@/lib/public/publicWritings";
import { publicStars } from "@/lib/public/starStudents";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

const DAY = 86400000;
const inDays = (days) => new Date(Date.now() + days * DAY).toISOString();
const times = (count, make) => Array.from({ length: count }, (_, at) => make(at + 1));
const once = (html, text) => words(html).split(text).length === 2;
const ID = "65f000000000000000000001";

const sita = { _id: "a1", name: "Sita Rai", grade: "Grade 4", school: { _id: "s1", schoolName: "Green Villege" } };
const openSita = { ...sita, publicProfile: { visibility: "PUBLIC" }, status: "ACTIVE" };
const piece = (at, patch) => ({
  _id: `w${at}`, title: `Poem ${at}`, content: "Under the **old** tree we sat.", tags: ["nature"], publishedAt: inDays(-at),
  authorStudent: sita, school: { _id: "s1", schoolName: "Green Villege" }, ...patch,
});

beforeEach(() => {
  for (const model of [Event, MagazineIssue, SchoolMagazineArticle, SchoolShowcaseProfile, Student]) {
    model.find.mockReset().mockImplementation(() => mockRows([]));
    model.findOne.mockReset().mockImplementation(() => mockRows(null));
  }
  SchoolMagazineArticle.distinct.mockReset().mockResolvedValue([]);
  publicStars.mockReset().mockResolvedValue({ winner: null, newWriters: [], latest: [] });
});

describe("the cards of many schools together", () => {
  it("say which school a piece of writing and a magazine come from", () => {
    const card = draw(<WritingCard href="/writings/w1" article={{ ...piece(1), schoolName: "Green Villege" }} />);
    expect(words(card)).toContain("Sita Rai Grade 4 · Green Villege · ");
    const issue = draw(<IssueCard href="/magazines/m1" issue={{ id: "m1", title: "Poush Magazine", schoolName: "Green Villege", articleCount: 3 }} />);
    expect(words(issue)).toContain("Poush Magazine Green Villege");
    expect(words(draw(<WritingCard href="/x" article={piece(1)} />))).toContain("Sita Rai Grade 4 · ");
  });
});

describe("the home page", () => {
  const top = (id, name, patch) => ({ id, name, logoUrl: "", href: `/schools/${id}`, onHome: true, ...patch });
  const home = async ({ writings = [], magazines = [], events = [], schools = [] } = {}) => {
    getPublicSchools.mockResolvedValue(schools);
    MagazineIssue.find.mockImplementation(() => mockRows(magazines));
    Event.find.mockImplementation(() => mockRows(events));
    SchoolMagazineArticle.find.mockImplementation((asked) => mockRows(asked.magazineIssue ? times(3, (at) => ({ _id: `x${at}`, magazineIssue: "m1" })) : writings));
    return draw(await Home());
  };

  it("shows every piece of writing once, the new writing of the first schools on top", async () => {
    const html = await home({ writings: times(6, (at) => piece(at)), schools: [top("s1", "Green Villege")] });
    times(6, (at) => expect([at, once(html, `Poem ${at}`)]).toEqual([at, true]));
    expect(words(html).indexOf("Poem 3")).toBeLessThan(words(html).indexOf("Student writing See all"));
    expect(words(html).indexOf("Poem 4")).toBeGreaterThan(words(html).indexOf("Student writing See all"));
    expect(linkTo(html, "See all")).toBe("/student-voices");
  });

  it("is one page for phone and computer, without buttons that say what the card already does", async () => {
    const html = await home({ writings: [piece(1)] });
    expect(html).not.toMatch(/md:hidden|hidden space-y-4 md:block/);
    expect(words(html)).not.toMatch(/Read (More|Story)|Published Writing/);
    expect(html).toContain('href="/writings/w1"');
  });

  it("shows a magazine as one card with its school", async () => {
    const html = await home({ magazines: [{ _id: "m1", title: "Winter", titleEdited: true, status: "PUBLISHED", publishedAt: inDays(-2), school: { _id: "s1", schoolName: "Green Villege" } }] });
    expect(html).toContain('href="/magazines/m1"');
    expect(words(html)).toMatch(/Winter Green Villege .*3 writings/);
  });

  it("keeps a place for a published magazine, however much newer writing there is", async () => {
    const magazine = (at) => ({ _id: `m${at}`, title: `Magazine ${at}`, titleEdited: true, status: "PUBLISHED", publishedAt: inDays(-90 - at), school: { _id: "s1", schoolName: "Green Villege" } });
    const html = await home({ writings: times(9, (at) => piece(at)), magazines: [magazine(1)] });
    expect(html).toContain('href="/magazines/m1"');
    expect(html.match(/href="\/writings\//g)).toHaveLength(5);
    expect(html).not.toContain("md:grid-cols-2");
  });

  it("lists the next three events, the soonest first, and never one that is over", async () => {
    const event = (at, patch) => ({ _id: `e${at}`, title: `Event ${at}`, eventScope: "PLATFORM", lifecycleStatus: "ACTIVE", date: inDays(at), registrationDeadline: inDays(at), ...patch });
    const html = await home({ events: [event(9), event(2), event(5), event(30), event(1, { title: "Old", date: inDays(-9), registrationDeadline: inDays(-12) })] });
    const text = words(html);
    expect([text.indexOf("Event 2") < text.indexOf("Event 5"), text.indexOf("Event 5") < text.indexOf("Event 9")]).toEqual([true, true]);
    expect(text).not.toMatch(/Event 30|Old/);
    expect(html).toContain('href="/events/e2"');
    expect(html).not.toMatch(/btn-ghost/);
  });

  it("shows the schools as logos on top, in the order they earned, without one that was taken off", async () => {
    const html = await home({ schools: [top("s2", "Hill School", { logoUrl: "https://cdn.example.com/logo.png" }), top("s3", "Gone School", { onHome: false }), top("s1", "Lake School")], writings: [piece(1)] });
    expect(linkTo(html, "Hill School")).toBe("/schools/s2");
    expect(linkTo(html, "All schools")).toBe("/schools");
    expect(html).toContain("https://cdn.example.com/logo.png");
    expect(words(html)).toMatch(/Hill School .*Lake School All schools/);
    expect(words(html)).not.toContain("Gone School");
  });

  it("leaves no empty column beside the writing when there are no events", async () => {
    const html = await home({ writings: [piece(1)] });
    expect(html).not.toMatch(/<aside|20rem/);
    expect(await home({ events: [{ _id: "e1", title: "Quiz", eventScope: "PLATFORM", lifecycleStatus: "ACTIVE", date: inDays(3), registrationDeadline: inDays(2) }] })).toMatch(/20rem.*<aside/s);
  });

  it("names the star students beside the writing, and after the schools on a phone", async () => {
    const star = (at, patch) => ({ id: `w${at}`, title: `Poem ${at}`, name: `Writer ${at}`, grade: "Grade 4", schoolName: "", profileHref: "", photoUrl: "", ...patch });
    publicStars.mockResolvedValue({ winner: star(1, { schoolName: "Green Villege" }), newWriters: [star(2, { profileHref: "/students/a2" })], latest: [] });
    const html = await home({ writings: [piece(9)] });
    expect(html).toMatch(/20rem.*<aside/s);
    expect(words(html)).toContain("Star Students Writer of the week W1 Writer 1 Grade 4 · Green Villege Poem 1 New writer W2 Writer 2 Grade 4 Poem 2 Want to be here? Start writing");
    expect(linkTo(html, "Poem 1")).toBe("/writings/w1");
    expect(html.match(/href="\/students\/[^"]*"/g)).toEqual(['href="/students/a2"']);
    expect(words(html)).not.toMatch(/independent/i);

    publicStars.mockResolvedValue({ winner: null, newWriters: [], latest: [star(3)] });
    const quiet = words(await home());
    expect(quiet).toContain("Latest writers W3 Writer 3");
    expect(quiet).not.toMatch(/week|Star Students/);
  });

  it("gives writing without a school its turn, and says no school", async () => {
    const alone = piece(3, { title: "Alone", school: null, authorSchoolNameSnapshot: "Typed School", authorStudent: { ...openSita, _id: "a9", name: "Ram Rai" } });
    const html = await home({ writings: [piece(1), piece(2), ...times(8, (at) => piece(at + 10)), alone] });
    expect(linkTo(html, words(html.match(/<a[^>]*writings\/w3".*?<\/a>/s)[0]))).toBe("/writings/w3");
    expect(words(html)).not.toContain("Typed School");
  });

  it("says in one line when there is no writing yet", async () => {
    expect(words(await home())).toBe("Praavyo: student writing, events and schools No student writing yet See the schools");
  });
});

describe("the featured writing", () => {
  const story = (at) => ({ id: `w${at}`, href: `/writings/w${at}`, title: `Poem ${at}`, content: "Under the old tree.", writer: "Sita Rai", schoolName: "Green Villege" });
  const show = (count) => draw(<HomepageHeroCarousel stories={times(count, story)} />);

  it("is nothing without a story, and has nothing to turn with only one", () => {
    expect(show(0)).toBe("");
    expect(actions(show(1))).toEqual(["Read story"]);
    expect(words(show(1))).toBe("Featured writing Poem 1 Sita Rai · Green Villege Under the old tree. Read story");
  });

  it("turns with dots big enough for a thumb, and arrows only where there is room", () => {
    const html = show(3);
    const dots = html.match(/<button[^>]*aria-label="Story \d"[^>]*>/g);
    expect(dots).toHaveLength(3);
    dots.forEach((dot) => expect(dot).toMatch(/h-10 w-10/));
    expect(html.match(/<button[^>]*aria-label="(Previous|Next) story"[^>]*max-sm:hidden/g)).toHaveLength(2);
    expect(html).not.toContain("btn-ghost");
  });

  it("keeps the other stories out of reach until it is their turn", () => {
    expect(show(3).match(/<div aria-hidden="true" class="[^"]*invisible/g)).toHaveLength(2);
  });
});

describe("Student Voices", () => {
  const page = async (writings, q, magazines = []) => {
    MagazineIssue.find.mockImplementation(() => mockRows(magazines));
    SchoolMagazineArticle.find.mockImplementation((asked) => mockRows(asked.magazineIssue ? magazines.map(({ _id }) => ({ _id: `x${_id}`, magazineIssue: _id })) : writings));
    return draw(await StudentVoicesPage({ searchParams: Promise.resolve(q ? { q } : {}) }));
  };

  it("is its title and the writing, each piece one card", async () => {
    const html = await page(times(3, (at) => piece(at)));
    expect(words(html)).toMatch(/^Student Voices SR Sita Rai/);
    times(3, (at) => expect(html).toContain(`href="/writings/w${at}"`));
    expect(words(html)).not.toMatch(/Share|Read Story|Stories|Reading/);
    expect(html).not.toMatch(/\/students\/|<input/);
  });

  it("shows the magazines of schools too, in one column, and finds them by name", async () => {
    const winter = { _id: "m1", title: "Winter", titleEdited: true, status: "PUBLISHED", publishedAt: inDays(-200), school: { _id: "s1", schoolName: "Green Villege" } };
    const html = await page(times(70, (at) => piece(at)), "", [winter]);
    expect(html).toContain('href="/magazines/m1"');
    expect(html).not.toContain("md:grid-cols-2");
    const found = await page([piece(1)], "winter", [winter]);
    expect(found).toContain('href="/magazines/m1"');
    expect(words(found)).not.toContain("Poem 1");
  });

  it("can be searched once it is long, and opens on what was asked", async () => {
    expect(await page(times(9, (at) => piece(at)))).toContain('placeholder="Search writing"');
    const html = await page([piece(1, { title: "Football" }), piece(2, { title: "Rain" })], "football");
    expect(words(html)).toContain("Football");
    expect(words(html)).not.toContain("Rain");
    expect(html).toContain('value="football"');
  });

  it("sends the first lines only, so a long list stays light", async () => {
    const html = await page([piece(1, { content: "word ".repeat(2000) })]);
    expect(html.length).toBeLessThan(6000);
  });

  it("says in one line when there is nothing", async () => {
    expect(words(await page([]))).toBe("Student Voices No student writing yet");
  });
});

describe("one public piece of writing", () => {
  const page = async ({ patch, same = [], other = [] } = {}) => {
    SchoolMagazineArticle.findOne.mockImplementation(() => mockRows(piece(1, { _id: ID, authorGrade: "Grade 3", authorAcademicYear: "2082", ...patch })));
    SchoolMagazineArticle.find.mockImplementation((asked) => mockRows(asked.school ? same : other));
    return draw(await WritingPage({ params: Promise.resolve({ id: ID }) }));
  };

  it("has the way back, the link to share, the text, and where it was written", async () => {
    const html = await page();
    expect(actions(html).slice(0, 2)).toEqual(["Student Voices", "Share"]);
    expect(words(html)).toContain("Poem 1 Sita Rai · Grade 3");
    expect(words(html)).toContain("Under the old tree we sat.");
    expect(linkTo(html, "G Written at Green Villege")).toBe("/schools/s1");
    expect(words(html)).not.toMatch(/School Profile|More Stories|View school|Roll|Now at/);
  });

  it("links to the writer only when their profile is public", async () => {
    expect(await page()).not.toContain("/students/");
    expect(linkTo(await page({ patch: { authorStudent: openSita } }), "Sita Rai")).toBe("/students/a1");
    expect(publicStudentHref({ ...openSita, status: "BLOCKED" })).toBe("");
    expect(publicStudentHref({ ...openSita, isDeleted: true })).toBe("");
    expect(publicStudentHref(null)).toBe("");
  });

  it("tells where the writer is now only when their profile is public", async () => {
    const moved = { school: { _id: "s2", schoolName: "Hill School" } };
    expect(words(await page({ patch: { authorStudent: { ...sita, ...moved } } }))).not.toContain("Hill School");
    expect(linkTo(await page({ patch: { authorStudent: { ...openSita, ...moved } } }), "Now at Hill School")).toBe("/schools/s2");
  });

  it("calls the rest what it is: more of this school, or of others", async () => {
    expect(words(await page({ same: [piece(2)], other: [piece(3)] }))).toMatch(/More from Green Villege .*Poem 2/);
    const others = words(await page({ other: [piece(3)] }));
    expect(others).toMatch(/More student writing .*Poem 3/);
    expect(others).not.toContain("More from");
    expect(words(await page())).not.toMatch(/More (from|student)/);
  });
});

describe("Praavyo Desk on the home page", () => {
  it("shows its posts under Praavyo's own name", async () => {
    publicStars.mockResolvedValue({ winner: null, newWriters: [], latest: [] });
    expect(draw(await Home())).not.toContain("Praavyo Desk");
    deskPosts.mockResolvedValueOnce([{ id: "p1", column: "Know Nepal", title: "Eight giants", day: "2026-12-30", isToday: true, en: "Nepal has eight.", ne: "", task: { en: "Name two.", ne: "" }, answer: null }]);
    const html = draw(await Home());
    expect(html).toContain('aria-label="Praavyo Desk"');
    expect(words(html)).toContain("Eight giants");
  });
});

describe("which writing anyone may read", () => {
  it("includes posted independent writing even if the profile is private, while excluding blocked authors", async () => {
    SchoolMagazineArticle.distinct.mockResolvedValue(["a1", "a2"]);
    Student.find.mockImplementation((asked) => mockRows(asked["publicProfile.visibility"] === undefined && asked.status.$nin.includes("BLOCKED") ? [{ _id: "a2" }] : []));
    expect(await publicWriting()).toEqual({
      status: "APPROVED", isDeleted: { $ne: true },
      $or: [{ isPublished: true, school: { $ne: null } }, { school: null, authorStudent: { $in: ["a2"] } }],
    });
  });
});

describe("what the public site gives away", () => {
  const filesIn = (folder) => fs.readdirSync(path.join(process.cwd(), folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".js"))
    .map((entry) => path.join(entry.parentPath || entry.path, entry.name));

  it("is never a roll number", () => {
    const files = ["app/api/public", "app/writings", "app/magazines", "app/schools", "app/student-voices", "components/public", "lib/public"].flatMap(filesIn);
    expect(files.length).toBeGreaterThan(20);
    expect(files.filter((file) => /rollNumber/.test(fs.readFileSync(file, "utf8"))).map((file) => path.relative(process.cwd(), file))).toEqual([]);
  });

  it("is never the address of a private student to a search engine", async () => {
    SchoolMagazineArticle.find.mockImplementation(() => mockRows([{ _id: "w1", authorStudent: "a1" }, { _id: "w2", authorStudent: "a2" }]));
    Student.find.mockImplementation((asked) => mockRows(asked["publicProfile.visibility"] === "PUBLIC" ? [{ _id: "a2" }] : []));
    const urls = (await sitemap()).map(({ url }) => url);
    expect(urls.filter((url) => url.includes("/students/"))).toEqual([expect.stringMatching(/\/students\/a2$/)]);
  });

  it("tells a search engine only of the events that the Events page shows, of every training and of every lesson that is out", async () => {
    Event.find.mockClear();
    const urls = (await sitemap()).map(({ url }) => url);
    expect(Event.find.mock.calls[0][0]).toMatchObject({ eventScope: "PLATFORM", visibility: "PUBLIC", status: "APPROVED" });
    expect(urls).toContainEqual(expect.stringMatching(/\/trainings\/t1$/));
    expect(urls).toContainEqual(expect.stringMatching(/\/learn\/moon$/));
  });
});
