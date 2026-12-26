// The school's seldom used screens: only what is there, in plain words.
import { actions, buttonOf, draw, words } from "../helpers/drawnScreen";
import useIsPhone from "@pravyo/ui/useIsPhone";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "s1", role: "SCHOOL_ADMIN", calendarPreference: "BS" } }, status: "authenticated" }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: jest.fn(() => false) }));

import { activityWords, historyRows } from "@/lib/settings/schoolHistory";
import { YearReport, yearEvents } from "@/components/school/SchoolAnalytics";
import { YearLine } from "@/components/school/AcademicYearManager";
import { GradeList } from "@/components/settings/GradeManagementPanel";
import WebsiteApiKeysPanel, { WebsiteKeys } from "@/components/settings/WebsiteApiKeysPanel";
import { formatRelativeTime } from "@/components/notifications/NotificationUi";
import AppPeriod from "@/components/common/AppPeriod";

const nothing = () => {};
afterEach(() => useIsPhone.mockReturnValue(false));

describe("History", () => {
  const changed = (before, after) => ({ _id: "a1", createdAt: "2026-12-20T09:00:00Z", before, after, performedBy: { name: "System" }, role: "SCHOOL_ADMIN" });

  it("is one list by date, in words a person uses", () => {
    const rows = historyRows(
      [changed({ identity: { mapEmbedUrl: "", phone: "1" }, config: { iemisNumber: "" } }, { identity: { mapEmbedUrl: "https://map", phone: "1" }, config: { iemisNumber: "9" } })],
      [{ id: "st1", type: "Student", title: "Student added", description: "Sita Rai - Grade 3", createdAt: "2026-12-21T09:00:00Z" }],
    );
    expect(rows.map(({ what, about }) => [what, about])).toEqual([
      ["Sita Rai - Grade 3", "Student added"],
      ["School details", "Changed: map, IEMIS number"],
    ]);
  });

  it("leaves out a save that changed nothing, and still names a new field", () => {
    const same = { identity: { phone: "1" } };
    expect(historyRows([changed(same, same)], [])).toEqual([]);
    expect(historyRows([changed({ config: { postalCode: "" } }, { config: { postalCode: "44600" } })], [])[0].about).toBe("Changed: postal code");
  });

  it("names the first four of many changes, and counts the rest", () => {
    const after = Object.fromEntries(["phone", "email", "address", "website", "city", "state"].map((field) => [field, "new"]));
    expect(historyRows([changed({}, after)], [])[0].about).toBe("Changed: phone, email, address, website and 2 more");
  });

  it("says what happened to a student, not a code", () => {
    const log = (patch) => activityWords({ action: "UPDATE", targetType: "Student", ...patch });
    expect(log({ changes: { before: { status: "ACTIVE" }, after: { status: "TRANSFERRED_OUT" } } })).toBe("Transferred out");
    expect(log({ changes: { before: { status: "TRANSFERRED_OUT" }, after: { status: "ACTIVE" } } })).toBe("Transfer undone");
    expect(log({ action: "SUSPEND" })).toBe("Suspended");
    expect(log({})).toBe("Student changed");
    expect(log({ action: "DELETE", targetType: "Teacher" })).toBe("Teacher removed");
    expect(log({ action: "APPROVE", targetType: "ParticipationRequest" })).toBe("Joined an event");
  });
});

