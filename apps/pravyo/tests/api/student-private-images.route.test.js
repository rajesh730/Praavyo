// Two people with no school must never match each other through "no school".
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/media/r2Storage", () => ({ getR2Object: jest.fn(), isMissingR2ObjectError: () => false }));
jest.mock("@/models/MediaAsset", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/ParentStudentLink", () => ({ __esModule: true, default: { exists: jest.fn() } }));
jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { exists: jest.fn() } }));
jest.mock("@pravyo/db/models/PortfolioEntry", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn(), find: jest.fn(), exists: jest.fn() } }));

import { getServerSession } from "next-auth";
import MediaAsset from "@/models/MediaAsset";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import Student from "@/models/Student";
import { getR2Object } from "@/lib/media/r2Storage";
import { GET } from "@/app/api/media/r2/[id]/route";

const rows = (value) => ({ select: () => ({ lean: async () => value }) });
const ID = "6aebb7be2854d61f3b46d4e7";
const read = async (asset, student) => {
  MediaAsset.findOne.mockReturnValue({ lean: async () => ({ _id: ID, status: "READY", visibility: "PRIVATE", purpose: "PORTFOLIO_IMAGE", mimeType: "image/webp", ...asset }) });
  Student.findOne.mockReturnValue({ select: () => ({ lean: async () => student }) });
  await GET(new Request("http://localhost/x"), { params: Promise.resolve({ id: ID }) });
  return getR2Object.mock.calls.length > 0;
};

beforeEach(() => {
  jest.clearAllMocks();
  PortfolioEntry.find.mockReturnValue(rows([]));
  jest.spyOn(console, "error").mockImplementation(() => {});
  getServerSession.mockResolvedValue({ user: { id: "s1", role: "STUDENT" } });
});

it.each([null, undefined])("hides another person's picture when neither has a school (%s)", async (none) => {
  expect(await read({ ownerStudent: "s2", school: none }, { _id: "s1", school: none, status: "INDEPENDENT" })).toBe(false);
});
it("shows the student their own picture without a school", async () => {
  expect(await read({ ownerStudent: "s1", school: null }, { _id: "s1", status: "INDEPENDENT" })).toBe(true);
});
it("never shows a classmate's profile photo", async () => {
  Student.exists.mockResolvedValue(null);
  expect(await read({ purpose: "PROFILE_PHOTO", ownerStudent: "s2", school: "sch" }, { _id: "s1", school: "sch", status: "ACTIVE" })).toBe(false);
});
it("shows a school's picture to its current students, not to one who left", async () => {
  expect(await read({ school: "sch" }, { _id: "s1", school: "sch", status: "ACTIVE" })).toBe(true);
  getR2Object.mockClear();
  expect(await read({ school: "sch" }, { _id: "s1", school: "sch", status: "TRANSFERRED_OUT" })).toBe(false);
});

it("opens a picture in a public portfolio only while the profile is public too", async () => {
  getServerSession.mockResolvedValue(null);
  PortfolioEntry.find.mockReturnValue(rows([{ student: "s2" }]));
  Student.exists.mockResolvedValue(null);
  expect(await read({ ownerStudent: "s2" }, null)).toBe(false);
  expect(PortfolioEntry.find.mock.calls[0][0]).toMatchObject({ visibility: "PUBLIC" });
  const asked = Student.exists.mock.calls.at(-1)[0];
  expect(asked["publicProfile.visibility"]).toBe("PUBLIC");
  expect(asked.status.$nin).toContain("BLOCKED");
  Student.exists.mockResolvedValue({ _id: "s2" });
  expect(await read({ ownerStudent: "s2" }, null)).toBe(true);
});
