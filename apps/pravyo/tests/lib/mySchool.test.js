import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/lib/client/useWorkIndicators", () => ({ __esModule: true, default: () => ({ getIndicator: () => ({ count: 0 }), getCount: () => 0 }) }));
jest.mock("@/lib/khoj/topics", () => ({ researchHome: jest.fn() }));
jest.mock("@/lib/notifications/studentNotifications", () => ({ getStudentNotificationPayload: jest.fn() }));
jest.mock("@/lib/exams/casPublished", () => ({ findPublishedReports: jest.fn() }));

import ScreenTabs from "@/components/navigation/ScreenTabs";
import StudentTopNav from "@/components/navigation/StudentTopNav";
import { INDEPENDENT_STUDENT_NAV_LINKS, LIFELONG_STUDENT_NAV_LINKS, STUDENT_NAV_LINKS, getTopLinks, isNavLinkActive } from "@/components/navigation/appNavigation";
import { SchoolRow, eventsToJoin } from "@/components/student/SchoolRows";
import { newFromSchool, waitingWork } from "@/lib/students/mySchool";

const NOW = new Date("2027-01-01T06:00:00Z").getTime();
const daysAgo = (days) => new Date(NOW - days * 86400000).toISOString();

describe("the student's row in the top bar", () => {
  const names = (links) => getTopLinks("STUDENT", links).shown.map(({ tab }) => tab);

  it("has the daily screens, by what the student has", () => {
    expect(names(STUDENT_NAV_LINKS)).toEqual(["Wall", "Khoj", "Learn", "Events", "My School"]);
    expect(names(INDEPENDENT_STUDENT_NAV_LINKS)).toEqual(["Wall", "Khoj", "Learn", "Events", "Connections"]);
    expect(names(LIFELONG_STUDENT_NAV_LINKS)).toEqual(["Results"]);
  });

  it("loses no screen: the rest is behind More, and My Profile is Me", () => {
    for (const links of [STUDENT_NAV_LINKS, INDEPENDENT_STUDENT_NAV_LINKS, LIFELONG_STUDENT_NAV_LINKS]) {
      const { shown, more } = getTopLinks("STUDENT", links);
      expect([...shown, ...more].map(({ href }) => href).concat("/student/journey").sort()).toEqual(links.map(({ href }) => href).sort());
    }
    expect(getTopLinks("STUDENT", STUDENT_NAV_LINKS).more.map(({ name }) => name)).toEqual(["Messages", "My Writing", "Certificates", "Magazine", "Search", "Write to my school", "Settings"]);
  });

  it("marks one place at a time", () => {
    const lit = (path) => [...renderToStaticMarkup(<StudentTopNav links={STUDENT_NAV_LINKS} isActive={(link) => isNavLinkActive(link, path, "")} name="Sita" />).matchAll(/topnav-item is-active/g)].length;
    for (const path of ["/student/school-wall", "/student/learning/progress", "/student/journey", "/student/journey/certificates", "/student/magazine"]) expect([path, lit(path)]).toEqual([path, 1]);
  });
});

it("shows one open tab of My School on each of its screens", () => {
  const open = (path) => [...renderToStaticMarkup(<ScreenTabs links={STUDENT_NAV_LINKS} pathname={path} />).matchAll(/aria-current="page"[^>]*>([^<]*)/g)].map(([, name]) => name);
  expect(["/student/my-school", "/student/notices", "/student/learning/cas", "/student/learning/progress", "/student/school-events"].map(open)).toEqual([["Today"], ["Notices"], ["Results"], ["Results"], ["Events"]]);
});

describe("Today in My School", () => {
  it("has the school's own news only, newest first, and each result once", () => {
    const rows = newFromSchool([
      { noticeType: "SCHOOL", title: "Holiday", publishedAt: daysAgo(2), href: "/student/notices" },
      { noticeType: "DESK", title: "Praavyo Desk", publishedAt: daysAgo(0), href: "/student/school-wall" },
      { noticeType: "EVENT", title: "Art camp", from: "Himal Art", publishedAt: daysAgo(0), href: "/x" },
      { noticeType: "RESULT", title: "Result published", publishedAt: daysAgo(1), href: "/student/learning/cas/r1" },
      { noticeType: "SCHOOL", title: "Old", publishedAt: daysAgo(40), href: "/student/notices" },
    ], [{ _id: "r1", snapshot: { examTitle: "Second Term" }, publishedAt: daysAgo(1) }], NOW);
    expect(rows.map(({ kind, title, href }) => [kind, title, href])).toEqual([["Result", "Second Term", "/student/learning/cas/r1"], ["Notice", "Holiday", "/student/notices"]]);
  });

  it("puts the student's own turn first, and never what is finished", () => {
    const rows = waitingWork({
      writings: [
        { _id: "a", title: "With school", status: "SUBMITTED" },
        { _id: "b", title: "On the wall", status: "SUBMITTED", showOnSchoolWall: true },
        { _id: "c", title: "Sent back", status: "REJECTED" },
        { _id: "d", title: "My water", status: "APPROVED", isPublished: true, topic: "t2" },
      ],
      topics: [{ id: "t1", title: "Air", open: true, lastDay: "2027-01-15" }, { id: "t2", title: "Water", open: true }, { id: "t3", title: "Closed", open: false }],
    });
    expect(rows.map(({ who, title }) => [who, title])).toEqual([["YOU", "Sent back"], ["YOU", "Air"], ["SCHOOL", "With school"]]);
    expect(rows[0].href).toBe("/student/writing/c");
    expect(waitingWork({})).toEqual([]);
  });

  it("offers only events the student can join now", () => {
    const event = { _id: "e", title: "Quiz", canRequest: true, eventStatus: "OPEN", eventScope: "SCHOOL" };
    const list = [event, { ...event, _id: "joined", participationStatus: "ENROLLED" }, { ...event, _id: "full", eventStatus: "FULL" }, { ...event, _id: "managed", canRequest: false }, { ...event, _id: "praavyo", eventScope: "PLATFORM" }];
    expect(eventsToJoin(list).map(({ href }) => href)).toEqual(["/student/events/e", "/student/events/praavyo"]);
    expect(eventsToJoin(list, { ownSchool: true })).toHaveLength(1);
    expect(eventsToJoin(undefined)).toEqual([]);
  });

  it("says whose turn it is", () => {
    const html = renderToStaticMarkup(<SchoolRow row={{ who: "SCHOOL", kind: "WRITING", title: "River", text: "Your school is reading it", href: "/student/writing" }} />);
    expect(html).toContain("School");
    expect(html).toContain("Your school is reading it");
  });
});
