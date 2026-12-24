jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/parents/parentAccess", () => ({ requireParentChild: jest.fn() }));
jest.mock("@/models/Achievement", () => ({
  __esModule: true,
  default: { find: jest.fn() },
}));
jest.mock("@/models/SchoolMagazineArticle", () => ({
  __esModule: true,
  default: { find: jest.fn(), findOne: jest.fn() },
}));
jest.mock("@/models/MagazineIssue", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { find: jest.fn() },
}));

import { requireParentChild } from "@/lib/parents/parentAccess";
import Achievement from "@/models/Achievement";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import User from "@/models/User";
import { PARENT_VISIBLE_WRITING } from "@/lib/parents/childWriting";
import { GET as getPortfolio } from "@/app/api/parent/portfolio/route";
import { GET as getWriting } from "@/app/api/parent/writings/[id]/route";

const student = {
  _id: "student-1",
  name: "Asha",
  school: "school-1",
  enrollments: [],
};

function chainTo(value, methods) {
  const chain = {};
  for (const method of methods) chain[method] = jest.fn(() => chain);
  chain.lean = jest.fn().mockResolvedValue(value);
  return chain;
}

beforeEach(() => {
  jest.clearAllMocks();
  requireParentChild.mockResolvedValue({
    student,
    context: {
      studentId: "student-1",
      schoolId: "school-1",
      schoolName: "Pravyo School",
    },
  });
  Achievement.find.mockReturnValue(
    chainTo([], ["sort", "limit", "select", "populate"])
  );
  User.find.mockReturnValue(chainTo([], ["select"]));
});

it("returns only approved or published writing, with its magazine selection", async () => {
  const writing = {
    _id: "writing-1",
    school: "school-1",
    title: "My Poem",
    content: "Poem text",
    preview: "Poem text",
    status: "APPROVED",
    magazineIssue: {
      _id: "issue-1",
      title: "August Magazine 1",
      status: "DRAFT",
    },
    isMagazinePublished: false,
    updatedAt: new Date("2026-08-26"),
  };
  SchoolMagazineArticle.find.mockReturnValue(
    chainTo([writing], ["sort", "limit", "select", "populate"])
  );

  const response = await getPortfolio(
    new Request("http://localhost/api/parent/portfolio?studentId=student-1")
  );
  const json = await response.json();

  expect(response.status).toBe(200);
  expect(SchoolMagazineArticle.find).toHaveBeenCalledWith({
    authorStudent: "student-1",
    isDeleted: { $ne: true },
    ...PARENT_VISIBLE_WRITING,
  });
  expect(json.data.writings[0]).toMatchObject({
    title: "My Poem",
    status: "APPROVED",
    magazineSelected: true,
    magazinePublished: false,
    magazineIssue: { title: "August Magazine 1" },
  });
});

it("does not open a private draft", async () => {
  SchoolMagazineArticle.findOne.mockReturnValue(chainTo(null, ["select", "populate"]));

  const response = await getWriting(
    new Request("http://localhost/api/parent/writings/writing-1?studentId=student-1"),
    { params: Promise.resolve({ id: "writing-1" }) }
  );

  expect(response.status).toBe(404);
  expect(SchoolMagazineArticle.findOne).toHaveBeenCalledWith({
    _id: "writing-1",
    authorStudent: "student-1",
    isDeleted: { $ne: true },
    ...PARENT_VISIBLE_WRITING,
  });
  expect(PARENT_VISIBLE_WRITING).toEqual({ $or: [{ isPublished: true }, { status: "APPROVED" }] });
});

it("sends the year's start, so the parent's calendar can show it", async () => {
  requireParentChild.mockResolvedValue({
    student: { ...student, enrollments: [{ school: "school-1", academicYear: "2026-27", academicYearStart: 2026 }] },
    context: { studentId: "student-1", schoolId: "school-1", schoolName: "Pravyo School" },
  });
  SchoolMagazineArticle.find.mockReturnValue(chainTo([], ["sort", "limit", "select", "populate"]));
  const response = await getPortfolio(new Request("http://localhost/api/parent/portfolio?studentId=student-1"));
  expect(JSON.stringify((await response.json()).data)).toContain('"academicYearStart":2026');
});

it("shows a prize only after its results are published", async () => {
  SchoolMagazineArticle.find.mockReturnValue(chainTo([], ["sort", "limit", "select", "populate"]));
  const won = (id, event, extra = {}) => ({ _id: id, placement: "WINNER", createdAt: new Date("2026-08-26"), event, ...extra });
  Achievement.find.mockReturnValue(chainTo([
    won("a-checking", { _id: "e1", title: "Still checking", resultsPublished: false }),
    won("a-out", { _id: "e2", title: "Results out", resultsPublished: true }),
    won("a-joined", { _id: "e3", title: "Took part", resultsPublished: true }, { placement: "PARTICIPANT" }),
  ], ["sort", "limit", "select", "populate"]));

  const response = await getPortfolio(new Request("http://localhost/api/parent/portfolio?studentId=student-1"));
  const text = JSON.stringify((await response.json()).data);
  const { achievements } = JSON.parse(text);

  expect(text).not.toContain("a-checking");
  expect(achievements).toHaveLength(1);
  expect(JSON.stringify(achievements)).toContain("a-out");
});
