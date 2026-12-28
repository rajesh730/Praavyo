/** Super Admin → Updates: who is counted, how, and what the screen says. */
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "SUPER_ADMIN", calendarPreference: "AD" } } }) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@pravyo/db/models/SiteVisit", () => ({ __esModule: true, default: { createIndexes: jest.fn(async () => {}), updateOne: jest.fn(async () => ({})) } }));

import { getServerSession } from "next-auth";
import { getToken } from "next-auth/jwt";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import SiteVisit from "@pravyo/db/models/SiteVisit";
import { POST } from "@/app/api/visit/route";
import { GET } from "@/app/api/admin/updates/route";
import { UpdateNumbers } from "@/components/admin/UpdatesPanel";
import { ADMIN_NAV_LINKS, groupNavLinks } from "@/components/navigation/appNavigation";
import { onlineFrom, unusualFailures } from "@/lib/admin/platformUpdate";
import { SIGNAL_EVERY_MS, visitorNumber } from "@/lib/client/visitSignal";
import { nepalDay } from "@/lib/shared/nepalTime";
import { lastSpans, spanName, spanTick } from "@/lib/shared/periods";
import { recordVisit } from "@/lib/visits/recordVisit";
import { draw, words } from "../helpers/drawnScreen";

const VISITOR = "0f8fad5b-d9cb-469f-a165-70867728950e";
const SCHOOL = "6aebb7be2854d61f3b46d4e7";
const PERSON = "6aebb7be2854d61f3b46d4e8";
const ANDROID = "Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile Safari/537.36";
const signal = (body = { visitor: VISITOR, pages: 2 }, agent = ANDROID) =>
  POST(new Request("http://localhost/api/visit", { method: "POST", headers: { "user-agent": agent, "x-forwarded-for": "103.1.2.3" }, body: JSON.stringify(body) }));
const stored = () => SiteVisit.updateOne.mock.calls;

beforeEach(() => {
  jest.clearAllMocks();
  getToken.mockResolvedValue(null);
});

describe("the signal of an open screen", () => {
  it("is counted without a name or address when nobody is signed in", async () => {
    expect((await signal()).status).toBe(204);
    const [[filter, change, options]] = stored();
    expect(filter).toEqual({ day: nepalDay(), visitor: VISITOR, account: null, school: null });
    expect(change).toEqual({ $set: { role: "", phone: true, lastSeenAt: expect.any(Date) }, $max: { app: false }, $inc: { pages: 2 } });
    expect(options).toEqual({ upsert: true });
    expect(JSON.stringify(stored())).not.toContain("103.1.2.3");
  });

  it("knows whether it came from the installed app, which stays true for the day", async () => {
    await signal({ visitor: VISITOR, pages: 1, app: true });
    await signal({ visitor: VISITOR, pages: 1, app: "yes" });
    expect(stored().map(([, change]) => change.$max)).toEqual([{ app: true }, { app: false }]);
  });

  it("knows the account, its type and its school when someone is signed in", async () => {
    getToken.mockResolvedValue({ id: PERSON, role: "TEACHER", schoolId: SCHOOL, name: "Sita Sharma" });
    await signal();
    const [[filter, change]] = stored();
    expect([String(filter.account), String(filter.school), change.$set.role]).toEqual([PERSON, SCHOOL, "TEACHER"]);
    expect(JSON.stringify(stored())).not.toContain("Sita");
  });

  it("does not make a school active through someone who left it", async () => {
    getToken.mockResolvedValue({ id: PERSON, role: "STUDENT", schoolId: SCHOOL, lifelong: true });
    await signal();
    expect(stored()[0][0].school).toBeNull();
  });

  it("never counts Super Admin, robots or a made-up signal", async () => {
    getToken.mockResolvedValue({ id: PERSON, role: "SUPER_ADMIN" });
    await signal();
    getToken.mockResolvedValue(null);
    await signal(undefined, "Googlebot/2.1");
    await signal({ visitor: "x", pages: 1 });
    await signal(null);
    expect(stored()).toEqual([]);
  });

  it("limits what one address can add, and never shows a failure to the visitor", async () => {
    applyRateLimit.mockResolvedValueOnce({ ok: false });
    expect((await signal()).status).toBe(204);
    expect(stored()).toEqual([]);
    jest.spyOn(console, "error").mockImplementationOnce(() => {});
    SiteVisit.updateOne.mockRejectedValueOnce(new Error("down"));
    expect((await signal()).status).toBe(204);
  });

  it("is saved again when two tabs were first at once", async () => {
    SiteVisit.updateOne.mockRejectedValueOnce(Object.assign(new Error("duplicate"), { code: 11000 }));
    await recordVisit({ visitor: VISITOR, account: null, school: null, role: "", phone: false, pages: 1 });
    expect(stored()).toHaveLength(2);
  });

  it("belongs to the Nepal day, which begins at 18:15 in London", async () => {
    await recordVisit({ visitor: VISITOR, pages: 1 }, new Date("2026-12-26T18:14:59Z"));
    await recordVisit({ visitor: VISITOR, pages: 1 }, new Date("2026-12-26T18:15:00Z"));
    expect(stored().map(([{ day }]) => day)).toEqual(["2026-12-26", "2026-12-27"]);
  });
});

