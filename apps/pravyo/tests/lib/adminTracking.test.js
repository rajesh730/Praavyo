/** Super Admin → Activity & Sign-ins: who did what and when, one line each. */
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "SUPER_ADMIN", calendarPreference: "AD" } } }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: jest.fn(() => false) }));

import useIsPhone from "@pravyo/ui/useIsPhone";
import PlatformTrackingPanel, { TrackingDays, TrackingNumbers } from "@/components/admin/PlatformTrackingPanel";
import { ADMIN_NAV_LINKS } from "@/components/navigation/appNavigation";
import { TRACKING, byDay } from "@/lib/admin/tracking";
import { actions, buttonOf, draw, words } from "../helpers/drawnScreen";

const now = new Date(2026, 11, 25, 15, 0);
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const done = (patch) => ({ id: "a1", action: "SCHOOL_APPROVED", summary: "Approved Himal Academy", actor: { id: "u1", role: "SUPER_ADMIN", name: "Praavyo Admin" }, schoolName: "Himal Academy", ip: "103.1.2.3", createdAt: at(25, 14, 14), ...patch });
const signIn = (patch) => ({ id: "s1", success: true, accountType: "TEACHER", name: "Sita Sharma", identifier: "sita@school.example", schoolName: "Himal Academy", method: "Password", failureReason: "", ip: "103.1.2.3", device: "Chrome on Android", createdAt: at(25, 9, 5), count: 1, attempts: [{ at: at(25, 9, 5), device: "Chrome on Android", ip: "103.1.2.3" }], ...patch });
const account = (patch) => ({ id: "c1", accountType: "STUDENT", name: "Ram Thapa", identifier: "700010001", schoolName: "Himal Academy", method: "Password", device: "Chrome on Android", ip: "103.1.2.3", count: 12, firstAt: at(1, 8), lastAt: at(24, 18, 30), ...patch });

const days = (kind, ...items) => byDay(items.map((item) => TRACKING[kind].row(item, "AD")), "AD", now);
const drawn = (kind, ...items) => draw(<TrackingDays days={days(kind, ...items)} calendar="AD" />);
/** The line of a row before it is opened. */
const line = (html) => words(/<summary.*?<\/summary>/s.exec(html)[0]);
afterEach(() => useIsPhone.mockReturnValue(false));

describe("the three lists", () => {
  it("are one row of tabs, and the old address of Sign-ins still opens it", () => {
    const { tabs } = ADMIN_NAV_LINKS.find(({ name }) => name === "Activity & Sign-ins");
    expect(tabs).toEqual([["Activity", "/admin/activity"], ["Sign-ins", "/admin/activity?tab=sign-ins"], ["Last seen", "/admin/activity?tab=last-seen"]]);
    expect(Object.entries(TRACKING).map(([key, { label }]) => [label, key])).toEqual([["Activity", "activity"], ["Sign-ins", "sign-ins"], ["Last seen", "last-seen"]]);
  });

  it("say the day once, above everything of that day", () => {
    const groups = days("activity", done(), done({ id: "a2", createdAt: at(25, 8) }), done({ id: "a3", createdAt: at(24, 20) }), done({ id: "a4", createdAt: at(10, 9) }));
    expect(groups.map(([day, date, rows]) => [day, date, rows.length])).toEqual([["Today", "Dec 25, 2026", 2], ["Yesterday", "Dec 24, 2026", 1], ["Thursday", "Dec 10, 2026", 1]]);
  });

  it("keep the filters behind one button on a phone", () => {
    useIsPhone.mockReturnValue(true);
    const html = draw(<PlatformTrackingPanel kind="sign-ins" />);
    expect(buttonOf(html, "Filters")).toBeDefined();
    expect(html).not.toContain("<select");
    expect(actions(html)).not.toContain("Clear");
  });

  it("show only the main filters on a computer, the others behind the button", () => {
    const names = (kind) => [...draw(<PlatformTrackingPanel kind={kind} />).matchAll(/<select aria-label="([^"]*)"/g)].map(([, name]) => name);
    expect(names("activity")).toEqual(["All areas"]);
    expect(names("sign-ins")).toEqual(["All accounts", "All results"]);
    expect(names("last-seen")).toEqual(["All accounts", "Seen any time"]);
    expect(buttonOf(draw(<PlatformTrackingPanel kind="activity" />), "Filters")).toBeDefined();
  });
});

