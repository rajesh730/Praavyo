// The public lists a visitor starts from: events, schools, search and winners.
function mockRows(rows) { const q = {}; for (const m of ["select", "populate", "sort", "limit"]) q[m] = () => q; q.lean = async () => rows; return q; }
function mockModel() { return { __esModule: true, default: { find: jest.fn(() => mockRows([])), aggregate: jest.fn(async () => []), distinct: jest.fn(async () => []) } }; }
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Achievement", () => mockModel());
jest.mock("@/models/Event", () => mockModel());
jest.mock("@/models/SchoolMagazineArticle", () => mockModel());
jest.mock("@/models/SchoolShowcaseProfile", () => mockModel());
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/User", () => mockModel());
jest.mock("@/lib/client/useRealtimeChannel", () => ({ __esModule: true, default: () => {} }));
jest.mock("@/components/public/PublicSiteNav", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/public/PublicExplorePanel", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/public/PublicSmallPrint", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ info: () => {} }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));
jest.mock("next/cache", () => ({ unstable_cache: (load) => load }));
jest.mock("@/lib/schools/schoolScoreFacts", () => ({ loadSchoolScores: jest.fn(async (ids) => new Map(ids.map((id) => [String(id), { exact: 0 }]))) }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));

import Achievement from "@/models/Achievement";
import Event from "@/models/Event";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import User from "@/models/User";
import SchoolsPage from "@/app/schools/page";
import SearchPage from "@/app/search/page";
import WinnersPage from "@/app/winners/page";
import PublicEventNoticeList from "@/components/events/PublicEventNoticeList";
import PublicEventsHub from "@/components/public/PublicEventsHub";
import { getEventPublicStatus } from "@/lib/events/eventUiStatus";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";
import { loadSchoolScores } from "@/lib/schools/schoolScoreFacts";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

const DAY = 86400000;
const inDays = (days) => new Date(Date.now() + days * DAY).toISOString();
const times = (count, make) => Array.from({ length: count }, (_, at) => make(at + 1));
const inOrder = (text, ...parts) => parts.map((part) => text.indexOf(part)).every((at, index, all) => at >= 0 && (index === 0 || at > all[index - 1]));

describe("where a public event stands", () => {
  const label = (patch) => getEventPublicStatus({ eventScope: "PLATFORM", lifecycleStatus: "ACTIVE", date: inDays(20), registrationDeadline: inDays(10), ...patch }).label;

  it("never calls a cancelled event open", () => {
    expect(label({ lifecycleStatus: "CANCELLED", eventWorkflowStatus: "CANCELLED" })).toBe("Cancelled");
  });

  it("is finished once its day has passed, unless its rounds still run", () => {
    expect(label({ date: inDays(-3), registrationDeadline: inDays(-9) })).toBe("Finished");
    expect(label({ date: inDays(-3), registrationDeadline: inDays(-9), eventWorkflowStatus: "ROUND_ACTIVE" })).toBe("Live");
    expect(label({ registrationDeadline: inDays(-1) })).toBe("Registration closed");
    expect(label()).toBe("Registration open");
  });
});