describe("the number of a browser", () => {
  const storage = () => {
    const kept = {};
    return { getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } };
  };

  it("stays for a year, so someone who comes every day is one visitor", () => {
    const browser = storage();
    const first = visitorNumber("", browser, Date.parse("2026-12-26T04:00:00Z"));
    expect(visitorNumber("STUDENT", browser, Date.parse("2027-12-20T04:00:00Z"))).toBe(first);
    expect(visitorNumber("", browser, Date.parse("2027-12-27T04:00:00Z"))).not.toBe(first);
  });

  it("is never made for Super Admin, also after signing out", () => {
    const browser = storage();
    expect(visitorNumber("SUPER_ADMIN", browser)).toBeNull();
    expect(visitorNumber("", browser)).toBeNull();
    expect(visitorNumber("TEACHER", browser)).toEqual(expect.any(String));
  });

  it("is not guessed when the browser keeps nothing", () => {
    expect(visitorNumber("", { getItem: () => { throw new Error("blocked"); } })).toBeNull();
  });

  it("is sent more often than someone stops being online", () => {
    expect(SIGNAL_EVERY_MS).toBeLessThan(5 * 60 * 1000);
  });
});

it("counts a device as it was last seen, and a person on two devices once", () => {
  const row = (visitor, minute, account = null, role = "", school = null) => ({ visitor, account, role, school, lastSeenAt: new Date(2026, 11, 26, 10, minute) });
  expect(onlineFrom([
    row("phone", 1), row("phone", 3, "ram", "STUDENT", "s1"),
    row("laptop", 2, "ram", "STUDENT", "s1"),
    row("office", 2, "s1", "SCHOOL_ADMIN", "s1"),
    row("shared", 1, "sita", "TEACHER", "s2"), row("shared", 4),
    row("guest", 2),
  ])).toEqual({ total: 4, signedIn: 2, signedOut: 2, STUDENT: 1, TEACHER: 0, PARENT: 0, SCHOOL_ADMIN: 1, ORGANIZER: 0, schools: 1 });
  expect(onlineFrom([]).total).toBe(0);
});

it("speaks of failed sign-ins only when there are far more than usual", () => {
  const days = (...failed) => failed.map((failedSignIns) => ({ failedSignIns }));
  expect(unusualFailures(days(2, 4, 3, 30))).toEqual({ today: 30, usual: 3 });
  expect(unusualFailures(days(0, 0, 0, 6))).toBeNull();
  expect(unusualFailures(days(20, 25, 22, 30))).toBeNull();
  expect(unusualFailures(days(null, null, 1, 40))).toBeNull();
});

it.each(["SCHOOL_ADMIN", "TEACHER", "STUDENT", "ORGANIZER", "PARENT"])("is closed to %s", async (role) => {
  getServerSession.mockResolvedValue({ user: { id: "x", role } });
  expect((await GET(new Request("http://localhost/api"))).status).toBe(403);
});

