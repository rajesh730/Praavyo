// School, teacher and parent Home, their menus and the teacher's own pages.
jest.mock("react", () => {
  const actual = jest.requireActual("react");
  return { ...actual, useState: (initial) => {
    if (initial === null && global.sampleData) { const data = global.sampleData; global.sampleData = null; return [data, () => {}]; }
    return actual.useState(initial);
  } };
});
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: jest.fn(() => ({ data: { user: { role: "TEACHER", name: "Ram Rai" } } })) }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
  redirect: jest.fn((to) => { throw new Error(`redirect ${to}`); }),
  notFound: jest.fn(() => { throw new Error("not found"); }),
}));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@/components/parent/ParentAppContext", () => ({ useParentApp: () => ({ t: (key) => key, simpleMode: false }), useParentResource: jest.fn(), useParentFetch: jest.fn() }));

import { renderToStaticMarkup } from "react-dom/server";
import { getServerSession } from "next-auth";
import { SCHOOL_NAV_LINKS, STUDENT_NAV_LINKS, TEACHER_NAV_LINKS, getTabLinks, groupNavLinks, isNavLinkActive, isOwnScreen, linkHrefs, linkIndicator } from "@/components/navigation/appNavigation";
import ScreenTabs from "@/components/navigation/ScreenTabs";
import { SchoolAtAGlance, comingUp, gradeRows } from "@/components/dashboard/DashboardOverview";
import { movements } from "@/components/school/SchoolAnalytics";
import OverviewTab, { MarksToEnter } from "@/components/teacher/workspace/OverviewTab";
import TeacherProfileOverview from "@/components/teacher/profile/TeacherProfileOverview";
import { TeacherSchools } from "@/components/teacher/profile/TeacherProfilePart";
import TeacherSectionPage from "@/app/teacher/journey/[section]/page";
import TeacherSettingsPage from "@/app/teacher/settings/page";
import { LatestResult } from "@/app/parent/page";
import { NewestResult } from "@/components/student/StudentResultCard";

const draw = (element, data) => { global.sampleData = data || null; return renderToStaticMarkup(element); };
const signIn = (extra = {}) => getServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER", name: "Ram Rai", ...extra } });
beforeEach(() => { global.sampleData = null; signIn(); });

