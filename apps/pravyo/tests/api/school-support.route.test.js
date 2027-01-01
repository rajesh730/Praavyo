jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/admin/schoolSupport", () => ({ schoolSupportSummary: jest.fn(), schoolSupportDetail: jest.fn(), createSupportCase: jest.fn(), updateSupportCase: jest.fn() }));
import { requireApiSession } from "@/lib/auth/authz";
import { schoolSupportSummary, createSupportCase } from "@/lib/admin/schoolSupport";
import { GET } from "@/app/api/admin/school-support/route";
import { POST } from "@/app/api/admin/school-support/[id]/route";

beforeEach(() => { requireApiSession.mockImplementation(async (roles) => roles.includes("SUPER_ADMIN") ? { session: { user: { id: "admin", role: "SUPER_ADMIN" } } } : { error: new Response(null, { status: 403 }) }); });
it("requires super admin for support data and case writes", async () => {
  schoolSupportSummary.mockResolvedValue({});
  createSupportCase.mockResolvedValue({});
  await GET(new Request("http://localhost"));
  await POST(new Request("http://localhost", { method: "POST", body: "{}" }), { params: Promise.resolve({ id: "school" }) });
  expect(requireApiSession).toHaveBeenCalledTimes(2);
  expect(requireApiSession).toHaveBeenNthCalledWith(1, ["SUPER_ADMIN"]);
  expect(requireApiSession).toHaveBeenNthCalledWith(2, ["SUPER_ADMIN"]);
});
it("does not query or write when access is denied", async () => {
  requireApiSession.mockResolvedValue({ error: new Response(null, { status: 403 }) });
  expect((await GET(new Request("http://localhost"))).status).toBe(403);
  expect((await POST(new Request("http://localhost", { method: "POST", body: "{}" }), { params: Promise.resolve({ id: "school" }) })).status).toBe(403);
  expect(schoolSupportSummary).not.toHaveBeenCalled();
  expect(createSupportCase).not.toHaveBeenCalled();
});
