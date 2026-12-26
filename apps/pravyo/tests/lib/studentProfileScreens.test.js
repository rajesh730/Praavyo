// Settings tabs, My Profile and its pages, drawn with sample data.
jest.mock("react", () => {
  const actual = jest.requireActual("react");
  // No browser here, so nothing is fetched: the first empty state gets the data.
  return { ...actual, useState: (initial) => {
    if (initial === null && global.sampleData) { const data = global.sampleData; global.sampleData = null; return [data, () => {}]; }
    return actual.useState(initial);
  } };
});
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: jest.fn() }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh() {}, push() {} }),
  usePathname: () => "/",
  redirect: jest.fn((to) => { throw new Error(`redirect ${to}`); }),
  notFound: jest.fn(() => { throw new Error("not found"); }),
}));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/lib/client/useCalendarPreference", () => ({ __esModule: true, default: jest.fn(() => ({ calendar: "AD", setCalendar: () => {} })) }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));

import { renderToStaticMarkup } from "react-dom/server";
import { getServerSession } from "next-auth";
import { useSession } from "next-auth/react";
import Student from "@/models/Student";
import { GET } from "@/app/api/student/my-details/route";
import SettingsPage from "@/app/student/account/page";
import SectionPage from "@/app/student/journey/[section]/page";
import ProfilePage from "@/app/student/journey/page";
import ConnectSchoolPage from "@/app/student/connect-school/page";
import MyDetailsCard from "@/components/student/MyDetailsCard";
import StudentProfileOverview from "@/components/student/StudentProfileOverview";
import StudentRecords from "@/components/student/StudentRecords";
import TodayPanel from "@/components/dashboard/TodayPanel";
import StudentTodo from "@/components/student/StudentTodo";
import StudentHighlight, { nextEvent } from "@/components/student/StudentHighlight";
import StudentWritingWorkspace, { writingTab } from "@/components/student/StudentWritingWorkspace";
import MyPortfolio, { portfolioFields, SharePortfolio } from "@/components/portfolio/MyPortfolio";
import StudentPublicProfileCard from "@/components/student/StudentPublicProfileCard";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { STUDENT_NAV_LINKS, groupNavLinks, isNavLinkActive } from "@/components/navigation/appNavigation";

const signIn = (extra = {}) => {
  const session = { user: { id: "u1", role: "STUDENT", name: "Sita Rai", ...extra } };
  getServerSession.mockResolvedValue(session);
  useSession.mockReturnValue({ data: session });
};
const settings = async (tab) => renderToStaticMarkup(await SettingsPage({ searchParams: Promise.resolve(tab ? { tab } : {}) }));
const section = (name) => SectionPage({ params: Promise.resolve({ section: name }) });
const draw = (element, data) => { global.sampleData = data; return renderToStaticMarkup(element); };

const history = {
  student: { name: "Sita Rai", grade: "Grade 5" },
  years: [{ year: "2082", yearStart: 2025 }, { year: "2081", yearStart: 2024 }],
  journey: [
    { school: "a", schoolName: "Green School", grade: "Grade 5", academicYear: "2082", academicYearStart: 2025, status: "CURRENT", startedAt: "2025-04-15" },
    { school: "a", schoolName: "Green School", grade: "Grade 4", academicYear: "2081", academicYearStart: 2024, status: "PROMOTED", startedAt: "2024-04-15" },
  ],
  achievements: [{ id: "c1", title: "Certificate", placement: "WINNER", eventTitle: "Spelling Bee", awardedAt: "2025-06-01", academicYearStart: 2025, certificateUrl: "/certificates/c1" }],
  certificates: [
    { id: "c1", title: "Certificate", placement: "WINNER", eventTitle: "Spelling Bee", kind: "EVENT", academicYearStart: 2025, certificateUrl: "/certificates/c1" },
    { id: "c2", title: "Certificate", placement: "PARTICIPANT", eventTitle: "First Aid", kind: "TRAINING", academicYearStart: 2024, certificateUrl: "/certificates/c2" },
  ],
  writings: [{ id: "w1", title: "My River", date: "2025-06-01", academicYearStart: 2025, coverUrl: "/cover.jpg" }],
};
const none = { ...history, years: [], journey: [], achievements: [], certificates: [], writings: [] };

beforeEach(() => { global.sampleData = null; signIn(); });