describe("menus", () => {
  const active = (links, path, tab) => links.filter((link) => isNavLinkActive(link, path, tab)).map((link) => link.name);

  it("is shorter, and every earlier screen is still reachable", () => {
    expect(SCHOOL_NAV_LINKS).toHaveLength(13);
    expect(TEACHER_NAV_LINKS).toHaveLength(10);
    const school = SCHOOL_NAV_LINKS.flatMap(linkHrefs);
    for (const tab of ["students", "sections", "subjects", "student-transfers", "inquiries", "teachers", "talent-discovery", "school-events", "platform-events", "notices", "magazine", "gallery", "showcase", "feedback", "settings", "history"]) {
      expect(school).toContain(`/school/dashboard?tab=${tab}`);
    }
    for (const path of ["/school/dashboard", "/school/exams", "/school/guardians", "/school/messages", "/school/certificates"]) expect(school).toContain(path);
    const teacher = TEACHER_NAV_LINKS.flatMap(linkHrefs);
    for (const path of ["/teacher/verifications", "/teacher/magazine", "/teacher/school-wall", "/teacher/journey", "/teacher/settings"]) expect(teacher).toContain(path);
  });

  it("puts every item in a named group, and four on the phone bar", () => {
    for (const [role, links] of [["SCHOOL_ADMIN", SCHOOL_NAV_LINKS], ["TEACHER", TEACHER_NAV_LINKS], ["STUDENT", STUDENT_NAV_LINKS]]) {
      expect(groupNavLinks(role, links).map((group) => group.title)).not.toContain("Other");
      expect(getTabLinks(role, links)).toHaveLength(4);
    }
  });

  it("marks exactly one item as current", () => {
    expect(active(SCHOOL_NAV_LINKS, "/school/dashboard", null)).toEqual(["Home"]);
    expect(active(SCHOOL_NAV_LINKS, "/school/dashboard", "report")).toEqual(["Home"]);
    expect(active(SCHOOL_NAV_LINKS, "/school/dashboard", "student-transfers")).toEqual(["Students"]);
    expect(active(SCHOOL_NAV_LINKS, "/school/messages", null)).toEqual(["Inbox"]);
    expect(active(TEACHER_NAV_LINKS, "/teacher/dashboard", "students")).toEqual(["Students"]);
    expect(active(TEACHER_NAV_LINKS, "/teacher/settings", "security")).toEqual(["Settings"]);
    expect(active(TEACHER_NAV_LINKS, "/teacher/journey/portfolio", null)).toEqual(["My Profile"]);
  });

  it("has every kind of event in one row of tabs, not tabs inside tabs", () => {
    const events = SCHOOL_NAV_LINKS.find((link) => link.name === "Events");
    expect(events.tabs.map(([label]) => label)).toEqual(["School events", "Programs", "Praavyo events", "Trainings"]);
    const open = (tab, section) => /aria-current="page"[^>]*>([^<]*)/.exec(renderToStaticMarkup(<ScreenTabs links={SCHOOL_NAV_LINKS} pathname="/school/dashboard" currentTab={tab} section={section} />))[1];
    expect(open("school-events", null)).toBe("School events");
    expect(open("school-events", "programs")).toBe("Programs");
    expect(open("platform-events", null)).toBe("Praavyo events");
    expect(open("platform-events", "trainings")).toBe("Trainings");
    // The number on the menu counts each kind once.
    expect(linkIndicator(events, () => ({ count: 1, tone: "new" })).count).toBe(2);
  });

  it("adds up the badges of joined screens", () => {
    const counts = { "school.parentMessages": 2, "school.inquiries": 3 };
    const inbox = SCHOOL_NAV_LINKS.find((link) => link.name === "Inbox");
    expect(linkIndicator(inbox, (key) => ({ count: counts[key] || 0, tone: "new" })).count).toBe(5);
    expect(linkIndicator(inbox, () => ({ count: 0 }))).toBeUndefined();
  });

  it("draws the tab row only above joined screens, and not for other roles", () => {
    const row = (links, pathname, currentTab) => renderToStaticMarkup(<ScreenTabs links={links} pathname={pathname} currentTab={currentTab} />);
    expect(row(SCHOOL_NAV_LINKS, "/school/messages", null)).toContain("Inquiries");
    expect(row(TEACHER_NAV_LINKS, "/school/messages", null)).toBe("");
    expect(row(SCHOOL_NAV_LINKS, "/school/dashboard", null)).toBe("");
  });

  it("keeps the top bar still while the tabs of one item change, and offers a way back only deeper inside", () => {
    const own = (role, links, pathname, tab) => getTabLinks(role, links).some((link) => isOwnScreen(link, pathname, tab));
    const student = (pathname) => own("STUDENT", STUDENT_NAV_LINKS, pathname, null);
    expect([student("/student/learning/cas"), student("/student/learning/progress")]).toEqual([true, true]);
    expect([student("/student/learning/cas/r1"), student("/student/events")]).toEqual([false, false]);
    const school = (tab, pathname = "/school/dashboard") => own("SCHOOL_ADMIN", SCHOOL_NAV_LINKS, pathname, tab);
    expect([school(null), school("students"), school("report"), school("register-student")]).toEqual([true, true, false, false]);
    // A part named by `?tab=` outside the dashboards is still the same screen.
    expect(isOwnScreen({ href: "/student/account" }, "/student/account", "security")).toBe(true);
  });

  it("marks Notices while the school follows who has read one", () => {
    expect(active(SCHOOL_NAV_LINKS, "/school/notices/n1/delivery", null)).toEqual(["Notices"]);
  });

  it("keeps a student's progress, and each result, under Result", () => {
    const open = (pathname) => [
      active(STUDENT_NAV_LINKS, pathname, null).join(),
      /aria-current="page"[^>]*>([^<]*)/.exec(renderToStaticMarkup(<ScreenTabs links={STUDENT_NAV_LINKS} pathname={pathname} />))?.[1],
    ];
    expect(open("/student/learning/cas")).toEqual(["My Result", "Results"]);
    expect(open("/student/learning/cas/r1")).toEqual(["My Result", "Results"]);
    expect(open("/student/learning/progress")).toEqual(["My Result", "Progress"]);
    // One magazine is a page of its own, with the way back above it.
    expect(open("/student/magazine/m1")).toEqual(["Wall & Magazine", undefined]);
  });
});

