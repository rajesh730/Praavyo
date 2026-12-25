jest.mock("@/models/MagazineIssue", () => ({
  __esModule: true,
  default: { find: jest.fn(), findOne: jest.fn(), create: jest.fn(async (issue) => issue) },
}));

import MagazineIssue from "@/models/MagazineIssue";
import { findOpenMagazineIssue, getOrCreateCurrentMagazineIssue, listOpenMagazineIssues, serializeMagazineIssue } from "@/lib/writing/magazineIssues";

describe("open magazine issues", () => {
  it("lists only draft magazines explicitly opened for student writing", async () => {
    MagazineIssue.find.mockReturnValue({ sort: () => ({ lean: async () => [] }) });
    await listOpenMagazineIssues("school-1");
    expect(MagazineIssue.find).toHaveBeenCalledWith({
      school: "school-1",
      status: "DRAFT",
      acceptingSubmissions: true,
    });
  });

  it("will not resolve a closed draft as a valid student target", async () => {
    MagazineIssue.findOne.mockReturnValue({ lean: async () => null });
    await findOpenMagazineIssue("school-1", "507f1f77bcf86cd799439011");
    expect(MagazineIssue.findOne).toHaveBeenCalledWith({
      _id: "507f1f77bcf86cd799439011",
      school: "school-1",
      status: "DRAFT",
      acceptingSubmissions: true,
    });
  });

  it("exposes the separate writing state to the school dashboard", () => {
    const issue = serializeMagazineIssue({
      _id: "issue-1",
      title: "May Magazine 1",
      titleEdited: true,
      month: 5,
      year: 2026,
      weekNumber: 1,
      status: "DRAFT",
      acceptingSubmissions: true,
      writingOpenedAt: new Date("2026-05-01"),
    });
    expect(issue.acceptingSubmissions).toBe(true);
    expect(issue.writingOpenedAt).toEqual(new Date("2026-05-01"));
  });

  it("says if families were already told that it is out", () => {
    expect(serializeMagazineIssue({ _id: "issue-1", status: "DRAFT" }).announced).toBe(false);
    expect(serializeMagazineIssue({ _id: "issue-1", status: "DRAFT", publishedNotice: "n1" }).announced).toBe(true);
  });
});

describe("the number of a new magazine", () => {
  const next = async (highest) => {
    MagazineIssue.findOne.mockReturnValue({ sort: () => ({ select: () => ({ lean: async () => highest }) }) });
    const { title, weekNumber } = await getOrCreateCurrentMagazineIssue("school-1", new Date("2026-12-20T06:00:00Z"));
    return [title, weekNumber];
  };

  it("follows the highest of its month, so that a deleted one never gives two the same name", async () => {
    expect(await next(null)).toEqual(["December Magazine 1", 1]);
    expect(await next({ weekNumber: 2 })).toEqual(["December Magazine 3", 3]);
    expect(MagazineIssue.findOne).toHaveBeenLastCalledWith({ school: "school-1", month: 12, year: 2026 });
  });
});