describe("Settings", () => {
  it("has a tab for each kind of setting", async () => {
    const html = await settings();
    for (const label of ["Personal info", "My school", "Security", "Notifications"]) expect(html).toContain(label);
    signIn({ lifelong: true });
    expect(await settings()).not.toContain("My school");
  });

  it("keeps the school code in the My school tab", async () => {
    signIn({ independent: true });
    expect(await settings("school")).toContain("Get a code and give it to your school");
    expect(await settings("security")).not.toContain("Get a code and give it to your school");
    await expect(ConnectSchoolPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("redirect /student/account?tab=school");
  });

  it("lets only a student without a school edit their details", () => {
    const own = { name: "Sita Rai", grade: "Grade 5", schoolName: "Green School", iemisNumber: "123" };
    expect(draw(<MyDetailsCard />, own)).toContain(">Edit<");
    const managed = draw(<MyDetailsCard />, { ...own, managedBySchool: true });
    expect(managed).toContain("Ask your school to correct it");
    expect(managed).not.toContain(">Edit<");
    expect(draw(<MyDetailsCard part="school" />, { ...own, managedBySchool: true })).toContain("Green School");
  });

  it("returns a school student's details as read only, without the raw section", async () => {
    const query = { select: () => query, populate: () => query, lean: async () => ({ _id: "s1", status: "ACTIVE", name: "Sita Rai", grade: "Grade 5", section: "A", iemisNumber: "123", school: { schoolName: "Green School" } }) };
    Student.findOne.mockReturnValue(query);
    const { data } = await (await GET(new Request("http://localhost/api/student/my-details"))).json();
    expect(data).toMatchObject({ managedBySchool: true, schoolName: "Green School", iemisNumber: "123", gradeNeedsConfirmation: false });
    expect(data).not.toHaveProperty("section");
  });
});

describe("My Profile", () => {
  const profile = (extra) => ({ history, photo: null, entries: [], profile: { visibility: "PRIVATE", headline: "I love rivers" }, ...extra });

  it("shows a small box for each record, and each opens its page", () => {
    const html = draw(<StudentProfileOverview />, profile());
    for (const id of ["schools", "achievements", "certificates", "writing", "portfolio", "talent", "manage"]) expect(html).toContain(`href="/student/journey/${id}"`);
    expect(html).toContain("I love rivers");
    expect(html).toContain("Spelling Bee");
    expect(html).not.toContain("Share");
    expect(draw(<StudentProfileOverview />, profile({ profile: { visibility: "PUBLIC", publicPath: "/students/s1" } }))).toContain("Share");
  });

  it("hides what needs a school until one is connected", async () => {
    signIn({ independent: true });
    const html = draw(<StudentProfileOverview />, profile({ history: none }));
    expect(html).not.toMatch(/Talent Discovery|My schools/);
    expect(html).toContain("Portfolio");
    const quick = renderToStaticMarkup(<TodayPanel role="STUDENT" hasSchool={false} />);
    expect(quick).not.toContain("My result");
    expect(quick).toContain("/student/journey/portfolio");
    await expect(section("talent")).rejects.toThrow("redirect /student/connect-school");
  });

  it("draws every page, with records and without", async () => {
    expect(draw(<StudentRecords kind="schools" />, history)).toContain("Grade 4");
    expect(draw(<StudentRecords kind="achievements" />, history)).toContain("View certificate");
    expect(draw(<StudentRecords kind="writing" />, history)).toContain("/cover.jpg");
    expect(draw(<StudentRecords kind="achievements" />, none)).toContain("No prizes yet");
    const certificates = draw(<StudentRecords kind="certificates" />, history);
    for (const text of ["Winner", "Training", "First Aid", 'href="/certificates/c2"', 'href="/certificates/c2?download=pdf"']) expect(certificates).toContain(text);
    expect(draw(<StudentRecords kind="certificates" />, none)).toContain("No certificates yet");
    expect(draw(<StudentRecords kind="writing" lifelong />, none)).not.toContain("Write something");
    for (const name of ["schools", "achievements", "certificates", "writing", "portfolio", "talent", "manage"]) {
      expect(renderToStaticMarkup(await section(name))).not.toBe("");
    }
    await expect(section("constructor")).rejects.toThrow("not found");
  });

  it("opens the talent page from older notifications", async () => {
    await expect(ProfilePage({ searchParams: Promise.resolve({ section: "talent" }) })).rejects.toThrow("redirect /student/journey/talent");
  });
});

describe("each page says its name once", () => {
  const seen = (html) => html.replace(/<(\w+)[^>]*class="[^"]*sr-only[^"]*"[^>]*>.*?<\/\1>/gs, "");

  it("leaves the name of the part to the tab above it", () => {
    signIn({ school: "s1" });
    const details = { name: "Sita Rai", grade: "Grade 5", schoolName: "Green School", managedBySchool: true };
    expect(seen(draw(<MyDetailsCard />, details))).not.toContain("Personal info");
    expect(seen(draw(<MyDetailsCard part="school" />, details))).not.toContain("My school");
  });

  it("does not call the portfolio a portfolio twice", () => {
    signIn();
    for (const role of ["STUDENT", "TEACHER"]) {
      const html = renderToStaticMarkup(<MyPortfolio role={role} />);
      expect(seen(html)).not.toMatch(/My Portfolio|Professional portfolio/);
      expect(html).toContain("Add to my portfolio");
    }
  });

  it("asks for a headline with an example that fits on a phone", () => {
    signIn();
    const example = /placeholder="(e\.g\.[^"]*)"/.exec(renderToStaticMarkup(<StudentPublicProfileCard />))[1];
    expect(example.length).toBeLessThanOrEqual(28);
  });
});