describe("School Home", () => {
  it("shows the three nearest events, and hides what is empty", () => {
    const events = comingUp([{ id: "a", title: "Quiz", date: "2027-02-01", scope: "PLATFORM" }, { id: "b", title: "Sports", date: "2027-01-01" }], [{ _id: "c", title: "Dance", date: "2027-01-15" }, { _id: "d", title: "Late", date: "2027-05-01" }]);
    expect(events.map((event) => event.title)).toEqual(["Sports", "Dance", "Quiz"]);
    expect(events[2].href).toContain("platform-events");
    expect(draw(<SchoolAtAGlance />, { events: [], grades: [] })).toBe("");
    expect(draw(<SchoolAtAGlance />, { events, grades: [{ name: "Grade 1", count: 12 }] })).toContain("12 in all");
  });

  it("lists each grade once, in school order", () => {
    expect(gradeRows([{ gradeName: "Grade 10", count: 1 }, { gradeName: "5", count: 2 }, { gradeName: "Grade 5", count: 3 }, { gradeName: "Nursery", count: 4 }, { gradeName: null, count: 9 }]).map((row) => [row.name, row.count]))
      .toEqual([["Nursery", 4], ["Grade 5", 5], ["Grade 10", 1]]);
  });

  it("lists a transferred student once, with the other school", () => {
    const rows = movements([{ studentId: "1", name: "Sita", type: "TRANSFER_IN" }], [{ id: "x", studentId: "1", counterpartSchool: "Hill School" }, { id: "y", studentId: "2", studentName: "Hari", counterpartSchool: "Lake School" }], "TRANSFER_IN");
    expect(rows.map((row) => [row.name, row.transfer.counterpartSchool])).toEqual([["Sita", "Hill School"], ["Hari", "Lake School"]]);
  });
});

