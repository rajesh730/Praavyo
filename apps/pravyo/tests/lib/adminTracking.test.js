/** Super Admin → Activity & Sign-ins: who did what and when, one line each. */
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "SUPER_ADMIN", calendarPreference: "AD" } } }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: jest.fn(() => false) }));

import useIsPhone from "@pravyo/ui/useIsPhone";
import PlatformTrackingPanel, { TrackingDays } from "@/components/admin/PlatformTrackingPanel";
import { ADMIN_NAV_LINKS } from "@/components/navigation/appNavigation";
import { TRACKING, byDay } from "@/lib/admin/tracking";
import { actions, buttonOf, draw, words } from "../helpers/drawnScreen";

const now = new Date(2026, 11, 25, 15, 0);
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const done = (patch) => ({ id: "a1", action: "SCHOOL_APPROVED", summary: "Approved Himal Academy", actor: { id: "u1", role: "SUPER_ADMIN", name: "Praavyo Admin" }, schoolName: "Himal Academy", ip: "103.1.2.3", createdAt: at(25, 14, 14), ...patch });
const signIn = (patch) => ({ id: "s1", success: true, accountType: "TEACHER", name: "Sita Sharma", identifier: "sita@school.example", schoolName: "Himal Academy", method: "Password", failureReason: "", ip: "103.1.2.3", device: "Chrome on Android", createdAt: at(25, 9, 5), ...patch });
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
    expect(groups.map(([day, rows]) => [day, rows.length])).toEqual([["Today", 2], ["Yesterday", 1], ["Dec 10, 2026", 1]]);
  });

  it("keep the filters behind one button on a phone", () => {
    useIsPhone.mockReturnValue(true);
    const html = draw(<PlatformTrackingPanel kind="sign-ins" />);
    expect(buttonOf(html, "Filters")).toBeDefined();
    expect(html).not.toContain("<select");
    expect(actions(html)).not.toContain("Clear");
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
    expect(words(html)).toContain("Device Chrome on Android");
  });

  it("show a failed one at once, with what was typed and why", () => {
    const html = drawn("sign-ins", signIn({ success: false, name: "", accountType: "UNKNOWN", schoolName: "", identifier: "wrong.name@mail.example", failureReason: "No account with this login" }));
    expect(line(html)).toBe("wrong.name@mail.example No account with this login · 09:05 AM Failed");
    expect(line(drawn("sign-ins", signIn()))).not.toContain("Failed");
  });
});

it("last seen says when an account signed in last, and how often it did", () => {
  const html = drawn("last-seen", account());
  expect(words(html)).toMatch(/^Yesterday Ram Thapa Student · Himal Academy · 06:30 PM/);
  expect(words(html)).toContain("Signed in 12 times");
  expect(words(html)).toContain("First seen Dec 1, 2026");
  expect(words(drawn("last-seen", account({ count: 1 })))).toContain("Signed in Once");
});

describe("the line of numbers", () => {
  const today = (kind, reply) => TRACKING[kind].today(reply);
  it("is short and leaves out every zero", () => {
    expect(today("activity", { today: 12 })).toBe("12 actions today");
    expect(today("activity", { today: 0 })).toBe("");
    expect(today("sign-ins", { summary: { todaySuccess: 31, todayFailed: 2, activeAccountsWeek: 112 } })).toBe("31 sign-ins today, 2 failed");
    expect(today("sign-ins", { summary: { todaySuccess: 0, todayFailed: 0, activeAccountsWeek: 112 } })).toBe("");
    expect(today("last-seen", { summary: { todaySuccess: 31, todayFailed: 2, activeAccountsWeek: 112 } })).toBe("112 accounts used in the last 7 days");
  });
});
