// A school reaches an independent student only through a valid one-time code.
jest.mock("@/lib/auth/authz", () => ({
  ...jest.requireActual("@/lib/auth/authz"),
  requireApiSession: jest.fn(),
}));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn() }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushUserNotifications: jest.fn() }));
jest.mock("@pravyo/db/models/StudentConnectCode", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), deleteOne: jest.fn() },
}));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn(), find: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findById: jest.fn() } }));

import { requireApiSession } from "@/lib/auth/authz";
import Student from "@/models/Student";
import StudentConnectCode from "@pravyo/db/models/StudentConnectCode";
import { hashSecret } from "@/lib/auth/passwordRecovery";
import { formatConnectCode, normalizeConnectCode } from "@pravyo/core/independentStudents";
import { POST as schoolConnect } from "@/app/api/school/student-connect/route";
import { POST as makeCode } from "@/app/api/student/connect-code/route";

const query = (value) => {
  const chain = { select: () => chain, limit: () => chain, lean: async () => value };
  return chain;
};
const send = (body) => schoolConnect(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));
const asSchool = (id, status = "APPROVED") =>
  requireApiSession.mockResolvedValue({ session: { user: { id, role: "SCHOOL_ADMIN", status } } });
const SITA = {
  _id: "s1", name: "Sita Rai", grade: "Grade 8", status: "INDEPENDENT", platformStudentId: "STU-2026-100001",
  email: "sita@example.com", phone: "9800000009", password: "hash", claimedSchool: { name: "Test School" },
};

beforeEach(() => {
  jest.clearAllMocks();
  StudentConnectCode.findOne.mockReturnValue(query(null));
  Student.find.mockReturnValue(query([]));
});

it("reads a code however it is typed, and refuses what cannot be one", () => {
  expect(normalizeConnectCode(" abcd-2345 ")).toBe("ABCD2345");
  expect(formatConnectCode("ABCD2345")).toBe("ABCD-2345");
  for (const wrong of ["", "ABCD234", "ABCD23450", "ABCO2345", "ABC1-2345", { $ne: "" }, null]) expect(normalizeConnectCode(wrong)).toBe("");
});

it("shows the school who it is, without contact details", async () => {
  asSchool("school-a");
  StudentConnectCode.findOne.mockReturnValue(query({ _id: "c1", student: "s1" }));
  Student.findOne.mockReturnValue(query(SITA));
  const res = await send({ action: "check", code: "abcd-2345" });
  const body = await res.text();
  expect(res.status).toBe(200);
  expect(body).toContain("Sita Rai");
  expect(body).not.toMatch(/sita@example|9800000009|hash/);
  expect(StudentConnectCode.findOne.mock.calls[0][0].codeHash).toBe(hashSecret("ABCD2345"));
  expect(StudentConnectCode.findOne.mock.calls[0][0].expiresAt.$gt).toBeInstanceOf(Date);
});

it("stops a school that keeps guessing, and only that school", async () => {
  asSchool("school-guessing");
  for (let i = 0; i < 20; i += 1) expect((await send({ action: "check", code: "ABCD-2345" })).status).toBe(404);
  expect((await send({ action: "check", code: "ABCD-2345" })).status).toBe(429);
  asSchool("school-other");
  expect((await send({ action: "check", code: "ABCD-2345" })).status).toBe(404);
});

it("is closed to a school that is not approved, and to unknown actions", async () => {
  asSchool("school-b", "PENDING");
  expect((await send({ action: "check", code: "ABCD-2345" })).status).toBe(403);
  asSchool("school-b");
  expect((await send({ action: "delete", code: "ABCD-2345" })).status).toBe(400);
  expect(StudentConnectCode.findOne).not.toHaveBeenCalled();
});

it("gives a code to an independent student only, and stores only its hash", async () => {
  requireApiSession.mockResolvedValue({ session: { user: { id: "s1", role: "STUDENT" } } });
  Student.findOne.mockReturnValue(query({ _id: "s1", status: "INDEPENDENT" }));
  const res = await makeCode(new Request("http://localhost/api", { method: "POST" }));
  const { code } = (await res.json()).data;
  expect(res.status).toBe(201);
  const stored = StudentConnectCode.findOneAndUpdate.mock.calls[0][1].$set;
  expect(stored.codeHash).toBe(hashSecret(normalizeConnectCode(code)));
  expect(JSON.stringify(stored)).not.toContain(normalizeConnectCode(code));

  Student.findOne.mockReturnValue(query({ _id: "s1", status: "ACTIVE" }));
  expect((await makeCode(new Request("http://localhost/api", { method: "POST" }))).status).toBe(403);
});