describe("the public events", () => {
  const event = (at, patch) => {
    const raw = { title: `Event ${at}`, date: inDays(10 + at), registrationDeadline: inDays(5), eventScope: "PLATFORM", lifecycleStatus: "ACTIVE", ...patch };
    return { id: `e${at}`, title: raw.title, date: raw.date, organizerName: "Music Club", status: getEventPublicStatus(raw) };
  };
  const finished = { resultsPublished: true, publicResultsEnabled: true };
  const list = (...events) => draw(<PublicEventsHub initialData={{ events }} />);

  it("says so in one line when there are none, without a search or tabs", () => {
    const html = list();
    expect(words(html)).toBe("Events No events yet");
    expect(html).not.toMatch(/<input|role="tab"/);
  });

  it("is one row each: the title, one status and who holds it", () => {
    const html = list(event(1));
    expect(words(html).split("Event 1")).toHaveLength(2);
    expect(html.match(/class="badge/g)).toHaveLength(1);
    expect(words(html)).toContain("Event 1 Registration open Music Club");
    expect(words(html)).not.toMatch(/\b0\b|Featured|participants|PLATFORM/);
    expect(html).toContain('href="/events/e1"');
  });

  it("puts what is coming first, and then the latest of what is over", () => {
    const html = list(event(1, { title: "Old", date: inDays(-90), ...finished }), event(2, { title: "Later" }), event(3, { title: "Soon", date: inDays(2) }), event(4, { title: "Just over", date: inDays(-3), ...finished }), event(5, { title: "No day yet", date: null }));
    expect(inOrder(words(html), "Soon", "Later", "No day yet", "Just over", "Old")).toBe(true);
  });

  it("offers only the kinds there are, and a search once the list is long", () => {
    const html = list(event(1), event(2, finished));
    expect(actions(html).slice(0, 3)).toEqual(["All 2", "Open to join 1", "Finished 1"]);
    expect(html).not.toContain("<input");
    expect(list(...times(9, (at) => event(at)))).toContain('placeholder="Search events"');
  });

  it("knows an organisation's event from Praavyo's own", async () => {
    Event.find.mockReturnValue(mockRows([
      { _id: "e1", title: "Song contest", eventScope: "PLATFORM", ownerType: "ORGANIZER", ownerId: "o1" },
      { _id: "e2", title: "Quiz", eventScope: "PLATFORM" },
    ]));
    User.find.mockReturnValue(mockRows([{ _id: "o1", organizationName: "Music Club" }]));
    const { events } = await getPublicEventsHubData();
    expect(events.map(({ title, organizerName }) => [title, organizerName])).toEqual([["Song contest", "Music Club"], ["Quiz", "Praavyo"]]);

    // Blocked or hidden, the organisation takes its events with it.
    User.find.mockReturnValue(mockRows([]));
    expect((await getPublicEventsHubData()).events.map(({ title }) => title)).toEqual(["Quiz"]);
  });
});

describe("the notices of a public event", () => {
  const notice = { _id: "n1", title: "Bring your own pen", message: "The hall opens at 9.", type: "SCHEDULE_UPDATE", publishedAt: "2026-12-20T05:00:00Z" };
  it("are dated rows, without the words of the system", () => {
    const html = draw(<PublicEventNoticeList eventId="e1" initialNotices={[notice]} />);
    expect(words(html)).toContain("Notices");
    expect(words(html)).toContain("Bring your own pen The hall opens at 9.");
    expect(html).not.toMatch(/SCHEDULE|badge/);
    expect(html).toContain("<time");
  });
});

describe("the public schools", () => {
  const school = (at, patch) => ({ _id: `s${at}`, schoolName: `School ${at}`, municipality: "Banepa", district: "Kavre", province: "Bagmati", students: 0, profile: {}, ...patch });
  const page = async (...schools) => {
    User.find.mockReturnValue(mockRows(schools));
    SchoolShowcaseProfile.find.mockReturnValue(mockRows(schools.filter(({ profile }) => profile).map(({ _id, profile }) => ({ school: _id, ...profile }))));
    Student.aggregate.mockResolvedValue(schools.filter(({ students }) => students).map(({ _id, students }) => ({ _id, count: students })));
    return draw(await SchoolsPage());
  };

  it("are one row each, without the numbers that are zero and without badges that say nothing", async () => {
    const html = await page(school(1), school(2, { profile: null }));
    expect(linkTo(html, "S School 1 Banepa, Kavre")).toBe("/schools/s1");
    expect(words(html)).not.toMatch(/\b0\b|Verified|Active|View Profile|Showing|School 2/);
    expect(html).not.toContain("<input");
  });

  it("say what a school wrote about itself, and how many learn there", async () => {
    expect(words(await page(school(1, { students: 148, profile: { summary: "Learning by doing." } }))))
      .toContain("School 1 Banepa, Kavre Learning by doing. 148 students");
  });

  it("count the prizes a visitor finds on the school's page, not every certificate", async () => {
    Event.distinct.mockResolvedValue(["e1"]);
    Achievement.aggregate.mockResolvedValue([{ _id: "s1", count: 2 }]);
    const text = words(await page(...[1, 2].map((at) => school(at, { students: 148, profile: { highlightMetrics: { awardsCount: 9 } } }))));
    expect(text).toContain("148 students · 2 awards");
    expect(text).not.toContain("9 awards");
    expect(Event.distinct).toHaveBeenLastCalledWith("_id", { eventScope: "PLATFORM", publicResultsEnabled: true, resultsPublished: true });
    expect(Achievement.aggregate.mock.calls.at(-1)[0][0].$match).toMatchObject({ isPublic: true, event: { $in: ["e1"] }, placement: { $nin: ["PARTICIPANT", "", null] } });
    Achievement.aggregate.mockResolvedValue([]);
  });

  it("know the place of an older school from its text", async () => {
    const html = await page(school(1, { municipality: "", district: "", province: "", schoolLocation: "Sirutar, Suryabinayak, Ward 2, Bhaktapur, Bagmati Province" }));
    expect(linkTo(html, "S School 1 Suryabinayak, Bhaktapur")).toBe("/schools/s1");
  });

  it("stand in the order of their points, and never show them", async () => {
    loadSchoolScores.mockResolvedValueOnce(new Map([["s1", { exact: 12.4, points: 12 }], ["s2", { exact: 61.7, points: 62 }]]));
    const html = await page(school(1, { students: 500 }), school(2));
    expect(inOrder(words(html), "School 2", "School 1")).toBe(true);
    expect(html).not.toMatch(/61\.7|\b62\b|exact|points|Featured/);
    expect(html).toMatch(/ItemList.*"position":1,"name":"School 2"/);
  });

  it("can be searched when there are many, by the places there are, and open in parts", async () => {
    const html = await page(...times(30, (at) => school(at, at > 20 ? { province: "Koshi", district: "Jhapa" } : {})));
    expect(html).toContain('placeholder="School name or place"');
    expect(words(html)).toContain("All provinces Bagmati Koshi");
    expect(html.match(/<li\b/g)).toHaveLength(20);
    expect(actions(html).at(-1)).toBe("Show 10 more");
  });

  it("say so when there are none yet", async () => {
    expect(words(await page())).toContain("No schools yet");
  });
});

describe("the public search", () => {
  const page = async (q) => draw(await SearchPage({ searchParams: Promise.resolve({ q }) }));

  it("is only a search box until something is asked", async () => {
    const html = await page();
    expect(words(html)).toBe("Search Search");
    expect(html).toContain('aria-label="Student or school name"');
    expect(html).not.toContain("card");
  });

  it("answers in rows, students and schools apart", async () => {
    Student.find.mockReturnValue(mockRows([{ _id: "st1", name: "Sita Rai", grade: "Grade 8", school: { schoolName: "Green School" } }]));
    SchoolMagazineArticle.distinct.mockResolvedValue(["st1"]);
    SchoolShowcaseProfile.find.mockReturnValue(mockRows([{ school: "s1" }]));
    User.find.mockReturnValue(mockRows([{ _id: "s1", schoolName: "Sita School", schoolLocation: "Banepa" }]));
    const html = await page("sita");
    expect(linkTo(html, "SR Sita Rai Grade 8 · Green School")).toBe("/students/st1");
    expect(linkTo(html, "S Sita School Banepa")).toBe("/schools/s1");
  });

  it("says who can be found when nobody was", async () => {
    Student.find.mockReturnValue(mockRows([]));
    User.find.mockReturnValue(mockRows([]));
    const text = words(await page("zzz"));
    expect(text).toContain('Nothing found for "zzz"');
    expect(text).toContain("Only public profiles can be found.");
  });
});

describe("the winners", () => {
  const quiz = { _id: "e1", title: "District Quiz", visibility: "PUBLIC", lifecycleStatus: "COMPLETED" };
  const award = (at, patch) => ({ _id: `a${at}`, event: "e1", placement: "WINNER", certificateUrl: `/certificates/c${at}`, student: { name: `Student ${at}`, grade: "Grade 7" }, school: { _id: "s1", schoolName: "Green School" }, ...patch });
  const page = async (awards, event = quiz) => {
    Event.find.mockReturnValue(mockRows([event]));
    Achievement.find.mockReturnValue(mockRows(awards));
    return draw(await WinnersPage());
  };

  it("are the prizes only: taking part is not one", async () => {
    const text = words(await page([award(1), award(2, { placement: "PARTICIPANT" })]));
    expect(text).toContain("Student 1 Winner Green School · Grade 7 District Quiz");
    expect(text).not.toContain("Student 2");
  });

  it("lead to the event and the certificate", async () => {
    const html = await page([award(1)]);
    expect(linkTo(html, "District Quiz")).toBe("/events/e1");
    expect(linkTo(html, "Certificate")).toBe("/certificates/c1");
  });

  it("stay when their event was put away, without a link that leads nowhere", async () => {
    const html = await page([award(1)], { ...quiz, lifecycleStatus: "ARCHIVED" });
    expect(words(html)).toContain("District Quiz");
    expect(linkTo(html, "District Quiz")).toBeUndefined();
  });

  it("do not show the grade of a student without a school", async () => {
    expect(words(await page([award(1, { school: null })]))).not.toMatch(/Student 1|Grade 7/);
  });

  it("say so when there are none yet", async () => {
    const html = await page([award(2, { placement: "PARTICIPANT" })]);
    expect(words(html)).toBe("Winners No winners yet See events");
    expect(linkTo(html, "See events")).toBe("/events");
  });
});
