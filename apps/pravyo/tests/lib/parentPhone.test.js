// The parent screens on a phone: a short bar, and rows that use the whole width.
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

let mockPath = "/parent/notices";
let mockLocale = "en";
let mockChildren = [];
let mockResource = {};
let mockAlerts = {};
const mockAsked = [];
jest.mock("next/navigation", () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));
jest.mock("@/components/dashboard/DashboardLinkProvider", () => ({ useDashboardLink: () => jest.fn() }));
jest.mock("@/components/parent/ParentNotificationContext", () => ({
  useParentNotifications: () => ({ loading: false, error: "", refresh: jest.fn(), markSeen: jest.fn(), markRead: jest.fn(), markAllRead: jest.fn(), ...mockAlerts }),
}));
jest.mock("@/components/parent/ParentAppContext", () => ({
  useParentApp: () => ({
    t: jest.requireActual("@/lib/parents/parentI18n").createTranslator(mockLocale),
    childList: mockChildren, selectedChild: mockChildren[0], selectedChildId: "s1",
    preferences: { language: mockLocale, calendarPreference: "AD" }, simpleMode: false,
  }),
  useParentResource: (path) => { mockAsked.push(path); return mockResource; },
}));

import { ParentBrand } from "@/components/parent/ParentAppShell";
import { ParentNavRail } from "@/components/parent/ParentBottomNav";
import { showsAlertsLine } from "@/components/notifications/DevicePushBanner";
import ParentNoticesPage from "@/app/parent/notices/page";
import ParentNotificationsPage from "@/app/parent/notifications/page";
import { TransferSteps } from "@/app/parent/transfer/TransferSteps";
import ChildProgress from "@/components/parent/ChildProgress";
import StudentProgress from "@/components/cas/StudentProgress";
import { ParentResults } from "@/components/cas/PublishedResults";
import { foldAlerts, notReadCopies } from "@/lib/parents/parentAlerts";
import ConnectChildPage from "@/app/parent/link/page";
import { TransferHistory } from "@/app/parent/transfer/page";
import { createTranslator } from "@/lib/parents/parentI18n";

const aarav = { studentId: "s1", name: "Aarav Adhikari", school: { name: "Green Villege" } };
const sita = { studentId: "s2", name: "Sita Adhikari", school: { name: "Green Villege" } };
beforeEach(() => { mockLocale = "en"; mockChildren = [aarav]; mockAlerts = {}; mockAsked.length = 0; });

describe("the bar at the top", () => {
  const bar = (props) => words(draw(<ParentBrand {...props} />));

  it("says whose page this is, on two short lines", () => {
    expect(bar({ atHome: false, childList: [aarav], selectedChild: aarav })).toBe("Aarav Adhikari Green Villege");
  });

  it("says Praavyo on Home, where the child's card follows, and above the child switcher", () => {
    expect(bar({ atHome: true, childList: [aarav], selectedChild: aarav })).toBe("Praavyo");
    expect(bar({ atHome: false, childList: [aarav, sita], selectedChild: aarav })).toBe("Praavyo");
  });

  it("has no slogan, on a phone or on a computer", () => {
    expect(words(draw(<ParentNavRail />))).toMatch(/^Praavyo Home/);
  });
});

describe("the line that offers alerts", () => {
  it("shows on Home only, so every other screen starts with its own content", () => {
    expect(showsAlertsLine({ phase: "ask" })).toBe(true);
    expect(showsAlertsLine({ phase: "ask", quiet: true })).toBe(false);
  });

  it("goes away when it is closed or alerts are on, after saying so once", () => {
    expect(showsAlertsLine({ phase: "blocked", dismissed: true })).toBe(false);
    expect(showsAlertsLine({ phase: "on" })).toBe(false);
    expect(showsAlertsLine({ phase: "on", message: "Notifications are on." })).toBe(true);
  });
});

