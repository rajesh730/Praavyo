// Closing and opening the access of another Super Admin.
import bcrypt from "bcryptjs";
import { PATCH } from "@/app/api/admin/users/[id]/route";
import User from "@/models/User";
import { recordSettingsAudit } from "@/lib/settings/settingsAudit";

jest.mock("bcryptjs", () => ({ __esModule: true, default: { compare: jest.fn() } }));
jest.mock("@/lib/infrastructure/db", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn(async () => ({ session: { user: { id: "me", role: "SUPER_ADMIN" } } })) }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findById: jest.fn(), countDocuments: jest.fn(async () => 2) } }));
jest.mock("@/lib/settings/settingsAudit", () => ({ recordSettingsAudit: jest.fn() }));

const account = (id, patch) => ({ _id: id, name: "Second Admin", email: "second@praavyo.example", role: "SUPER_ADMIN", status: "APPROVED", password: "hash", save: jest.fn(), toObject() { return { status: this.status }; }, ...patch });
const change = (body) => PATCH(
  new Request("http://localhost/api/admin/users/other", { method: "PATCH", body: JSON.stringify(body) }),
  // The way Next.js hands over the address: a promise.
  { params: Promise.resolve({ id: "other" }) }
);

let other;
beforeEach(() => {
  jest.clearAllMocks();
  other = account("other");
  User.findById.mockImplementation(async (id) => (id === "me" ? account("me") : id === "other" ? other : null));
  bcrypt.compare.mockResolvedValue(true);
});

it("deactivates and reactivates the admin in the address", async () => {
  expect((await change({ action: "deactivate", currentPassword: "right" })).status).toBe(200);
  expect(other.status).toBe("UNSUBSCRIBED");
  expect((await change({ action: "reactivate", currentPassword: "right" })).status).toBe(200);
  expect(other.status).toBe("APPROVED");
  expect(recordSettingsAudit).toHaveBeenCalledTimes(2);
});

it("says when the password is wrong, and changes nothing", async () => {
  bcrypt.compare.mockResolvedValue(false);
  const answer = await change({ action: "deactivate", currentPassword: "wrong" });
  expect(answer.status).toBe(403);
  expect((await answer.json()).message).toBe("That is not your password.");
  expect(other.status).toBe("APPROVED");
});

it("never closes the last door", async () => {
  User.countDocuments.mockResolvedValue(1);
  expect((await change({ action: "deactivate", currentPassword: "right" })).status).toBe(400);
  expect(other.status).toBe("APPROVED");
});
