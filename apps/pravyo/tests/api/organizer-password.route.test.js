jest.mock("@/lib/auth/authz", () => ({
  requireApiSession: jest.fn(),
}));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("bcryptjs", () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
}));

import bcrypt from "bcryptjs";
import { requireApiSession } from "@/lib/auth/authz";
import User from "@/models/User";
import { POST as changePassword } from "@/app/api/organizer/password/route";
import { POST as resetPassword } from "@/app/api/admin/talent-organizers/[id]/password/route";

const request = (body) => new Request("http://localhost/api/organizer/password", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

beforeEach(() => {
  jest.clearAllMocks();
  bcrypt.hash.mockResolvedValue("hashed-password");
});

describe("organizer password management", () => {
  it("lets an organizer change their own password and revokes the old session version", async () => {
    requireApiSession.mockResolvedValue({ session: { user: { id: "organizer-1", role: "ORGANIZER" } } });
    const save = jest.fn().mockResolvedValue(undefined);
    const organizer = { _id: "organizer-1", password: "old-hash", authVersion: 4, save };
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(organizer),
    });
    bcrypt.compare.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    const response = await changePassword(request({ currentPassword: "password@123", newPassword: "newpass123" }));

    expect(response.status).toBe(200);
    expect(save).toHaveBeenCalledWith();
    expect(organizer.password).toBe("hashed-password");
    expect(organizer.authVersion).toBe(5);
  });

  it("lets only a super admin reset an organizer to the default password", async () => {
    requireApiSession.mockResolvedValue({ session: { user: { id: "admin-1", role: "SUPER_ADMIN" } } });
    User.findOneAndUpdate.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: "507f1f77bcf86cd799439011",
        name: "Music Club",
        email: "club@example.com",
        organizationName: "Music Club",
        authVersion: 8,
      }),
    });

    const response = await resetPassword(new Request("http://localhost/api/admin/talent-organizers/507f1f77bcf86cd799439011/password", { method: "POST" }), { params: Promise.resolve({ id: "507f1f77bcf86cd799439011" }) });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.credentials.password).toBe("password@123");
    expect(User.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "507f1f77bcf86cd799439011", role: "ORGANIZER" },
      expect.objectContaining({ $inc: { authVersion: 1 } }),
      expect.objectContaining({ new: true }),
    );
  });

  it("rejects an organizer password reset from a non-super-admin", async () => {
    requireApiSession.mockResolvedValue({ error: new Response("Forbidden", { status: 403 }) });

    const response = await resetPassword(new Request("http://localhost/api/admin/talent-organizers/507f1f77bcf86cd799439011/password", { method: "POST" }), { params: Promise.resolve({ id: "507f1f77bcf86cd799439011" }) });

    expect(response.status).toBe(403);
    expect(User.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
