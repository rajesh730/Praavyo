// Joining Praavyo without a school. Design: docs/product/independent-student-accounts.md
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/freeTraining/emailTraining", () => ({ emailTraining: jest.fn(async () => ({})) }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("next/server", () => ({ ...jest.requireActual("next/server"), after: (task) => task() }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendStudentWelcomeEmail: jest.fn(async () => ({ success: false })) }));
jest.mock("@/lib/notifications/adminNotifications", () => ({ notifyAdminsOfStudent: jest.fn() }));
jest.mock("@/lib/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn() }));
jest.mock("@/models/PlatformSetting", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { exists: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { exists: jest.fn(), find: jest.fn() } }));
jest.mock("@/models/Student", () => ({
  __esModule: true,
  default: { exists: jest.fn(), create: jest.fn(), findOne: jest.fn(), updateOne: jest.fn() },
}));

import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import PlatformSetting from "@/models/PlatformSetting";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import { notifyAdminsOfStudent } from "@/lib/notifications/adminNotifications";
import { emailTraining } from "@/lib/freeTraining/emailTraining";
import { sendStudentWelcomeEmail } from "@/lib/infrastructure/emailService";
import { GET, POST } from "@/app/api/student/register/route";
import { PATCH as saveDetails } from "@/app/api/student/my-details/route";
import {
  SELF_SIGNUP_GRADES,
  currentSchoolYearStart,
  needsGradeConfirmation,
} from "@pravyo/core/independentStudents";

