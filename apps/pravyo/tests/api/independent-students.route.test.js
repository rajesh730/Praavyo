// A school, or the student themself, must not reach past what an independent
// account allows. Design: docs/product/independent-student-accounts.md
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/admin/activityLog", () => ({ logActivity: jest.fn() }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { exists: jest.fn(), findOne: jest.fn() } }));
jest.mock("@/models/Parent", () => ({ __esModule: true, default: {} }));
jest.mock("@/lib/students/studentEnrollment", () => ({ ensureActiveAcademicYear: jest.fn() }));
jest.mock("@/models/StudentTransfer", () => ({ __esModule: true, default: { findOne: jest.fn(), create: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn(), updateOne: jest.fn() } }));
jest.mock("@pravyo/db/models/StudentTalentProfile", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), findOneAndUpdate: jest.fn() },
}));
jest.mock("@/lib/talent/talentCatalog", () => ({
  resolveTalentCategories: jest.fn(async () => [{ category: "SPORTS", item: "Football" }]),
}));

jest.mock("@/lib/notifications/tellParents", () => ({ parentsWho: jest.fn(async () => []), tellParents: jest.fn() }));

import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import Student from "@/models/Student";
import User from "@/models/User";
import { parentsWho, tellParents } from "@/lib/notifications/tellParents";
import StudentTransfer from "@/models/StudentTransfer";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import { POST as searchTransfer } from "@/app/api/students/transfer/search/route";
import { POST as requestTransfer } from "@/app/api/students/transfer/route";
import { PATCH as changeStatus } from "@/app/api/students/[id]/status/route";
import { PATCH as saveProfile } from "@/app/api/student/public-profile/route";
import { GET as parentContact } from "@/app/api/students/[id]/parent-contact/route";
import { PATCH as saveTalent } from "@/app/api/student/talent-discovery/route";

const SCHOOL = "507f1f77bcf86cd799439000";
const STUDENT_ID = "507f1f77bcf86cd799439011";