describe("Results and Progress", () => {
  it("are one row of tabs as wide as the screen, and the heading does not repeat the tab", () => {
    mockPath = "/parent/learning/progress";
    mockResource = { loading: true, error: "", reload: jest.fn(), data: null };
    const html = draw(<ChildProgress />);
    expect(html).toMatch(/^<section class="page"><nav class="tabs tabs-fill mb-4"/);
    expect(html).toMatch(/aria-current="page"[^>]*>Progress</);
    expect(html).toMatch(/<h1 class="sr-only">/);
    expect(draw(<ParentResults />)).not.toContain("max-w");
  });

  it("are tabs of the student's own menu, so the screen does not draw them again", () => {
    const html = draw(<StudentProgress />);
    expect(html).toMatch(/^<section class="page"><h1 class="sr-only">/);
    expect(html).not.toContain("tabs");
  });
});

describe("the steps of a transfer", () => {
  const steps = (step) => draw(<TransferSteps step={step} t={createTranslator("en")} />);

  it("use the same row of steps as every other form", () => {
    expect(steps(2)).toMatch(/^<ol class="steps"/);
    expect([...steps(2).matchAll(/<li([^>]*)>/g)].map(([, attributes]) => /class="([^"]*)"/.exec(attributes)?.[1] || "")).toEqual(["is-done", "is-now", ""]);
    expect(steps(2)).toContain('aria-current="step"');
    expect(steps(0)).not.toMatch(/is-done|is-now/);
  });
});

describe("the notices page", () => {
  const notice = (patch) => ({ id: "n1", title: "School closed on Friday", preview: "The school stays closed.", publishedAt: "2026-12-01T04:00:00Z", ...patch });
  const page = (sections) => {
    mockResource = { loading: false, error: "", reload: jest.fn(), data: { sections: { actionRequired: [], unread: [], read: [], ...sections } } };
    return draw(<ParentNoticesPage />);
  };

  it("opens a notice from its whole row, without a second button", () => {
    const html = page({ unread: [notice()] });
    expect(linkTo(html, actions(html)[0])).toBe("/parent/notices/n1");
    expect(actions(html)).toHaveLength(1);
    expect(actions(html)[0]).not.toMatch(/Open/);
  });

  it("writes the date once, in the tile", () => {
    expect(words(page({ unread: [notice()] })).match(/Dec/g)).toHaveLength(1);
  });

  it("says when an answer is needed by, and says 'Action Required' once", () => {
    const text = words(page({ actionRequired: [notice({ requiresConsent: true, actionDeadline: "2026-12-20T04:00:00Z" })] }));
    expect(text).toMatch(/Closes Dec 20/);
    expect(text.match(/Action Required/g)).toHaveLength(1);
  });

  it("asks for as many notices as the server gives, not only the newest 20", () => {
    page({});
    expect(mockAsked).toContain("/api/parent/notices?limit=50");
  });
});

describe("opening an alert that came more than once", () => {
  it("reads every copy, so none stays new", () => {
    const [row] = foldAlerts([
      { id: "c", title: "Holiday", body: "Friday", status: "SEEN", createdAt: "2026-12-20T09:00:00Z" },
      { id: "b", title: "Holiday", body: "Friday", status: "READ", createdAt: "2026-12-20T08:00:00Z" },
      { id: "a", title: "Holiday", body: "Friday", status: "UNREAD", createdAt: "2026-12-20T07:00:00Z" },
    ]);
    expect(row.isRead).toBe(true);
    expect(notReadCopies(row).map(({ id }) => id)).toEqual(["c", "a"]);
  });

  it("shows a notice the school posted three times once, though each copy has a page of its own", () => {
    const sent = (id, patch) => ({ id, type: "NOTICE", title: "Writing is open", body: "Send your work.", status: "SEEN", actionUrl: `/parent/notices/${id}`, createdAt: "2026-12-20T09:00:00Z", ...patch });
    const rows = foldAlerts([sent("c"), sent("b"), sent("a")]);
    expect(rows.map((row) => [row.id, row.actionUrl])).toEqual([["c", "/parent/notices/c"]]);
    // The same words about two results stay two: each opens its own card.
    const result = (id) => sent(id, { type: "RESULT", actionUrl: `/parent/learning/cas/${id}` });
    expect(foldAlerts([result("b"), result("a")])).toHaveLength(2);
  });

  it("never folds a question the parent has to answer", () => {
    const ask = (id) => ({ id, type: "CONSENT", title: "May Aarav join the trip?", body: "", status: "SEEN", createdAt: "2026-12-20T09:00:00Z" });
    expect(foldAlerts([ask("b"), ask("a")])).toHaveLength(2);
  });
});

