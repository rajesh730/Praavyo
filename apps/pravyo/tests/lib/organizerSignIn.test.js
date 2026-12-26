// A misplaced import once stopped every organiser with their own password from signing in.
jest.mock("@pravyo/db", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@pravyo/db/models/User", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@pravyo/db/models/Teacher", () => ({ __esModule: true, default: { findOne: jest.fn(async () => null) } }));
jest.mock("@pravyo/db/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@pravyo/db/models/Parent", () => ({ __esModule: true, default: {} }));
jest.mock("@pravyo/db/platformTracking", () => ({ recordSignIn: jest.fn() }));
jest.mock("@pravyo/auth/rateLimit", () => ({
  applyRateLimit: jest.fn(async () => ({ ok: true })),
  checkRateLimit: jest.fn(async () => ({ ok: true })),
  recordRateLimitHit: jest.fn(),
}));

import bcrypt from "bcryptjs";
import User from "@pravyo/db/models/User";
import { STARTING_PASSWORD } from "@pravyo/core/startingPassword";
import { authOptions } from "@pravyo/auth/authOptions";

const signIn = (password, saved = password, extra = {}) => {
  User.findOne.mockResolvedValue({
    _id: "6b0000000000000000000001",
    email: "club@example.com",
    role: "ORGANIZER",
    name: "Club Contact",
    organizationName: "Club",
    phone: "9800000000",
    status: "APPROVED",
    password: bcrypt.hashSync(saved, 4),
    ...extra,
  });
  return authOptions.providers[0].options.authorize({ email: "club@example.com", password }, { headers: {} });
};

describe("organiser sign-in", () => {
  it("lets an organiser in with their own password", async () => {
    await expect(signIn("their-own-pass")).resolves.toMatchObject({ role: "ORGANIZER", mustChangePassword: false });
  });

  it("asks for a new password after the shared starting one, or one Praavyo gave them", async () => {
    await expect(signIn(STARTING_PASSWORD)).resolves.toMatchObject({ mustChangePassword: true });
    await expect(signIn("given-pass", "given-pass", { mustChangePassword: true })).resolves.toMatchObject({ mustChangePassword: true });
  });

  it("still refuses a wrong password", async () => {
    await expect(signIn("wrong", "their-own-pass")).rejects.toThrow("Invalid password");
  });
});