describe("the periods", () => {
  // 11 Poush 2083, a Saturday.
  const now = new Date("2026-12-26T09:00:00Z");
  const last = (kind, calendar, count = 2) => lastSpans(kind, calendar, count, now).map(({ start, end }) => `${start} ${end}`);

  it("are Nepali months and years under BS", () => {
    expect(last("month", "BS")).toEqual(["2026-11-17 2026-12-15", "2026-12-16 2026-12-26"]);
    expect(last("year", "BS")).toEqual(["2025-04-14 2026-04-13", "2026-04-14 2026-12-26"]);
    const [span] = lastSpans("month", "BS", 1, now);
    expect([spanName("month", span, "BS"), spanTick("month", span, "BS"), spanName("year", span, "BS")]).toEqual(["Poush 2083", "Poush", "2083"]);
  });

  it("are English ones under AD, and weeks begin on Sunday", () => {
    expect(last("month", "AD")).toEqual(["2026-11-01 2026-11-30", "2026-12-01 2026-12-26"]);
    expect(last("year", "AD")).toEqual(["2025-01-01 2025-12-31", "2026-01-01 2026-12-26"]);
    expect(last("week", "AD")).toEqual(["2026-12-13 2026-12-19", "2026-12-20 2026-12-26"]);
    expect(last("day", "AD")).toEqual(["2026-12-25 2026-12-25", "2026-12-26 2026-12-26"]);
    expect(spanName("week", lastSpans("week", "AD", 1, now)[0], "AD")).toBe("Dec 20 – Dec 26, 2026");
  });

  it("leave no day out and count none twice", () => {
    for (const calendar of ["AD", "BS"]) for (const kind of ["day", "week", "month", "year"]) {
      const spans = lastSpans(kind, calendar, 6, now);
      spans.slice(1).forEach(({ start }, at) => expect(Date.parse(start) - Date.parse(spans[at].end)).toBe(86400000));
    }
  });
});

describe("the screen", () => {
  const span = (start, patch, end = start) => ({ start, end, visitors: null, visitorsSignedIn: null, visitorsSignedOut: null, registered: 3, newSchools: 0, signIns: 9, signedInPeople: 7, failedSignIns: 1, writing: 0, ...patch });
  const data = {
    at: "2026-12-26T09:00:00Z",
    online: { total: 12, signedIn: 9, signedOut: 3, STUDENT: 5, TEACHER: 2, PARENT: 1, SCHOOL_ADMIN: 1, ORGANIZER: 0, schools: 2 },
    app: { since: "2026-12-28", devices: 14, people: { STUDENT: { all: 40, app: 9 }, TEACHER: { all: 5, app: 2 }, PARENT: { all: 0, app: 0 }, SCHOOL_ADMIN: { all: 4, app: 1 }, ORGANIZER: { all: 0, app: 0 } } },
    spans: [span("2026-12-24"), span("2026-12-25", { visitors: 40, visitorsSignedIn: 30, visitorsSignedOut: 10 }), span("2026-12-26", { visitors: 1234, visitorsSignedIn: 1000, visitorsSignedOut: 234 })],
    visitsSince: "2026-12-25", quietSchools: 2, failures: null,
  };
  const text = (patch, kind = "day") => words(draw(<UpdateNumbers kind={kind} data={{ ...data, ...patch }} calendar="AD" onRefresh={() => {}} />));

  it("says who is online, today and yesterday", () => {
    const said = text();
    expect(said).toContain("9 signed in · 3 not signed in Students 5 Teachers 2");
    expect(said).toContain("Today Grey: yesterday Visitors (devices) 1,234 yesterday: 40 Signed in 1,000 yesterday: 30 Not signed in 234 yesterday: 10");
    expect(said).toContain("Devices with the app 14 Counted since Dec 28, 2026, when it is installed or opened Students 9 of 40 Teachers 2 of 5");
    expect(said).toContain("Busiest: Dec 26, 2026");
    expect(said).toContain("2 schools have not used Praavyo for 7 days.");
    expect(said).toContain("Visits are counted since Dec 25, 2026");
  });

  it("says the same of a month", () => {
    const months = { spans: [span("2026-11-01", { visitors: 50 }, "2026-11-30"), span("2026-12-01", { visitors: 90 }, "2026-12-26")] };
    expect(text(months, "month")).toContain("This month Grey: last month Visitors (devices) 90 last month: 50");
    expect(text(months, "month")).toContain("December 2026: 90");
  });

  it("shows a day that was not counted as not known, never as 0", () => {
    const uncounted = { visitsSince: null, quietSchools: null, spans: [span("2026-12-25"), span("2026-12-26")] };
    expect(text(uncounted)).toContain("Visitors (devices) – yesterday: –");
    expect(text(uncounted)).toContain("No visits counted yet");
    expect(text(uncounted)).not.toContain("Busiest");
    expect(text(uncounted)).not.toContain("not used Praavyo");
  });

  it("is in the menu, with a tab for each period", () => {
    const { tabs } = ADMIN_NAV_LINKS.find(({ name }) => name === "Updates");
    expect(tabs.map(([label]) => label)).toEqual(["Daily", "Weekly", "Monthly", "Yearly"]);
    expect(groupNavLinks("SUPER_ADMIN", ADMIN_NAV_LINKS).find(({ title }) => title === "Platform").links[0].name).toBe("Updates");
  });
});