describe("small screens of the parent", () => {
  it("draws the icon of Connect to your child in the middle, above its title", () => {
    const html = draw(<ConnectChildPage />);
    expect(html).toMatch(/class="[^"]*justify-center[^"]*"[^>]*><svg/);
    expect(words(html)).toContain("Connect to your child");
  });

  it("names only the schools a past transfer has, never an empty dash", () => {
    const row = (toSchool) => words(draw(<TransferHistory t={createTranslator("en")} rows={[{ id: "t1", status: "CANCELLED", fromSchool: { name: "Green Villege" }, toSchool, requestedAt: "2026-12-20T09:00:00Z" }]} />));
    expect(row(null)).toContain("Green Villege Cancelled");
    expect(row({ name: "Hill School" })).toContain("Green Villege → Hill School");
  });
});

describe("the notifications page", () => {
  const alert = (patch) => ({ id: "a1", type: "EVENT", title: "Joined: Badminton under 20", body: "Aarav is in Badminton under 20. The school will tell you when it starts.", status: "SEEN", createdAt: new Date().toISOString(), child: { name: "Aarav Adhikari" }, school: { name: "Green Villege" }, ...patch });
  const page = (...notifications) => { mockAlerts = { notifications }; return draw(<ParentNotificationsPage />); };

  it("writes every alert as a row of text, not inside a one-line button", () => {
    const html = page(alert());
    expect(words(html)).toContain("The school will tell you when it starts.");
    expect(html).not.toMatch(/class="[^"]*\bbtn btn-secondary\b[^"]*"[^>]*>(?:(?!<\/button>).)*Badminton/s);
  });

  it("names the child only when the parent has more than one", () => {
    expect(words(page(alert()))).not.toContain("Green Villege");
    mockChildren = [aarav, sita];
    expect(words(page(alert()))).toContain("Aarav Adhikari • Green Villege");
  });

  it("offers a translation on the date's line, outside the alert's own button", () => {
    const html = page(alert());
    expect(actions(html)).toContain("Translate · नेपाली");
    expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*<button/s);
    expect(html).toMatch(/class="notificationFoot">(?:(?!<\/li>).)*notificationTime(?:(?!<\/li>).)*Translate/s);
  });

  it("shows an alert that came three times once", () => {
    const html = page(alert({ id: "c" }), alert({ id: "b" }), alert({ id: "a" }));
    expect(html.match(/<li/g)).toHaveLength(1);
    expect(page(alert({ id: "b" }), alert({ id: "a", body: "Aarav is not in Badminton under 20 any more." })).match(/<li/g)).toHaveLength(2);
  });

  it("names both children when the same alert came for both", () => {
    mockChildren = [aarav, sita];
    const closed = { title: "School closed on Friday", body: "No school on Friday.", actionUrl: "/parent/notices/n1" };
    const html = page(alert({ id: "b", ...closed }), alert({ id: "a", ...closed, child: { name: "Sita Adhikari" } }));
    expect(html.match(/<li/g)).toHaveLength(1);
    expect(words(html)).toContain("Aarav Adhikari, Sita Adhikari • Green Villege");
  });

  it("cuts a long alert only when a tap opens the page that has all of it", () => {
    expect(page(alert({ actionUrl: "/parent/notices/n1" }))).toContain('data-short="true"');
    for (const actionUrl of [undefined, "/parent/notifications"]) expect(page(alert({ actionUrl }))).not.toContain("data-short");
  });
});
