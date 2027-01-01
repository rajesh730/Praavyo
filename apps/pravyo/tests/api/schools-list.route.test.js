/** The list of schools Super Admin edits from must hold everything the edit form shows. */
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn(() => Promise.resolve()));
jest.mock("@pravyo/db/models/SchoolConfig", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { find: jest.fn() } }));

import { requireApiSession } from "@/lib/auth/authz";
import User from "@/models/User";
import SchoolConfig from "@pravyo/db/models/SchoolConfig";
import { GET } from "@/app/api/schools/list/route";
import { SCHOOLS } from "@/lib/admin/accounts";

const STORED = {
  _id: "s1", schoolName: "Himal Academy", principalName: "Asha Rai", email: "office@himal.example", schoolPhone: "015550001", schoolLocation: "Suryabinayak, Bhaktapur",
  province: "Bagmati Province", district: "Bhaktapur", municipality: "Suryabinayak", website: "https://himal.example", status: "APPROVED", password: "secret",
};

beforeEach(() => {
  requireApiSession.mockResolvedValue({ session: { user: { id: "1", role: "SUPER_ADMIN" } } });
  SchoolConfig.find.mockReturnValue({ select: () => ({ lean: async () => [{ school: "s1", iemisNumber: "123456789" }] }) });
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


it("includes each school's configured IEMIS number without other configuration fields", async () => {
  const { schools } = await (await GET(new Request("http://localhost/x"))).json();
  expect(schools[0].iemisNumber).toBe("123456789");
  expect(SchoolConfig.find).toHaveBeenCalledWith({ school: { $in: ["s1"] } });
});

it("returns an empty IEMIS number when the school has no configuration", async () => {
  SchoolConfig.find.mockReturnValue({ select: () => ({ lean: async () => [] }) });
  const { schools } = await (await GET(new Request("http://localhost/x"))).json();
  expect(schools[0].iemisNumber).toBe("");
});
it("matches IEMIS numbers to schools independently", async () => {
  User.find.mockReturnValue({ select: () => ({ sort: () => ({ lean: async () => [{ _id: "s1" }, { _id: "s2" }] }) }) });
  SchoolConfig.find.mockReturnValue({ select: () => ({ lean: async () => [{ school: "s2", iemisNumber: "002" }, { school: "s1", iemisNumber: "001" }] }) });
  const { schools } = await (await GET(new Request("http://localhost/x"))).json();
  expect(schools.map((school) => school.iemisNumber)).toEqual(["001", "002"]);
});
