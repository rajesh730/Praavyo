import {
  LIFELONG_STATUSES,
  STUDENT_SIGN_IN_STATUSES,
  isLifelongStudentStatus,
} from "@pravyo/db/studentStatus";
import { buildOwnRecordsLookupForSession, buildStudentLookupForSession } from "@/lib/students/studentIdentity";
import {
  getRoleNavigationLinks,
  LIFELONG_STUDENT_NAV_LINKS,
  STUDENT_NAV_LINKS,
} from "@/components/navigation/appNavigation";

const session = { user: { id: "s1", email: "s1@example.com" } };

describe("lifelong student statuses", () => {
  it("covers graduated and transferred-out students, not suspended or inactive", () => {
    expect(LIFELONG_STATUSES).toEqual(["ALUMNI", "GRADUATED", "TRANSFERRED_OUT"]);
    expect(isLifelongStudentStatus("ALUMNI")).toBe(true);
    expect(isLifelongStudentStatus("transferred_out")).toBe(true);
    expect(isLifelongStudentStatus("ACTIVE")).toBe(false);
    expect(isLifelongStudentStatus("SUSPENDED")).toBe(false);
    expect(isLifelongStudentStatus("INACTIVE")).toBe(false);
  });

  it("lets active, lifelong and independent students sign in", () => {
    expect(STUDENT_SIGN_IN_STATUSES).toEqual(["ACTIVE", "ALUMNI", "GRADUATED", "TRANSFERRED_OUT", "INDEPENDENT"]);
  });
});

describe("own-records lookup", () => {
  it("matches lifelong students for their own records only", () => {
    expect(buildOwnRecordsLookupForSession(session).status).toEqual({ $in: STUDENT_SIGN_IN_STATUSES });
    expect(buildOwnRecordsLookupForSession(session).$or).toEqual(buildStudentLookupForSession(session).$or);
  });

  it("keeps school-life lookups to ACTIVE students", () => {
    expect(buildStudentLookupForSession(session).status).toBe("ACTIVE");
  });
});

describe("lifelong student navigation", () => {
  it("shows only journey, certificates, results and settings", () => {
    expect(LIFELONG_STUDENT_NAV_LINKS.map((link) => link.href).sort()).toEqual(
      ["/student/account", "/student/journey", "/student/journey/certificates", "/student/learning/cas"].sort()
    );
    expect(getRoleNavigationLinks("STUDENT", { lifelong: true })).toBe(LIFELONG_STUDENT_NAV_LINKS);
    // Progress of this year is closed to them, so it is no tab beside the results.
    expect(LIFELONG_STUDENT_NAV_LINKS.some((link) => link.tabs)).toBe(false);
  });

  it("leaves active students' menu unchanged", () => {
    expect(getRoleNavigationLinks("STUDENT")).toBe(STUDENT_NAV_LINKS);
    expect(getRoleNavigationLinks("STUDENT", { lifelong: false })).toBe(STUDENT_NAV_LINKS);
  });
});

describe("lifelong teacher navigation", () => {
  it("keeps only their profile and settings for a teacher who left every school", async () => {
    const { LIFELONG_TEACHER_NAV_LINKS, TEACHER_NAV_LINKS } = await import("@/components/navigation/appNavigation");
    expect(LIFELONG_TEACHER_NAV_LINKS.map((link) => link.href)).toEqual(["/teacher/journey", "/teacher/settings"]);
    expect(getRoleNavigationLinks("TEACHER", { lifelong: true })).toBe(LIFELONG_TEACHER_NAV_LINKS);
    expect(getRoleNavigationLinks("TEACHER")).toBe(TEACHER_NAV_LINKS);
    // Working teachers see their profile too, beside their workspace.
    expect(TEACHER_NAV_LINKS.some((link) => link.href === "/teacher/journey")).toBe(true);
  });
});