describe("Teacher", () => {
  const workspace = {
    examAccess: [
      { examId: "e1", subjectId: "s1", exam: "First Term", grade: "Grade 3", subject: "Maths", publishStatus: "DRAFT" },
      { examId: "e0", subjectId: "s1", exam: "Old Term", grade: "Grade 3", subject: "Maths", publishStatus: "PUBLISHED" },
    ],
    internalOpen: 2,
    assignments: [{ grade: "Grade 3", assignmentType: "CLASS_TEACHER" }],
    students: [{ grade: "Grade 3" }],
  };

  it("shows both kinds of marks to enter, and nothing when there are none", () => {
    const html = renderToStaticMarkup(<MarksToEnter workspace={workspace} />);
    expect(html).toContain("First Term");
    expect(html).toContain("2 subjects open");
    expect(html).not.toContain("Old Term");
    expect(renderToStaticMarkup(<MarksToEnter workspace={{ examAccess: [], internalOpen: 0 }} />)).toBe("");
    expect(renderToStaticMarkup(<OverviewTab workspace={workspace} />)).toContain("1 student<");
  });

  it("opens the marks from anywhere on the row, and never cuts the subject", () => {
    const rows = [...draw(<MarksToEnter workspace={workspace} />).matchAll(/<(a|button)\b([^>]*)>(.*?)<\/\1>/gs)].map(([, tag, attributes, inner]) => ({ tag, attributes, inner }));
    expect(rows).toHaveLength(2);
    expect(rows[0].attributes).toContain('href="/teacher/exams/internal"');
    expect(rows[0].inner).toContain("Internal Exam");
    expect(rows[1].tag).toBe("button");
    expect(rows[1].inner).toContain("Maths\u00a0· Grade 3");
    for (const { attributes, inner } of rows) {
      expect(attributes).toContain("list-row");
      expect(inner).not.toContain("truncate");
    }
  });

  it("has a profile of small boxes", () => {
    const html = draw(<TeacherProfileOverview />, {
      teacher: { name: "Ram Rai", publicProfile: { visibility: "PUBLIC", publicPath: "/teachers/t1", headline: "Science" } },
      schools: [{ id: "m1", schoolName: "Green School", status: "ACTIVE", designation: "Teacher", roles: [] }], certificates: [], entries: [],
    });
    for (const text of ["Green School", "Science", "Share", "/teacher/journey/manage", "/teacher/journey/portfolio", "/teacher/journey/certificates"]) expect(html).toContain(text);
    expect(renderToStaticMarkup(<TeacherSchools schools={[{ id: "m1", schoolName: "Green School", status: "LEFT", roles: [{ type: "CLASS_TEACHER", grade: "Grade 3" }] }]} />)).toContain("Class teacher\u00a0· Grade 3");
  });

  it("opens each profile page and settings tab", async () => {
    const section = (name) => TeacherSectionPage({ params: Promise.resolve({ section: name }) });
    for (const name of ["schools", "certificates", "portfolio", "share", "manage"]) expect(renderToStaticMarkup(await section(name))).not.toBe("");
    await expect(section("constructor")).rejects.toThrow("not found");
    const settings = async (tab) => renderToStaticMarkup(await TeacherSettingsPage({ searchParams: Promise.resolve({ tab }) }));
    expect(await settings("security")).toMatch(/password/i);
    expect(await settings()).toContain("Notifications");
    signIn({ lifelong: true });
    expect(await settings("notifications")).not.toContain("Notifications");
  });
});

describe("the newest result on Home, CAS or Internal Exam", () => {
  const parent = (over) => renderToStaticMarkup(<LatestResult t={(key) => key} calendar="AD" result={{ id: "r1", examTitle: "First Term", grade: "Grade 3", year: "2082", gpa: 3.6, publishedAt: null, ...over }} />);
  const student = (snapshot, props) => renderToStaticMarkup(<NewestResult
    reports={[{ _id: "r1", snapshot: { examTitle: "First Term", student: { grade: "Grade 3" }, academicYear: { label: "2083" }, gpa: 3.6, ...snapshot } }]} {...props}
  />);

  it("shows the exam and the card's GPA", () => {
    for (const text of ["First Term", "GPA 3.60", "/parent/learning/cas/r1"]) expect(parent()).toContain(text);
    for (const text of ["First Term", "Grade 3\u00a0· 2083\u00a0· GPA 3.60", "/student/learning/cas/r1"]) expect(student()).toContain(text);
  });

  it("leaves the GPA out while a subject is NG", () => {
    expect(parent({ gpa: null })).not.toContain("GPA");
    expect(student({ gpa: null })).not.toContain("GPA");
  });

  it("says when there is no result yet, and doesn't say so when the results couldn't be loaded", () => {
    expect(student({}, { reports: null })).toContain("Checking for results");
    expect(student({}, { reports: [] })).toContain("No result published yet");
    const failed = student({}, { reports: null, failed: true });
    expect(failed).toContain("Couldn&#x27;t load your result");
    expect(failed).toContain('href="/student/learning/cas"');
  });
});