describe("what was done", () => {
  it("says what, who and when, and keeps the rest for a tap", () => {
    const html = drawn("activity", done());
    expect(line(html)).toBe("Approved Himal Academy Praavyo Admin · 02:14 PM");
    expect(words(html)).toContain("Kind School approved");
    expect(words(html)).toContain("Account Super Admin");
    expect(words(html)).toContain("IP address 103.1.2.3");
  });

  it("names the school only when the text does not say it", () => {
    const published = { action: "CAS_RESULTS_PUBLISHED", summary: "Published the First Term results of Grade 3", actor: { name: "Office", role: "SCHOOL_ADMIN" } };
    expect(line(drawn("activity", done(published)))).toBe("Published the First Term results of Grade 3 Office · Himal Academy · 02:14 PM");
    expect(line(drawn("activity", done({ ...published, actor: { name: "Himal Academy", role: "SCHOOL_ADMIN" } })))).toBe("Published the First Term results of Grade 3 Himal Academy · 02:14 PM");
  });

  it("writes no login or status code into the sentence, but keeps them for a tap", () => {
    const html = drawn("activity", done({ action: "SCHOOL_DELETED", summary: "Deleted Himal Academy (info@himal.example, was UNSUBSCRIBED)" }));
    expect(line(html)).toBe("Deleted Himal Academy Praavyo Admin · 02:14 PM");
    expect(words(html)).toContain("Login info@himal.example");
    expect(words(html)).toContain("Before Deactivated");
    expect(html).toContain("text-danger");
    expect(drawn("activity", done())).not.toContain("text-danger");
    const cancelled = 'Cancelled event "Quiz" (3 schools notified)';
    expect(line(drawn("activity", done({ action: "EVENT_CANCELLED", summary: cancelled })))).toContain(cancelled);
  });

  it("does not name twice someone who did it for themselves", () => {
    const joined = done({ action: "STUDENT_JOINED", summary: "Sita Rai joined as an independent student", actor: { name: "Sita Rai", role: "STUDENT" }, schoolName: "" });
    expect(line(drawn("activity", joined))).toBe("Sita Rai joined as an independent student 02:14 PM");
  });

  it("offers only the actions of the chosen area", () => {
    const actionsOf = (values) => TRACKING.activity.filters(values).find(({ key }) => key === "action").options.map(([code]) => code);
    expect(actionsOf({ group: "Events" })).toEqual(["EVENT_CREATED", "EVENT_CANCELLED", "EVENT_DELETED"]);
    expect(actionsOf({}).length).toBeGreaterThan(20);
  });
});

describe("sign-ins", () => {
  it("say who, what kind of account and when", () => {
    const html = drawn("sign-ins", signIn());
    expect(line(html)).toBe("Sita Sharma Teacher · Himal Academy · 09:05 AM");
    expect(words(html)).toContain("Login sita@school.example");
    expect(words(html)).toContain("09:05 AM Chrome on Android · 103.1.2.3");
  });

  it("of one person on one day are one line, which opens to each of them", () => {
    const attempts = [20, 9].map((hour) => ({ at: at(25, hour), device: "Edge on Windows", ip: "103.1.2.3" }));
    const html = drawn("sign-ins", signIn({ createdAt: at(25, 20), count: 5, attempts }));
    expect(line(html)).toBe("Sita Sharma 5 times Teacher · Himal Academy · 08:00 PM");
    expect(words(html)).toContain("09:00 AM Edge on Windows · 103.1.2.3 and 3 earlier");
  });

  it("show a failed one at once, with what was typed and why", () => {
    const html = drawn("sign-ins", signIn({ success: false, name: "", accountType: "UNKNOWN", schoolName: "", identifier: "wrong.name@mail.example", failureReason: "No account with this login" }));
    expect(line(html)).toBe("wrong.name@mail.example Failed No account with this login · 09:05 AM");
    expect(line(drawn("sign-ins", signIn()))).not.toContain("Failed");
  });
});

it("last seen says when an account signed in last, and how often it did", () => {
  const html = drawn("last-seen", account());
  expect(words(html)).toMatch(/^Yesterday Dec 24, 2026 Ram Thapa Student · Himal Academy · 06:30 PM/);
  expect(words(html)).toContain("Signed in 12 times");
  expect(words(html)).toContain("First seen Dec 1, 2026");
  expect(words(drawn("last-seen", account({ count: 1 })))).toContain("Signed in Once");
});

describe("the numbers above a list", () => {
  const spans = [["2026-12-24", 3], ["2026-12-25", 8]].map(([start, value]) => ({ start, end: start, value }));
  const numbers = (kind, data) => draw(<TrackingNumbers kind={kind} data={{ spans, ...data }} period="day" chosen={spans[1]} onPeriod={() => {}} onChoose={() => {}} calendar="AD" />);

  it("count people once and their sign-ins apart", () => {
    const said = words(numbers("sign-ins", { numbers: { signIns: 74, failed: 2, types: { STUDENT: 5, TEACHER: 3 } } }));
    expect(said).toContain("Dec 25, 2026: 8 Busiest: Dec 25, 2026");
    expect(said).toContain("People 8 Sign-ins 74 Failed 2 Students 5 Teachers 3 Parents 0 School admins 0 Organisers 0");
    expect(said).not.toContain("Super Admin");
  });

  it("show every area of activity", () => {
    const areas = { Schools: 1, Students: 4, Results: 0, Events: 2, Organisations: 0 };
    expect(words(numbers("activity", { numbers: { areas } }))).toContain("Actions 7 Schools 1 Students 4 Results 0 Events 2 Organisations 0");
  });

  it("offer the days, weeks, months and years, but not where a list has no period", () => {
    const periods = (html) => /<select aria-label="Period".*?<\/select>/s.exec(html)?.[0];
    expect(words(periods(numbers("activity", { numbers: { areas: {} } })))).toBe("Each day Each week Each month Each year");
    const seen = numbers("last-seen", { numbers: { today: 5, week: 4, month: 2, longer: 1 } });
    expect(periods(seen)).toBeUndefined();
    expect(words(seen)).toContain("Accounts 12 Seen today 5 In the last 7 days 4 In the last 30 days 2 Longer ago 1");
  });
});

it("a list of a week says the day beside each time", () => {
  const rows = [TRACKING["sign-ins"].row(signIn({ count: 2 }), "AD")];
  expect(words(draw(<TrackingDays days={[["This week", "Dec 20 – Dec 26, 2026", rows]]} calendar="AD" dated />))).toContain("This week Dec 20 – Dec 26, 2026 Sita Sharma 2 times Teacher · Himal Academy · Dec 25, 09:05 AM");
});
