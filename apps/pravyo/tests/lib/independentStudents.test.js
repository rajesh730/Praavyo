// Independent students: a real Praavyo account with no school yet.
// Design: docs/product/independent-student-accounts.md
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));

import mongoose from "mongoose";
import Student from "@/models/Student";
import {
  HIDDEN_FROM_PUBLIC_STATUSES,
  LIFELONG_STATUSES,
  NO_SCHOOL_STATUSES,
  OFF_ROSTER_STATUSES,
  STUDENT_SIGN_IN_STATUSES,
  isIndependentStudentStatus,
  isLifelongStudentStatus,
} from "@pravyo/db/studentStatus";
import {
  getRoleNavigationLinks,
  INDEPENDENT_STUDENT_NAV_LINKS,
  LIFELONG_STUDENT_NAV_LINKS,
  STUDENT_NAV_LINKS,
  getTabLinks,
} from "@/components/navigation/appNavigation";
import { isActiveStudentQuery } from "@/lib/auth/authz";
import { isTalentProfileDiscoverable } from "@/lib/talent/talentDiscovery";
import { buildOwnRecordsLookupForSession, buildStudentLookupForSession } from "@/lib/students/studentIdentity";

const base = {
  firstName: "Sita",
  lastName: "Rai",
  name: "Sita Rai",
  username: "stu-2026-123456",
  password: "hashed",
  grade: "Grade 8",
};

describe("independent student statuses", () => {
  it("lets an independent student sign in, but never a merged or blocked record", () => {
    expect(STUDENT_SIGN_IN_STATUSES).toContain("INDEPENDENT");
    expect(STUDENT_SIGN_IN_STATUSES).not.toContain("BLOCKED");
    expect(STUDENT_SIGN_IN_STATUSES).not.toContain("MERGED");
  });

  it("keeps them off every school roster, and merged and blocked ones off public pages", () => {
    for (const status of NO_SCHOOL_STATUSES) {
      expect(OFF_ROSTER_STATUSES).toContain(status);
      expect(isActiveStudentQuery().status.$nin).toContain(status);
    }
    expect(HIDDEN_FROM_PUBLIC_STATUSES).toEqual(["INACTIVE", "MERGED", "BLOCKED"]);
  });

  it("is not lifelong mode, which means the student left a school", () => {
    expect(isIndependentStudentStatus("independent")).toBe(true);
    expect(isIndependentStudentStatus("ACTIVE")).toBe(false);
    expect(isIndependentStudentStatus(undefined)).toBe(false);
    expect(isLifelongStudentStatus("INDEPENDENT")).toBe(false);
    expect(LIFELONG_STATUSES).not.toContain("INDEPENDENT");
  });
});

describe("independent student record", () => {
  it("is valid without a school or roll number", () => {
    const student = new Student({ ...base, status: "INDEPENDENT", claimedSchool: { name: "Shree School" }, gradeYearStart: 2026 });
    expect(student.validateSync()).toBeUndefined();
    expect(student.claimedSchool.name).toBe("Shree School");
    expect(student.school).toBeUndefined();
  });

  it("still requires a school and roll number for a school's student", () => {
    const errors = new Student({ ...base }).validateSync().errors;
    expect(errors.school).toBeDefined();
    expect(errors.rollNumber).toBeDefined();
  });

  it("cannot become a school's student without that school's details", () => {
    const student = new Student({ ...base, status: "INDEPENDENT" });
    student.status = "ACTIVE";
    expect(Object.keys(student.validateSync().errors).sort()).toEqual(["rollNumber", "school"]);
    student.school = new mongoose.Types.ObjectId();
    student.rollNumber = "12";
    expect(student.validateSync()).toBeUndefined();
  });
});

describe("what an independent student reaches", () => {
  const session = { user: { id: "s1", email: "s1@example.com" } };

  it("opens own records, not school life", () => {
    expect(buildOwnRecordsLookupForSession(session).status.$in).toContain("INDEPENDENT");
    expect(buildStudentLookupForSession(session).status).toBe("ACTIVE");
  });

  it("has the Wall first, and hides every screen that needs a school", () => {
    const open = INDEPENDENT_STUDENT_NAV_LINKS.map((link) => link.href);
    expect(open[0]).toBe("/student/school-wall");
    expect(getTabLinks("STUDENT", INDEPENDENT_STUDENT_NAV_LINKS).map(({ tab }) => tab)).toEqual(["Wall", "Khoj", "Connections", "My Profile"]);
    expect(getTabLinks("STUDENT", STUDENT_NAV_LINKS).map(({ tab }) => tab)).toEqual(["Wall", "Khoj", "My School", "My Profile"]);
    expect(open.sort()).toEqual(["/student/account", "/student/connections", "/student/events", "/student/journey", "/student/journey/certificates", "/student/khoj", "/student/learn", "/student/magazine", "/student/messages", "/student/notices", "/student/school-wall", "/student/writing"]);
    expect(getRoleNavigationLinks("STUDENT", { independent: true })).toBe(INDEPENDENT_STUDENT_NAV_LINKS);
    expect(getRoleNavigationLinks("STUDENT", { lifelong: true })).toBe(LIFELONG_STUDENT_NAV_LINKS);
    expect(getRoleNavigationLinks("STUDENT", { independent: undefined })).toBe(STUDENT_NAV_LINKS);
  });

  it("is never discoverable by organisers, even with an old opt-in", () => {
    const profile = { studentOptIn: true };
    for (const status of [...HIDDEN_FROM_PUBLIC_STATUSES, "INDEPENDENT"]) {
      expect(isTalentProfileDiscoverable(profile, { status })).toBe(false);
    }
    expect(isTalentProfileDiscoverable(profile, { status: "ACTIVE" })).toBe(true);
    expect(isTalentProfileDiscoverable(profile, { status: "ALUMNI" })).toBe(true);
  });
});
