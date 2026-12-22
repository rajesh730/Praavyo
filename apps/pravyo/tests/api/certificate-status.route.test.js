jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Event", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/AuditLog", () => ({ __esModule: true, default: { create: jest.fn(async () => ({})) } }));
jest.mock("@/models/Achievement", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/lib/events/certificateRevocation", () => ({
  canManageCertificate: jest.fn(),
  revokeCertificate: jest.fn(async (achievement) => { achievement.certificateRevokedAt = new Date(); achievement.certificateState = "CERTIFICATE_REVOKED"; }),
  reissueCertificate: jest.fn(),
}));

import { getServerSession } from "next-auth";
import Achievement from "@/models/Achievement";
import AuditLog from "@/models/AuditLog";
import { canManageCertificate, revokeCertificate } from "@/lib/events/certificateRevocation";
import { POST } from "@/app/api/certificates/[id]/status/route";

const ID = "507f1f77bcf86cd799be3c57";
const post = (body) => new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) });
const ctx = { params: Promise.resolve({ id: ID }) };

beforeEach(() => {
  jest.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: "u1", role: "SCHOOL_ADMIN" } });
  Achievement.findById.mockReturnValue({
    populate: () => ({ populate: async () => ({ _id: ID, certificateCode: "EGT-2026-BE3C57", certificateState: "CERTIFICATE_ACTIVE" }) }),
  });
});

describe("certificate revoke and reissue", () => {
  it("needs a reason", async () => {
    expect((await POST(post({ action: "revoke", reason: "" }), ctx)).status).toBe(400);
  });

  it("refuses someone who does not manage the certificate", async () => {
    canManageCertificate.mockReturnValue(false);
    expect((await POST(post({ action: "revoke", reason: "Wrong student" }), ctx)).status).toBe(403);
    expect(revokeCertificate).not.toHaveBeenCalled();
  });

  it("revokes and writes the audit log", async () => {
    canManageCertificate.mockReturnValue(true);
    const response = await POST(post({ action: "revoke", reason: "Wrong student" }), ctx);
    expect(response.status).toBe(200);
    expect(AuditLog.create).toHaveBeenCalledWith(expect.objectContaining({ action: "CERTIFICATE_REVOKED", reason: "Wrong student" }));
  });

  it("is closed to students and parents", async () => {
    getServerSession.mockResolvedValue({ user: { id: "s1", role: "STUDENT" } });
    expect((await POST(post({ action: "revoke", reason: "x y z" }), ctx)).status).toBe(403);
  });
});
