jest.mock("next-auth", () => ({ getServerSession: jest.fn(async () => ({ user: { id: "u1", role: "STUDENT" } })) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@/lib/chat/follows", () => ({ blockedFor: jest.fn(async () => []), followStates: jest.fn(async () => new Map()) }));
jest.mock("@/lib/public/publicWritings", () => ({ publicWriting: jest.fn(async () => ({})) }));
jest.mock("@/lib/writing/readable", () => ({ readableByStudent: jest.fn(async () => ({})) }));
jest.mock("@/lib/students/profileId", () => ({ studentOfProfileId: jest.fn(async () => null) }));
jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn(), findOne: jest.fn(), exists: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: {} }));

import { GET } from "@/app/api/student/search/route";
import { studentOfProfileId } from "@/lib/students/profileId";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";

const rows = (value) => {
  const chain = { lean: async () => value };
  for (const step of ["select", "populate", "sort", "limit"]) chain[step] = () => chain;
  return chain;
};
const search = async (q) => {
  const response = await GET(new Request(`http://localhost/api/student/search?q=${encodeURIComponent(q)}`), {});
  return (await response.json()).data;
};
beforeEach(() => {
  jest.clearAllMocks();
  Student.findOne.mockReturnValue(rows({ _id: "me" }));
  Student.find.mockReturnValue(rows([]));
  Student.exists.mockResolvedValue({ _id: "k" });
  SchoolMagazineArticle.find.mockReturnValue(rows([]));
});

it("says that the profile behind a right ID is closed, and nothing about whose it is", async () => {
  studentOfProfileId.mockResolvedValueOnce("k");
  expect(await search("kiran-4821")).toEqual({ closed: true, students: [], writings: [] });
  expect((await search("kiran")).closed).toBe(false);
});

it("finds by a part of an ID, only among open profiles, and shows the ID", async () => {
  Student.find.mockReturnValue(rows([{ _id: "k", name: "Kiran Joshi", grade: "Grade 9", profileId: "kiran-4821" }]));
  expect((await search("4821")).students).toEqual([expect.objectContaining({ id: "k", profileId: "kiran-4821" })]);
  expect(Student.find.mock.calls[0][0].$and[0]["publicProfile.visibility"]).toEqual({ $in: ["PRAAVYO", "PUBLIC"] });
  expect((await search("kiran")).students[0].profileId).toBeUndefined();
});
