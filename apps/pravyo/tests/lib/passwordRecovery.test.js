jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn(), updateOne: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { findOne: jest.fn(), findOneAndUpdate: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { updateOne: jest.fn() } }));
jest.mock("@pravyo/db/models/PasswordResetToken", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), updateOne: jest.fn(), updateMany: jest.fn(), create: jest.fn() },
}));
jest.mock("@pravyo/db/iemis", () => ({ findSignInStudentsByIemis: jest.fn() }));
jest.mock("@/lib/auth/passwordGenerator", () => ({ DEFAULT_STUDENT_PASSWORD: "password@123" }));

import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import PasswordResetToken from "@pravyo/db/models/PasswordResetToken";
import { findSignInStudentsByIemis } from "@pravyo/db/iemis";
import {
  createRecoveryCode,
  findRecoveryAccount,
  hashSecret,
  issueResetToken,
  maskEmail,
  newPasswordProblem,
  resetPasswordWithToken,
} from "@/lib/auth/passwordRecovery";

const TOKEN = "b".repeat(64);
const chain = (value) => ({ select: () => chain(value), lean: async () => value });

beforeEach(() => jest.clearAllMocks());

describe("recovery helpers", () => {
  it("masks an email and makes six-digit codes", () => {
    expect(maskEmail("sita.rai@gmail.com")).toMatch(/^s•+@gmail\.com$/);
    const { code, codeHash } = createRecoveryCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(codeHash).toBe(hashSecret(code));
  });

  it("rejects short passwords and the student starting password", () => {
    expect(newPasswordProblem("short", "TEACHER")).toMatch(/8/);
    expect(newPasswordProblem("password@123", "STUDENT")).toMatch(/starting/);
    expect(newPasswordProblem("a-good-password", "STUDENT")).toBe("");
  });
});

describe("finding the account to recover", () => {
  it("uses a student's recovery email only once it is confirmed, also after they left", async () => {
    findSignInStudentsByIemis.mockResolvedValueOnce([{ _id: "s1", status: "ALUMNI", name: "Sita", recoveryEmail: "sita@x.org", recoveryEmailVerifiedAt: new Date() }]);
    expect(await findRecoveryAccount("student", "1234567890")).toMatchObject({ accountType: "STUDENT", email: "sita@x.org" });

    findSignInStudentsByIemis.mockResolvedValueOnce([{ _id: "s1", status: "ACTIVE", recoveryEmail: "sita@x.org", recoveryEmailVerifiedAt: null }]);
    expect(await findRecoveryAccount("student", "1234567890")).toBeNull();
  });

  it("finds a student with no school by Praavyo ID or email, only with a confirmed email", async () => {
    const found = (rows) => ({ select: () => ({ limit: () => ({ lean: async () => rows }) }) });
    findSignInStudentsByIemis.mockResolvedValue([]);
    Student.find.mockReturnValue(found([{ _id: "s9", status: "INDEPENDENT", name: "Sita", recoveryEmail: "sita@x.org", recoveryEmailVerifiedAt: new Date() }]));
    expect(await findRecoveryAccount("student", "Sita@X.org")).toMatchObject({ id: "s9", email: "sita@x.org" });
    expect(Student.find.mock.calls[0][0].$or).toEqual([{ platformStudentId: "SITA@X.ORG" }, { email: "sita@x.org" }]);
    Student.find.mockReturnValue(found([{ _id: "s9", status: "INDEPENDENT", recoveryEmail: "", recoveryEmailVerifiedAt: null }]));
    expect(await findRecoveryAccount("student", "stu-2026-1")).toBeNull();
  });

  it("never guesses between two active records on one IEMIS number", async () => {
    findSignInStudentsByIemis.mockResolvedValueOnce([
      { _id: "s1", status: "ACTIVE", recoveryEmail: "a@x.org", recoveryEmailVerifiedAt: new Date() },
      { _id: "s2", status: "ACTIVE", recoveryEmail: "b@x.org", recoveryEmailVerifiedAt: new Date() },
    ]);
    expect(await findRecoveryAccount("student", "1234567890")).toBeNull();
  });

  it("finds a teacher by email or username", async () => {
    Teacher.findOne.mockReturnValue(chain({ _id: "t1", name: "Gita", email: "gita@x.org" }));
    expect(await findRecoveryAccount("teacher", "GITA")).toMatchObject({ accountType: "TEACHER", email: "gita@x.org" });
    expect(Teacher.findOne.mock.calls[0][0].$or).toEqual([{ email: "gita" }, { username: "gita" }]);
  });
});

describe("reset links", () => {
  it("stores only the hash and retires older links", async () => {
    const token = await issueResetToken({ accountType: "STUDENT", id: "s1" });
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(PasswordResetToken.updateMany).toHaveBeenCalledWith({ accountType: "STUDENT", account: "s1", usedAt: null }, expect.anything());
    expect(PasswordResetToken.create).toHaveBeenCalledWith(expect.objectContaining({ tokenHash: hashSecret(token) }));
    expect(JSON.stringify(PasswordResetToken.create.mock.calls[0][0])).not.toContain(token);
  });

  it("sets a student's password once, and refuses a second use", async () => {
    PasswordResetToken.findOne.mockResolvedValue({ _id: "r1", accountType: "STUDENT", account: "s1", usedAt: null, expiresAt: new Date(Date.now() + 60000) });
    PasswordResetToken.updateOne.mockResolvedValueOnce({ modifiedCount: 1 }).mockResolvedValueOnce({ modifiedCount: 0 });
    Student.updateOne.mockResolvedValue({ matchedCount: 1 });

    expect(await resetPasswordWithToken(TOKEN, "a-new-password")).toMatchObject({ ok: true });
    expect(Student.updateOne.mock.calls[0][1].$set.password).toMatch(/^\$2[aby]\$/);
    expect(await resetPasswordWithToken(TOKEN, "a-new-password")).toMatchObject({ status: 410 });
  });

  it("refuses expired links and keeps a teacher's shadow login in step", async () => {
    PasswordResetToken.findOne.mockResolvedValueOnce({ _id: "r1", accountType: "TEACHER", account: "t1", usedAt: null, expiresAt: new Date(Date.now() - 1000) });
    expect(await resetPasswordWithToken(TOKEN, "a-new-password")).toMatchObject({ status: 410 });

    PasswordResetToken.findOne.mockResolvedValueOnce({ _id: "r2", accountType: "TEACHER", account: "t1", usedAt: null, expiresAt: new Date(Date.now() + 60000) });
    PasswordResetToken.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    Teacher.findOneAndUpdate.mockReturnValue(chain({ email: "gita@x.org" }));
    expect(await resetPasswordWithToken(TOKEN, "a-new-password")).toMatchObject({ ok: true });
    expect(User.updateOne).toHaveBeenCalledWith({ email: "gita@x.org", role: "TEACHER" }, expect.anything());
  });

  it("ignores malformed tokens without touching the database", async () => {
    expect(await resetPasswordWithToken("not-a-token", "a-new-password")).toMatchObject({ status: 410 });
    expect(PasswordResetToken.findOne).not.toHaveBeenCalled();
  });
});
