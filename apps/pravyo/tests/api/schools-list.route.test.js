/** The list of schools Super Admin edits from must hold everything the edit form shows. */
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn(() => Promise.resolve()));
jest.mock("@/models/User", () => ({ __esModule: true, default: { find: jest.fn() } }));

import { requireApiSession } from "@/lib/auth/authz";
import User from "@/models/User";
import { GET } from "@/app/api/schools/list/route";
import { SCHOOLS } from "@/lib/admin/accounts";

const STORED = {
  _id: "s1", schoolName: "Himal Academy", principalName: "Asha Rai", email: "office@himal.example", schoolPhone: "015550001", schoolLocation: "Suryabinayak, Bhaktapur",
  province: "Bagmati Province", district: "Bhaktapur", municipality: "Suryabinayak", website: "https://himal.example", status: "APPROVED", password: "secret",
};

beforeEach(() => {
  requireApiSession.mockResolvedValue({ session: { user: { id: "1", role: "SUPER_ADMIN" } } });
  // Answers like the database: only the fields that are asked for.
  User.find.mockReturnValue({
    select: (fields) => ({ sort: () => ({ lean: async () => [Object.fromEntries(Object.entries(STORED).filter(([key]) => key === "_id" || fields.split(" ").includes(key)))] }) }),
  });
});

it("sends every field of the edit form, so saving never empties one", async () => {
  const { schools } = await (await GET(new Request("http://localhost/x"))).json();
  expect(SCHOOLS.form(schools[0])).toEqual(SCHOOLS.form(STORED));
  expect(schools[0].municipality).toBe("Suryabinayak");
  expect(schools[0].password).toBeUndefined();
});

it("is for Super Admin only", async () => {
  requireApiSession.mockResolvedValue({ session: { user: { id: "2", role: "SCHOOL_ADMIN" } } });
  expect((await GET(new Request("http://localhost/x"))).status).toBe(401);
});
