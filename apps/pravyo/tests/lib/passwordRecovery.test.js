jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn(), findById: jest.fn(), findOneAndUpdate: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { findOne: jest.fn(), findOneAndUpdate: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), updateOne: jest.fn() } }));
jest.mock("@pravyo/db/models/Student", () => jest.requireMock("@/models/Student"));
jest.mock("@pravyo/db/models/Teacher", () => jest.requireMock("@/models/Teacher"));
jest.mock("@pravyo/db/models/User", () => jest.requireMock("@/models/User"));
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
import bcrypt from "bcryptjs";
import { acceptEmailedPassword } from "@pravyo/auth/emailedPassword";
import {
  createRecoveryCode,
  findRecoveryAccount,
  hashSecret,
  issueNewPassword,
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

    // Else the email they were registered with.
    findSignInStudentsByIemis.mockResolvedValueOnce([{ _id: "s1", status: "ACTIVE", email: "home@x.org", recoveryEmail: "sita@x.org", recoveryEmailVerifiedAt: null }]);
    expect(await findRecoveryAccount("student", "1234567890")).toMatchObject({ email: "home@x.org" });
  });

  it("finds schools and organisers by email, never a Super Admin", async () => {
    User.findOne.mockReturnValue(chain({ _id: "u1", email: "office@x.org", schoolName: "Hill School" }));
    expect(await findRecoveryAccount("school", "Office@X.org")).toMatchObject({ accountType: "SCHOOL", email: "office@x.org", name: "Hill School" });
    await findRecoveryAccount("organizer", "eca@x.org");
    expect(User.findOne.mock.calls.map(([filter]) => filter.role)).toEqual(["SCHOOL_ADMIN", "ORGANIZER"]);
    expect(await findRecoveryAccount("admin", "boss@x.org")).toBeNull();
  });

  it("finds a student with no school by Praavyo ID or email, only with an email", async () => {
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
  it("stores only hashes and retires older ones", async () => {
    Student.findById.mockReturnValue(chain({ authVersion: 3 }));
    const { password, token } = await issueNewPassword({ accountType: "STUDENT", id: "s1" });
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(PasswordResetToken.updateMany).toHaveBeenCalledWith({ accountType: "STUDENT", account: "s1", usedAt: null }, expect.anything());
    expect(PasswordResetToken.create).toHaveBeenCalledWith(expect.objectContaining({ tokenHash: hashSecret(token) }));
    const saved = PasswordResetToken.create.mock.calls[0][0];
    expect(saved.authVersion).toBe(3);
    expect(password).toMatch(/^[a-z2-9]{10}$/);
    expect(await bcrypt.compare(password, saved.passwordHash)).toBe(true);
    expect(JSON.stringify(saved)).not.toContain(token);
    expect(JSON.stringify(saved)).not.toContain(password);
  });

  it("sets a student's password once, and refuses a second use", async () => {
    PasswordResetToken.findOne.mockResolvedValue({ _id: "r1", accountType: "STUDENT", account: "s1", usedAt: null, expiresAt: new Date(Date.now() + 60000) });
    PasswordResetToken.updateOne.mockResolvedValueOnce({ modifiedCount: 1 }).mockResolvedValueOnce({ modifiedCount: 0 });
    Student.findOneAndUpdate.mockReturnValue(chain({ authVersion: 1 }));

    expect(await resetPasswordWithToken(TOKEN, "a-new-password")).toMatchObject({ ok: true });
    expect(Student.findOneAndUpdate.mock.calls[0][1].$set.password).toMatch(/^\$2[aby]\$/);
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

describe("signing in with the emailed password", () => {
  const emailed = () => PasswordResetToken.findOne.mockReturnValue({ sort: () => chain({ _id: "r1", passwordHash: hash, authVersion: 2 }) });
  let hash;
  beforeAll(async () => { hash = await bcrypt.hash("kite7river", 4); });

  it("makes it the password, and asks nobody to change it", async () => {
    emailed();
    User.findOneAndUpdate.mockReturnValue(chain({ authVersion: 3 }));
    const account = { _id: "o1", authVersion: 2, mustChangePassword: true };
    expect(await acceptEmailedPassword("ORGANIZER", account, " kite7river ")).toBe(true);
    expect(account).toMatchObject({ authVersion: 3, mustChangePassword: false });
    expect(User.findOneAndUpdate.mock.calls[0][1].$set).toEqual({ password: hash, mustChangePassword: false });
    expect(PasswordResetToken.findOne.mock.calls[0][0]).toMatchObject({ accountType: "ORGANIZER", account: "o1", usedAt: null, expiresAt: { $gt: expect.any(Date) } });
  });

  it("refuses a wrong one, and one sent before the password was changed", async () => {
    emailed();
    expect(await acceptEmailedPassword("STUDENT", { _id: "s1", authVersion: 2 }, "something-else")).toBe(false);
    expect(await acceptEmailedPassword("STUDENT", { _id: "s1", authVersion: 3 }, "kite7river")).toBe(false);
    expect(Student.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