describe("the year report", () => {
  const organized = [{ id: "e1", title: "Chess", date: "2026-11-01", status: "ACTIVE", resultsPublished: true }, { id: "e2", title: "Quiz", date: "2026-12-01", status: "CANCELLED" }];
  const participated = [{ id: "e1", title: "Chess", date: "2026-11-01", scope: "SCHOOL" }, { id: "p1", title: "Dance", date: "2026-10-01", scope: "PLATFORM" }];
  const report = (patch) => draw(<YearReport data={{
    years: [{ yearStart: 2026, year: "2083", status: "ACTIVE" }], selectedYearStart: 2026,
    joined: [{ studentId: "1", name: "Sita Rai", grade: "Grade 3", type: "ADMISSION" }, { studentId: "2", name: "Hari Rai", grade: "Grade 4", type: "TRANSFER_IN" }],
    transfers: { incoming: [{ id: "t", studentId: "2", counterpartSchool: "Hill School", date: "2026-10-01" }], outgoing: [] }, left: [], events: { organized, participated }, ...patch,
  }} yearText={(year, name) => name} onYear={nothing} />);

  it("lists an event once, the newest first", () => {
    expect(yearEvents(organized, participated).map(({ title, about }) => [title, about])).toEqual([
      ["Quiz", "School event\u00a0· Cancelled"], ["Chess", "School event\u00a0· Finished"], ["Dance", "Praavyo event"],
    ]);
  });

  it("counts in the headings, and says of a student only what is special", () => {
    const text = words(report());
    expect(text).toContain("Students who came 2");
    expect(text).toContain("Events 3");
    expect(text).toContain("From Hill School");
    expect(text).not.toMatch(/admitted/i);
    expect(text).not.toContain("Students who left");
  });

  it("says so when the year is empty", () => {
    expect(words(report({ joined: [], transfers: {}, events: {} }))).toContain("Nothing recorded for this year yet");
  });
});

describe("a school year that is over", () => {
  it("says what happened in it, without the zeros", () => {
    const text = words(draw(<YearLine name="2082" year={{ status: "CLOSED", summary: { admitted: 4, promoted: 120, retained: 0, graduated: 0, transferredIn: 1, transferredOut: 0 } }} />));
    expect(text).toMatch(/2082.*4 admitted · 120 promoted · 1 transferred in/);
    expect(text).not.toMatch(/\b0\b/);
  });
});

describe("the grades a school has", () => {
  const list = (patch) => draw(<GradeList grades={["Grade 3", "Grade 4"]} counts={{ "Grade 3": 14 }} onRemove={nothing} {...patch} />);

  it("can lose only one without students", () => {
    expect(words(list())).toBe("Grade 3 · 14 students Grade 4");
    expect(list().match(/aria-label="Remove [^"]*"/g)).toEqual(['aria-label="Remove Grade 4"']);
    expect(list({ grades: ["Grade 4"], counts: {} })).not.toContain("Remove");
  });
});

describe("the school's own website", () => {
  it("offers the kit first, and keeps what is for a developer closed", () => {
    const html = draw(<WebsiteApiKeysPanel />);
    const shown = html.replace(/<details[\s\S]*<\/details>/g, "");
    expect(buttonOf(shown, "Download API kit")).toBeDefined();
    expect(words(shown)).not.toMatch(/cURL|endpoint|\/api\/v1/i);
    expect(html).not.toMatch(/<details[^>]*\sopen/);
  });

  it("lists the keys that work, not the old ones", () => {
    const html = draw(<WebsiteKeys keys={[
      { _id: "1", name: "Our website", prefix: "pvk_", lastFour: "9f2a", lastUsedAt: "2026-12-20T09:00:00Z" },
      { _id: "2", name: "Old website", prefix: "pvk_", lastFour: "1111", revokedAt: "2026-12-01T00:00:00Z" },
    ]} onRevoke={nothing} />);
    expect(words(html)).toMatch(/Our website.*Last used Poush 5, 2083/);
    expect(words(html)).not.toContain("Old website");
    expect(actions(html)).toEqual([""]);
  });
});

describe("from one month to another", () => {
  it("names each month once, in the chosen calendar", () => {
    expect(words(draw(<AppPeriod start="2026-12-20" end="2026-12-22" />))).toBe("Poush 2083");
    expect(words(draw(<AppPeriod start="2026-10-20" endWords="Present" />))).toBe("Kartik 2083 – Present");
    expect(draw(<AppPeriod />)).toBe("");
  });
});

describe("how long ago", () => {
  it("falls back to a date in the chosen calendar", () => {
    const old = "2026-02-10T09:00:00Z";
    expect(formatRelativeTime(old, "BS")).toMatch(/^[A-Z][a-z]+ \d+, 20\d\d$/);
    expect(formatRelativeTime(old, "AD")).toMatch(/Feb/);
    expect(formatRelativeTime(new Date().toISOString(), "BS")).toBe("now");
  });
});