it("writes a school year in the calendar of its dates", () => {
  signIn({ school: "s1" });
  useCalendarPreference.mockReturnValue({ calendar: "BS" });
  const nepali = draw(<StudentRecords kind="schools" />, { ...history, years: [{ year: "2025", yearStart: 2025 }, { year: "2024", yearStart: 2024 }], journey: history.journey.map((row) => ({ ...row, academicYear: String(row.academicYearStart) })) });
  expect(nepali).toContain("2082");
  expect(nepali).toContain("2081");
  expect(nepali).not.toMatch(/>2025<|2025\s·/);
  useCalendarPreference.mockReturnValue({ calendar: "AD" });
  expect(draw(<StudentRecords kind="schools" />, history)).toMatch(/2025\s· Since April 2025/);
});

it("lists on Home only what is still to do", () => {
  const html = draw(<StudentTodo />, { emailConfirmed: true, gradeNeedsConfirmation: true });
  expect(html).toContain("Confirm your grade");
  expect(html).toContain("Add your parent&#x27;s phone number");
  expect(html).not.toContain("Confirm your email");
  expect(html).toContain("/student/account?tab=school");
});

describe("Writing", () => {
  it("puts each piece under one plain tab", () => {
    expect(writingTab({ status: "DRAFT" })).toBe("DRAFT");
    expect(writingTab({ status: "SUBMITTED" })).toBe("WAITING");
    expect(writingTab({ status: "APPROVED" })).toBe("WAITING"); // chosen, not shown anywhere yet
    expect(writingTab({ status: "SUBMITTED", showOnSchoolWall: true })).toBe("PUBLISHED");
    expect(writingTab({ status: "APPROVED", independent: true })).toBe("PUBLISHED");
    expect(writingTab({ status: "REJECTED" })).toBe("REJECTED");
    expect(writingTab({ status: "SUBMITTED", isTransferredOut: true })).toBe("DRAFT");
  });

  it("opens the editor on its own page", () => {
    const list = renderToStaticMarkup(<StudentWritingWorkspace />);
    expect(list).toContain('href="/student/writing/new"');
    expect(list).not.toContain('aria-label="Title"');
    const editor = renderToStaticMarkup(<StudentWritingWorkspace editId="new" />);
    expect(editor).toContain('aria-label="Title"');
    expect(editor).toContain("School magazine");
  });

  it("never mentions the school wall or magazine to a student without a school", () => {
    const editor = renderToStaticMarkup(<StudentWritingWorkspace editId="new" independent />);
    expect(editor).toContain("Post as public");
    expect(editor).toContain("Save as private");
    expect(editor).not.toMatch(/magazine|school wall|for review/i);
  });
});

describe("Home highlight", () => {
  const now = new Date("2026-12-23T10:00:00Z").getTime();
  it("picks the nearest event the student has joined", () => {
    const events = [
      { _id: "old", date: "2026-12-01", participationStatus: "ENROLLED" },
      { _id: "far", date: "2027-02-01", participationStatus: "ENROLLED" },
      { _id: "near", date: "2027-01-01", participationStatus: "APPROVED" },
      { _id: "notJoined", date: "2026-12-24", participationStatus: null },
      { _id: "cancelled", date: "2026-12-24", participationStatus: "ENROLLED", lifecycleStatus: "CANCELLED" },
    ];
    expect(nextEvent(events, now)._id).toBe("near");
    expect(nextEvent([], now)).toBeNull();
  });

  it("shows nothing when there is nothing to show", () => {
    expect(draw(<StudentHighlight />, { certificate: null, event: null })).toBe("");
    const html = draw(<StudentHighlight />, { certificate: { placement: "WINNER", certificateUrl: "/certificates/c1", title: "Spelling Bee" }, isNew: true, event: null });
    expect(html).toContain("Congratulations!");
    expect(html).toContain("/student/journey/certificates");
  });
});

it("asks only what each kind of portfolio entry needs, and never hides what is filled in", () => {
  expect(portfolioFields({ kind: "SKILL" }).shows("startDate")).toBe(false);
  expect(portfolioFields({ kind: "PROJECT" }).shows("skills")).toBe(true);
  expect(portfolioFields({ kind: "SKILL", startDate: "2025-01-01" }).shows("startDate")).toBe(true);
  expect(portfolioFields({ kind: "SKILL", organisation: "Library" }).organisationLabel).toBe("Organisation");
});

it("keeps School Wall and Magazine under one menu item", () => {
  const item = STUDENT_NAV_LINKS.find((link) => link.name === "Wall & Magazine");
  expect(isNavLinkActive(item, "/student/magazine/issues/1", "")).toBe(true);
  expect(isNavLinkActive(item, "/student/events", "")).toBe(false);
  expect(STUDENT_NAV_LINKS).toHaveLength(9);
  expect(groupNavLinks("STUDENT", STUDENT_NAV_LINKS).some((group) => group.title === "Other")).toBe(false);
});

it("gives a portfolio link only when it would open", () => {
  const draw = (sharing) => renderToStaticMarkup(<SharePortfolio sharing={{ publicPath: "/students/s1", ...sharing }} />);
  expect(draw({ profilePublic: false })).toContain("/student/journey/manage");
  expect(draw({ profilePublic: true })).toContain("Copy public link");
});
