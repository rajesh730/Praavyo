jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/writing/independentWriting", () => ({ listIndependentWriting: jest.fn(), deleteIndependentWriting: jest.fn() }));

import { requireApiSession } from "@/lib/auth/authz";
import { listIndependentWriting, deleteIndependentWriting } from "@/lib/writing/independentWriting";
import { GET } from "@/app/api/admin/student-writing/route";
import { DELETE } from "@/app/api/admin/student-writing/[id]/route";

it("is for Super Admin only", async () => {
  requireApiSession.mockResolvedValue({ error: new Response("{}", { status: 403 }) });
  expect((await GET(new Request("http://localhost/api/admin/student-writing"))).status).toBe(403);
  const remove = new Request("http://localhost/api/admin/student-writing/1", { method: "DELETE", body: "{}" });
  expect((await DELETE(remove, { params: Promise.resolve({ id: "1" }) })).status).toBe(403);
  for (const [roles] of requireApiSession.mock.calls) expect([roles].flat()).toEqual(["SUPER_ADMIN"]);
  expect(requireApiSession).toHaveBeenCalledTimes(2);
  expect(listIndependentWriting).not.toHaveBeenCalled();
  expect(deleteIndependentWriting).not.toHaveBeenCalled();
});
