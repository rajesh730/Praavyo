jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/lib/students/studentIdentity", () => ({ buildOwnRecordsLookupForSession: jest.fn(() => ({ _id: "student-1" })) }));
jest.mock("@pravyo/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendRecoveryCodeEmail: jest.fn(async () => ({ success: true })) }));
jest.mock("@/lib/auth/passwordRecovery", () => ({
  RECOVERY_CODE_ATTEMPTS: 5, RECOVERY_CODE_MINUTES: 15,
  createRecoveryCode: () => ({ code: "012345", codeHash: "hash:012345" }),
  hashSecret: (value) => `hash:${value}`,
  isValidEmail: (value) => value.includes("@"),
  maskEmail: () => "s***@example.org",
}));

import { requireApiSession } from "@/lib/auth/authz";
import Student from "@/models/Student";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { sendRecoveryCodeEmail } from "@/lib/infrastructure/emailService";
import { GET, POST } from "@/app/api/student/recovery-email/route";

const request = (body) => new Request("http://localhost/api/student/recovery-email", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});
const row = (pending = {}) => ({
  name: "Synthetic Student", recoveryEmail: "", recoveryEmailVerifiedAt: null,
  recoveryPending: { email: "student@example.org", codeHash: "hash:012345", expiresAt: new Date(Date.now() + 60000), attempts: 0, ...pending },
  save: jest.fn(async () => {}),
});
const mockStudent = (student) => {
  const select = jest.fn(async () => student);
  Student.findOne.mockReturnValue({ select });
  return select;
};

beforeEach(() => {
  jest.clearAllMocks();
  requireApiSession.mockResolvedValue({ session: { user: { id: "student-1", role: "STUDENT" } } });
});

test("confirms the owner's valid code, including a leading zero", async () => {
  const student = row();
  const select = mockStudent(student);
  const response = await POST(request({ action: "confirm", code: "012345" }));
  expect(response.status).toBe(200);
  expect(student).toMatchObject({ recoveryEmail: "student@example.org", recoveryPending: { codeHash: "", email: "" } });
  expect(student.recoveryEmailVerifiedAt).toBeInstanceOf(Date);
  expect(student.save).toHaveBeenCalledTimes(1);
  expect(buildOwnRecordsLookupForSession).toHaveBeenCalledWith(expect.objectContaining({ user: expect.objectContaining({ id: "student-1" }) }));
  const projection = select.mock.calls[0][0].split(/\s+/);
  expect(projection).not.toContain("recoveryPending");
  expect(projection).toContain("+recoveryPending.codeHash");
});

test("rejects wrong and expired codes without confirming", async () => {
  const student = row();
  mockStudent(student);
  const wrong = await POST(request({ action: "confirm", code: "999999" }));
  expect(wrong.status).toBe(400);
  expect((await wrong.json()).code).toBe("WRONG_CODE");
  expect(student.recoveryPending.attempts).toBe(1);
  expect(student.recoveryEmail).toBe("");
  student.recoveryPending.expiresAt = new Date(Date.now() - 1000);
  const expired = await POST(request({ action: "confirm", code: "012345" }));
  expect((await expired.json()).code).toBe("CODE_EXPIRED");
  expect(student.save).toHaveBeenCalledTimes(1);
});

test("stops after too many incorrect attempts", async () => {
  const student = row({ attempts: 5 });
  mockStudent(student);
  const response = await POST(request({ action: "confirm", code: "012345" }));
  expect((await response.json()).code).toBe("TOO_MANY_ATTEMPTS");
  expect(student.save).not.toHaveBeenCalled();
});

test("sends a new code and does not expose its hash in the response", async () => {
  const student = row();
  mockStudent(student);
  const response = await POST(request({ action: "send", email: "STUDENT@example.org" }));
  const body = await response.json();
  expect(response.status).toBe(200);
  expect(sendRecoveryCodeEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "student@example.org", code: "012345" }));
  expect(student.recoveryPending).toMatchObject({ email: "student@example.org", codeHash: "hash:012345", attempts: 0 });
  expect(JSON.stringify(body)).not.toContain("hash:012345");
});

test("loads only the signed-in student's recovery details", async () => {
  const student = row();
  const select = mockStudent(student);
  const response = await GET(new Request("http://localhost/api/student/recovery-email"));
  expect(response.status).toBe(200);
  expect((await response.json()).data.pendingEmail).toBe("s***@example.org");
  expect(select.mock.calls[0][0]).not.toContain("codeHash");
});

test("does not change an account when there is no matching student", async () => {
  mockStudent(null);
  const response = await POST(request({ action: "confirm", code: "012345" }));
  expect(response.status).toBe(404);
  expect((await response.json()).code).toBe("NOT_FOUND");
});

test("does not replace the pending code if email delivery fails", async () => {
  const student = row();
  const previousPending = student.recoveryPending;
  mockStudent(student);
  sendRecoveryCodeEmail.mockResolvedValueOnce({ success: false });
  const response = await POST(request({ action: "send", email: "new@example.org" }));
  expect(response.status).toBe(502);
  expect(student.recoveryPending).toBe(previousPending);
  expect(student.save).not.toHaveBeenCalled();
});
