// The "Sign in" button of a "Forgot password" email signs in by itself.
function mockModel() { return { __esModule: true, default: { findOne: jest.fn(async () => null), findOneAndUpdate: jest.fn(), updateOne: jest.fn() } }; }
jest.mock("@pravyo/db", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@pravyo/db/models/User", () => mockModel());
jest.mock("@pravyo/db/models/Teacher", () => mockModel());
jest.mock("@pravyo/db/models/Student", () => mockModel());
jest.mock("@pravyo/db/models/Parent", () => mockModel());
jest.mock("@pravyo/db/models/PasswordResetToken", () => mockModel());
jest.mock("@pravyo/db/platformTracking", () => ({ recordSignIn: jest.fn() }));
jest.mock("@pravyo/db/teacherMemberships", () => ({ activeSchoolsForTeacher: async () => [{ id: "s1", name: "Hill" }], backfillTeacherMemberships: jest.fn() }));
jest.mock("@pravyo/auth/rateLimit", () => ({
  applyRateLimit: jest.fn(async () => ({ ok: true })),
  checkRateLimit: jest.fn(async () => ({ ok: true })),
  recordRateLimitHit: jest.fn(),
}));

import User from "@pravyo/db/models/User";
import Teacher from "@pravyo/db/models/Teacher";
import Student from "@pravyo/db/models/Student";
import PasswordResetToken from "@pravyo/db/models/PasswordResetToken";
import { authOptions } from "@pravyo/auth/authOptions";
import { emailedLinks, hashSecret } from "@/lib/auth/passwordRecovery";

const TOKEN = "a".repeat(64);
const press = (emailedToken = TOKEN) => authOptions.providers[0].options.authorize({ emailedToken }, { headers: {} });
const MODELS = { STUDENT: Student, TEACHER: Teacher, SCHOOL: User, ORGANIZER: User };

let row;
let account;
const email = (accountType, person) => {
  row = { _id: "r1", accountType, account: "p1", passwordHash: "new-hash", authVersion: 0 };
  account = { _id: "p1", authVersion: 0, password: "old-hash", ...person };
  const model = MODELS[accountType];
  model.findOne.mockImplementation(async () => (account ? { ...account } : null));
  model.findOneAndUpdate.mockImplementation((_filter, { $set }) => {
    Object.assign(account, $set, { authVersion: account.authVersion + 1 });
    return { select: () => ({ lean: async () => ({ ...account }) }) };
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  PasswordResetToken.findOne.mockImplementation(({ tokenHash }) => ({ lean: async () => (tokenHash === hashSecret(TOKEN) ? { ...row } : null) }));
  PasswordResetToken.updateOne.mockImplementation(async (_filter, { $set }) => Object.assign(row, $set));
});

it.each([
  ["STUDENT", { name: "Sita", status: "INDEPENDENT" }, "STUDENT"],
  ["TEACHER", { name: "Gita" }, "TEACHER"],
  ["SCHOOL", { role: "SCHOOL_ADMIN", schoolName: "Hill", status: "APPROVED", schoolPhone: "1" }, "SCHOOL_ADMIN"],
  ["ORGANIZER", { role: "ORGANIZER", name: "Club", status: "APPROVED", phone: "1", mustChangePassword: true }, "ORGANIZER"],
])("signs in a %s, and the emailed password becomes theirs", async (type, person, role) => {
  email(type, person);
  const user = await press();
  expect(user).toMatchObject({ role, authVersion: 1 });
  expect(user.mustChangePassword).toBeFalsy();
  expect(account.password).toBe("new-hash");
  // Pressed again, it signs in again and changes nothing.
  await expect(press()).resolves.toMatchObject({ role, authVersion: 1 });
  expect(MODELS[type].findOneAndUpdate).toHaveBeenCalledTimes(1);
});

it("ends when the password is changed", async () => {
  email("STUDENT", { name: "Sita", status: "ACTIVE" });
  await press();
  account.authVersion += 1;
  await expect(press()).rejects.toThrow(/expired/);
});

it("asks the database only for people who may sign in", async () => {
  email("STUDENT", { name: "Sita" });
  await press();
  const [filter] = Student.findOne.mock.calls[0];
  expect(filter.isDeleted).toEqual({ $ne: true });
  expect(filter.status.$in).not.toContain("BLOCKED");
  email("SCHOOL", { role: "SCHOOL_ADMIN", status: "UNSUBSCRIBED" });
  await expect(press()).rejects.toThrow("Your account is inactive.");
  expect(User.findOne.mock.calls[0][0].role).toBe("SCHOOL_ADMIN");
  expect(PasswordResetToken.findOne.mock.calls[0][0]).toMatchObject({ usedAt: null, expiresAt: { $gt: expect.any(Date) } });
});

it("refuses a key that is wrong or not a key", async () => {
  email("STUDENT", { name: "Sita", status: "ACTIVE" });
  await expect(press("b".repeat(64))).rejects.toThrow(/expired/);
  await expect(press({ $ne: null })).rejects.toThrow(/expired/);
});

it("keeps the key after the #, where no server log sees it", () => {
  expect(emailedLinks("https://x.org", TOKEN).signInLink).toBe(`https://x.org/login/email#${TOKEN}`);
});
