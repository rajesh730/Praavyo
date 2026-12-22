jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));

import { getServerSession } from "next-auth";
import { requireInstitutionRegistrationSession } from "@/lib/auth/authz";

describe("institution-controlled identity registration", () => {
  beforeEach(() => jest.clearAllMocks());

  it("allows an approved school account", async () => {
    getServerSession.mockResolvedValueOnce({
      user: { id: "school-a", role: "SCHOOL_ADMIN", status: "APPROVED" },
    });

    const result = await requireInstitutionRegistrationSession();

    expect(result.error).toBeUndefined();
    expect(result.session.user.id).toBe("school-a");
  });

  it("allows a subscribed school account", async () => {
    getServerSession.mockResolvedValueOnce({
      user: { id: "school-a", role: "SCHOOL_ADMIN", status: "SUBSCRIBED" },
    });

    const result = await requireInstitutionRegistrationSession();

    expect(result.error).toBeUndefined();
  });

  it.each([
    ["STUDENT", "APPROVED", "FORBIDDEN"],
    ["PARENT", "APPROVED", "FORBIDDEN"],
    ["TEACHER", "APPROVED", "FORBIDDEN"],
    ["SCHOOL_ADMIN", "PENDING", "INSTITUTION_REGISTRATION_UNAVAILABLE"],
    ["SCHOOL_ADMIN", "UNSUBSCRIBED", "INSTITUTION_REGISTRATION_UNAVAILABLE"],
  ])("rejects %s with institution status %s", async (role, status, expectedCode) => {
    getServerSession.mockResolvedValueOnce({
      user: { id: "actor", role, status },
    });

    const result = await requireInstitutionRegistrationSession();

    expect(result.error.status).toBe(403);
    await expect(result.error.json()).resolves.toMatchObject({
      code: expectedCode,
    });
  });
});