function query(value) {
  const chain = { select: () => chain, populate: () => chain, lean: async () => value, then: (ok, no) => Promise.resolve(value).then(ok, no) };
  return chain;
}
const send = (method, body) =>
  new Request("http://localhost/api/test", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

function independent(extra = {}) {
  return { _id: STUDENT_ID, name: "Sita Rai", grade: "Grade 8", status: "INDEPENDENT", dateOfBirth: new Date("2012-01-05"), save: jest.fn(), ...extra };
}

beforeEach(() => {
  jest.clearAllMocks();
  StudentTransfer.findOne.mockReturnValue(query(null));
});

describe("a school cannot take an independent student without their code", () => {
  beforeEach(() => getServerSession.mockResolvedValue({ user: { id: SCHOOL, role: "SCHOOL_ADMIN", schoolId: SCHOOL, status: "APPROVED" } }));

  it.each(["INDEPENDENT", "MERGED"])("transfer search does not find a %s record", async (status) => {
    Student.findOne.mockReturnValue(query(independent({ status })));
    const res = await searchTransfer(send("POST", { platformStudentId: "STU-2026-123456", dateOfBirth: "2012-01-05" }));
    expect(res.status).toBe(404);
  });

  it("a transfer request is refused and nothing is created", async () => {
    Student.findOne.mockReturnValue(query(independent()));
    const res = await requestTransfer(send("POST", { platformStudentId: "STU-2026-123456", dateOfBirth: "2012-01-05", toGrade: "Grade 8", toRollNumber: "3" }));
    expect(res.status).toBe(404);
    expect(StudentTransfer.create).not.toHaveBeenCalled();
  });

  it("a status change is forbidden, not a crash", async () => {
    const student = independent();
    Student.findOne.mockReturnValue(query(student));
    const res = await changeStatus(send("PATCH", { action: "ACTIVATE" }), { params: Promise.resolve({ id: STUDENT_ID }) });
    expect(res.status).toBe(403);
    expect(student.save).not.toHaveBeenCalled();
  });
});

describe("an independent student's own settings", () => {
  beforeEach(() => {
    getServerSession.mockResolvedValue({ user: { id: STUDENT_ID, role: "STUDENT", status: "INDEPENDENT" } });
    Student.findOne.mockReturnValue(query(independent()));
  });

  it("opens the profile on Praavyo alone, without a parent's phone", async () => {
    expect((await saveProfile(send("PATCH", { visibility: "PRAAVYO", headline: "Hi", bio: "" }))).status).toBe(200);
    expect(Student.updateOne.mock.calls[0][1].$set).toMatchObject({ "publicProfile.visibility": "PRAAVYO", "publicProfile.headline": "Hi" });
  });

  it("makes the profile public alone", async () => {
    expect((await saveProfile(send("PATCH", { visibility: "PUBLIC" }))).status).toBe(200);
    expect(Student.updateOne.mock.calls[0][1].$set["publicProfile.visibility"]).toBe("PUBLIC");
    expect(tellParents).not.toHaveBeenCalled();
  });

  it("needs a parent's yes once a school has the student", async () => {
    Student.findOne.mockReturnValue(query(independent({ status: "ACTIVE", school: SCHOOL })));
    expect((await saveProfile(send("PATCH", { visibility: "PUBLIC" }))).status).toBe(409);
    expect(Student.updateOne).not.toHaveBeenCalled();
  });

  it("asks the parent, and is open only on Praavyo until they answer", async () => {
    Student.findOne.mockReturnValue(query(independent({ status: "ACTIVE", school: SCHOOL })));
    parentsWho.mockResolvedValueOnce([{ _id: "p1" }]);
    expect((await saveProfile(send("PATCH", { visibility: "PUBLIC" }))).status).toBe(200);
    const { $set } = Student.updateOne.mock.calls[0][1];
    expect($set).toMatchObject({ "publicProfile.visibility": "PRAAVYO", "publicProfile.internet": { status: "ASKED" } });
    expect($set).not.toHaveProperty(["publicProfile.bio"]);
    expect(tellParents).toHaveBeenCalledTimes(1);
  });

  it("chooses talents, but cannot switch on the school's talent discovery", async () => {
    StudentTalentProfile.findOne.mockReturnValue(query(null));
    StudentTalentProfile.findOneAndUpdate.mockReturnValue(query({ student: STUDENT_ID, studentOptIn: false, categories: [{ category: "SPORTS", item: "Football" }] }));
    const res = await saveTalent(send("PATCH", { studentOptIn: true, categories: [{ category: "SPORTS", item: "Football" }] }));
    expect(res.status).toBe(200);
    expect(StudentTalentProfile.findOneAndUpdate.mock.calls[0][1].$set).toMatchObject({ studentOptIn: false, categories: [{ category: "SPORTS", item: "Football" }] });
  });

  it("a school's student can still do both", async () => {
    Student.findOne.mockReturnValue(query(independent({ status: "ACTIVE", school: SCHOOL })));
    StudentTalentProfile.findOne.mockReturnValue(query(null));
    StudentTalentProfile.findOneAndUpdate.mockReturnValue(query({ student: STUDENT_ID, studentOptIn: true, categories: [] }));
    expect((await saveProfile(send("PATCH", { visibility: "PRAAVYO", headline: "Hi", bio: "" }))).status).toBe(200);
    expect((await saveTalent(send("PATCH", { studentOptIn: true, categories: [] }))).status).toBe(200);
  });
});

describe("the parent's phone of a public profile", () => {
  const open = () => parentContact(new Request("http://localhost/api/test"), { params: Promise.resolve({ id: STUDENT_ID }) });
  const as = (role) => getServerSession.mockResolvedValue(role && { user: { id: SCHOOL, role } });
  beforeEach(() => {
    User.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ _id: SCHOOL, password: "" }) }) });
    Student.findOne.mockReturnValue(query(independent({ parentContactNumber: "9800000000", phone: "9811111111" })));
  });

  it("is shown to an approved organiser, never with the student's own", async () => {
    as("ORGANIZER");
    const text = await (await open()).text();
    expect(text).toContain("9800000000");
    expect(text).not.toContain("9811111111");
    expect(Student.findOne.mock.calls[0][0]).toMatchObject({ status: "INDEPENDENT", "publicProfile.visibility": { $in: ["PRAAVYO", "PUBLIC"] }, "publicProfile.openByDefault": { $ne: true } });
  });

  it.each([[null, 401], ["STUDENT", 403], ["PARENT", 403], ["TEACHER", 403]])("is refused to %s", async (role, status) => {
    as(role);
    expect((await open()).status).toBe(status);
    expect(Student.findOne).not.toHaveBeenCalled();
  });

  it("is refused to an organiser who is not approved", async () => {
    as("ORGANIZER");
    User.findOne.mockReturnValue({ select: () => ({ lean: async () => null }) });
    expect((await open()).status).toBe(403);
  });

  it("is refused while the organiser still has the starting password", async () => {
    as("ORGANIZER");
    const password = await bcrypt.hash("password@123", 4);
    User.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ _id: SCHOOL, password }) }) });
    expect((await open()).status).toBe(403);
    expect(Student.findOne).not.toHaveBeenCalled();
  });

  it("is closed while the profile is private", async () => {
    as("ORGANIZER");
    Student.findOne.mockReturnValue(query(null));
    expect((await open()).status).toBe(404);
  });
});