const chain = (value) => {
  const c = { select: () => c, limit: () => c, lean: async () => value };
  return c;
};
const send = (body, method = "POST") =>
  new Request("http://localhost/api/student/register", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const setOpen = (open) => PlatformSetting.findOne.mockReturnValue(chain(open === null ? null : { governance: { independentStudentSignup: open } }));
const form = (extra = {}) => ({ firstName: " Sita ", lastName: "Rai", email: "Sita@Example.com", grade: "Grade 8", parentPhone: "9841000000", password: "my-own-pass", ...extra });

beforeEach(() => {
  jest.clearAllMocks();
  applyRateLimit.mockResolvedValue({ ok: true });
  setOpen(true);
  Student.exists.mockResolvedValue(null);
  Teacher.exists.mockResolvedValue(null);
  User.exists.mockResolvedValue(null);
  User.find.mockReturnValue(chain([]));
  Student.create.mockImplementation(async (doc) => ({ _id: "s1", ...doc }));
});

describe("grades and school years", () => {
  it("offers school grades and four bachelor years", () => {
    expect(SELF_SIGNUP_GRADES[0]).toBe("Nursery");
    expect(SELF_SIGNUP_GRADES.at(-1)).toBe("Bachelor - 4th year");
    expect(SELF_SIGNUP_GRADES).toHaveLength(19);
  });

  it("preserves bachelor years in the actual student schema", () => {
    const RealStudent = jest.requireActual("@/models/Student").default;
    for (const grade of SELF_SIGNUP_GRADES.slice(-4)) {
      expect(new RealStudent({ grade }).grade).toBe(grade);
    }
    expect(new RealStudent({ grade: "Grade 8" }).grade).toBe("Grade 8");
  });

  it("asks for the grade again when a new school year begins in Baisakh", () => {
    const march = new Date(2027, 2, 10);
    const may = new Date(2027, 4, 10);
    expect(currentSchoolYearStart(march)).toBe(2026);
    expect(currentSchoolYearStart(may)).toBe(2027);
    expect(needsGradeConfirmation({ gradeYearStart: 2026 }, march)).toBe(false);
    expect(needsGradeConfirmation({ gradeYearStart: 2026 }, may)).toBe(true);
    expect(needsGradeConfirmation({}, march)).toBe(true);
  });
});

describe("sign-up", () => {
  it("takes Grade 11, 12 and each bachelor year", async () => {
    for (const grade of ["Grade 11", "Grade 12", "Bachelor - 1st year", "Bachelor - 2nd year", "Bachelor - 3rd year", "Bachelor - 4th year"]) {
      expect((await POST(send(form({ grade })))).status).toBe(201);
      expect(Student.create.mock.calls.at(-1)[0].grade).toBe(grade);
    }
    expect((await POST(send(form({ grade: "Grade 13" })))).status).toBe(400);
  });

  it("welcomes a new student by email, once, and joins them even if it fails", async () => {
    expect((await POST(send(form()))).status).toBe(201);
    expect(sendStudentWelcomeEmail.mock.calls).toEqual([["sita@example.com", { name: "Sita Rai" }]]);
    await Promise.resolve();
    expect(emailTraining.mock.calls).toEqual([[[{ email: "sita@example.com" }]]]);
    expect(notifyAdminsOfStudent.mock.calls).toEqual([[{ id: "s1", name: "Sita Rai", grade: "Grade 8" }]]);
    Student.exists.mockResolvedValue({ _id: "other" });
    expect((await POST(send(form()))).status).toBe(409);
    expect(sendStudentWelcomeEmail).toHaveBeenCalledTimes(1);
  });

  it("is closed unless Praavyo opens it", async () => {
    setOpen(null);
    expect((await (await GET()).json()).data.open).toBe(false);
    expect((await POST(send(form()))).status).toBe(403);
    expect(Student.create).not.toHaveBeenCalled();
  });

  it("creates one independent account with no school or roll number", async () => {
    const res = await POST(send(form({ schoolName: "Shree School", phone: "9800000000", status: "ACTIVE", school: "abc", iemisNumber: "1" })));
    const body = await res.json();
    expect(res.status).toBe(201);
    const doc = Student.create.mock.calls[0][0];
    expect(doc).toMatchObject({
      firstName: "Sita", lastName: "Rai", name: "Sita Rai", email: "sita@example.com", grade: "Grade 8",
      phone: "9800000000", parentContactNumber: "9841000000", status: "INDEPENDENT", claimedSchool: { name: "Shree School", school: null },
    });
    expect(doc.gradeYearStart).toBe(currentSchoolYearStart());
    for (const field of ["school", "rollNumber", "iemisNumber", "parentName"]) expect(doc[field]).toBeUndefined();
    expect(doc.username).toBe(doc.platformStudentId.toLowerCase());
    expect(await bcrypt.compare("my-own-pass", doc.password)).toBe(true);
    expect(body.data.platformStudentId).toBe(doc.platformStudentId);
    expect(JSON.stringify(body)).not.toContain(doc.password);
  });

  it("works without phone and school name", async () => {
    expect((await POST(send(form()))).status).toBe(201);
    expect(Student.create.mock.calls[0][0].phone).toBeUndefined();
  });

  it("keeps a middle name, and puts it in the full name", async () => {
    expect((await POST(send(form({ middleName: " Kumari " })))).status).toBe(201);
    expect(Student.create.mock.calls[0][0]).toMatchObject({ firstName: "Sita", middleName: "Kumari", lastName: "Rai", name: "Sita Kumari Rai" });
  });

  it("accepts Nepali names", async () => {
    expect((await POST(send(form({ firstName: "सीता", lastName: "राई" })))).status).toBe(201);
  });

  it.each([
    ["no first name", { firstName: " " }],
    ["no last name", { lastName: "" }],
    ["a bad email", { email: "sita" }],
    ["no grade", { grade: "" }],
    ["a grade above 12", { grade: "Grade 13" }],
    ["bachelor without a year", { grade: "Bachelor" }],
    ["a fifth bachelor year", { grade: "Bachelor - 5th year" }],
    ["a short password", { password: "short" }],
    ["the shared starting password", { password: "password@123" }],
    ["a bad phone", { phone: "abc" }],
    ["no email", { email: "" }],
    ["a parent's phone that is not a number", { parentPhone: "To be added" }],
    ["values that are not text", { email: { $ne: null } }],
  ])("refuses %s", async (_label, extra) => {
    expect((await POST(send(form(extra)))).status).toBe(400);
    expect(Student.create).not.toHaveBeenCalled();
  });

  it("does not need the parent's phone", async () => {
    expect((await POST(send(form({ parentPhone: "" })))).status).toBe(201);
    expect(Student.create.mock.calls[0][0].parentContactNumber).toBeUndefined();
  });

  it.each([["student", Student], ["teacher", Teacher], ["school", User]])("refuses an email a %s already uses", async (_label, Model) => {
    Model.exists.mockResolvedValue({ _id: "x" });
    expect((await POST(send(form()))).status).toBe(409);
    expect(Student.create).not.toHaveBeenCalled();
  });

  it("answers clearly when the same form is sent twice at once", async () => {
    Student.create.mockRejectedValue(Object.assign(new Error("dup"), { code: 11000, keyPattern: { email: 1 } }));
    expect((await POST(send(form()))).status).toBe(409);
  });

  it("limits how many accounts one connection can make", async () => {
    applyRateLimit.mockResolvedValue({ ok: false, retryAfter: 60 });
    expect((await POST(send(form()))).status).toBe(429);
  });
});

describe("a student's own details", () => {
  const student = { _id: "s1", status: "INDEPENDENT", firstName: "Sita", lastName: "Rai", name: "Sita Rai", grade: "Grade 8", platformStudentId: "STU-2026-1" };
  beforeEach(() => {
    getServerSession.mockResolvedValue({ user: { id: "s1", role: "STUDENT" } });
    Student.findOne.mockReturnValue(chain(student));
  });

  it("can be corrected before a school connects, and confirms the grade for this year", async () => {
    const res = await saveDetails(send({ firstName: "Sita", lastName: "Rai", grade: "Grade 9", parentPhone: "9841000000", phone: "", schoolName: "" }, "PATCH"));
    expect(res.status).toBe(200);
    expect(Student.updateOne.mock.calls[0][0]).toEqual({ _id: "s1", status: "INDEPENDENT" });
    expect(Student.updateOne.mock.calls[0][1].$set).toMatchObject({ grade: "Grade 9", parentContactNumber: "9841000000", gradeYearStart: currentSchoolYearStart() });
  });

  it("can add a middle name, or take it out again", async () => {
    const save = (middleName) => saveDetails(send({ firstName: "Sita", middleName, lastName: "Rai", grade: "Grade 8" }, "PATCH"));
    await save("Kumari");
    await save("");
    expect(Student.updateOne.mock.calls.map(([, { $set }]) => [$set.middleName, $set.name])).toEqual([["Kumari", "Sita Kumari Rai"], ["", "Sita Rai"]]);
  });

  it("can be saved without a parent's phone, and take one out again", async () => {
    const save = () => saveDetails(send({ firstName: "Sita", lastName: "Rai", grade: "Grade 9", parentPhone: "" }, "PATCH"));
    expect((await save()).status).toBe(200);
    Student.updateOne.mockClear();
    Student.findOne.mockReturnValue(chain({ ...student, parentContactNumber: "9841000000" }));
    expect((await save()).status).toBe(200);
    expect(Student.updateOne.mock.calls[0][1].$set.parentContactNumber).not.toBe("9841000000");
  });

  it("belong to the school once one is connected", async () => {
    Student.findOne.mockReturnValue(chain({ ...student, status: "ACTIVE" }));
    expect((await saveDetails(send({ firstName: "X", lastName: "Y", grade: "Grade 9" }, "PATCH"))).status).toBe(403);
    expect(Student.updateOne).not.toHaveBeenCalled();
  });
});
