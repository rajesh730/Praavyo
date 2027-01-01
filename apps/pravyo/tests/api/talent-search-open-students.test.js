// Organisers find a student without a school only while the profile is public.
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/User", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/StudentTalentProfile", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/talent/talentCatalog", () => ({ resolveTalentItem: jest.fn(async (_category, item) => item) }));
jest.mock("@/lib/schools/schoolAudience", () => ({ findAudienceSchoolIds: jest.fn(async () => []) }));

import { renderToStaticMarkup } from "react-dom/server";
import { getServerSession } from "next-auth";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import Student from "@/models/Student";
import OpenStudent from "@/components/organizer/OpenStudent";
import { GET } from "@/app/api/talent-discovery/search/route";

const chain = (value) => { const it = { select: () => it, populate: () => it, sort: () => it, limit: () => it, lean: async () => value }; return it; };
const search = async (params = "") => (await GET(new Request(`http://localhost/api/talent-discovery/search?${params}`), {})).json();
const SITA = { _id: "s1", name: "Sita Rai", grade: "Grade 8", parentContactNumber: "9800000000", phone: "9811111111" };

beforeEach(() => {
  jest.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: "o1", role: "ORGANIZER", status: "APPROVED" } });
  Student.find.mockReturnValue(chain([SITA]));
  StudentTalentProfile.find.mockImplementation((query) => chain(query.$or ? [] : [{ student: "s1", categories: [{ category: "MUSIC", item: "Singing" }] }]));
});

it("shows the name, grade and talents, never a phone", async () => {
  const { data } = await search("category=MUSIC&item=Singing");
  expect(data).toMatchObject({ total: 1, openStudents: [{ id: "s1", name: "Sita Rai", grade: "Grade 8", talents: ["Singing"] }] });
  expect(JSON.stringify(data)).not.toMatch(/9800000000|9811111111/);
  const html = renderToStaticMarkup(<OpenStudent student={data.openStudents[0]} />);
  for (const text of ["Sita Rai, Grade 8", "Singing", "/people/s1", "Contact parent"]) expect(html).toContain(text);
});

it("asks only for an open profile", async () => {
  await search();
  expect(Student.find.mock.calls[0][0]).toMatchObject({ status: "INDEPENDENT", "publicProfile.visibility": { $in: ["PRAAVYO", "PUBLIC"] }, isDeleted: { $ne: true } });
  Student.find.mockReturnValue(chain([]));
  expect((await search()).data).toMatchObject({ total: 0, openStudents: [] });
});

it("keeps to the grade asked for, and leaves them out of a search by place", async () => {
  expect((await search("grade=Grade 9")).data.openStudents).toEqual([]);
  expect((await search("district=Kathmandu")).data.openStudents).toEqual([]);
  expect((await search("grade=Grade 8")).data.openStudents).toHaveLength(1);
});
