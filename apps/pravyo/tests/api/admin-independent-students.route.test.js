jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn(), actorFrom: () => ({}) }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendNewPasswordEmail: jest.fn(async () => ({ success: true })) }));
jest.mock("@pravyo/db/models/PasswordResetToken", () => ({ __esModule: true, default: { updateMany: jest.fn(), create: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn(), findById: () => ({ select: () => ({ lean: async () => ({ authVersion: 1 }) }) }), updateOne: jest.fn(async () => ({ modifiedCount: 1 })) } }));
jest.mock("@pravyo/db/models/Student", () => jest.requireMock("@/models/Student"));

import { getServerSession } from "next-auth";
import Student from "@/models/Student";
import { sendNewPasswordEmail } from "@/lib/infrastructure/emailService";
import { GET } from "@/app/api/admin/independent-students/route";
import { POST } from "@/app/api/admin/independent-students/[id]/route";

const ID = "6aebb7be2854d61f3b46d4e7";
const act = (body) => POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: ID }) });
const found = (student) => Student.findOne.mockReturnValue({ select: () => ({ lean: async () => student }) });

beforeEach(() => {
  jest.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: "a1", role: "SUPER_ADMIN" } });
  found({ _id: ID, name: "Sita Rai", email: "sita@example.com", status: "INDEPENDENT" });
});

it.each(["SCHOOL_ADMIN", "TEACHER", "STUDENT", "ORGANIZER", "PARENT"])("is closed to %s", async (role) => {
  getServerSession.mockResolvedValue({ user: { id: "x", role } });
  expect((await GET(new Request("http://localhost/api"))).status).toBe(403);
  expect((await act({ action: "BLOCK", reason: "spam account" })).status).toBe(403);
  expect(Student.updateOne).not.toHaveBeenCalled();
});

it("blocks with a reason and signs the student out", async () => {
  expect((await act({ action: "BLOCK", reason: " " })).status).toBe(400);
  expect((await act({ action: "BLOCK", reason: "spam account" })).status).toBe(200);
  const [filter, change] = Student.updateOne.mock.calls[0];
  expect(filter.status).toBe("INDEPENDENT");
  expect(change).toMatchObject({ $set: { status: "BLOCKED", statusReason: "spam account" }, $inc: { authVersion: 1 } });
});

it("reaches independent students only", async () => {
  await act({ action: "BLOCK", reason: "spam account" });
  expect(Student.findOne.mock.calls[0][0].status).toEqual({ $in: ["INDEPENDENT", "BLOCKED"] });
  found(null);
  expect((await act({ action: "UNBLOCK" })).status).toBe(404);
});

it("sends a password link, but not to a blocked student", async () => {
  expect((await act({ action: "SEND_PASSWORD_LINK" })).status).toBe(200);
  expect(sendNewPasswordEmail.mock.calls[0][0].to).toBe("sita@example.com");
  found({ _id: ID, name: "Sita Rai", email: "sita@example.com", status: "BLOCKED" });
  expect((await act({ action: "SEND_PASSWORD_LINK" })).status).toBe(409);
  expect((await act({ action: "DELETE" })).status).toBe(400);
});
