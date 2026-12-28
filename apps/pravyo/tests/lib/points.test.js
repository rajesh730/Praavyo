function mockModel(extra) { return { __esModule: true, default: extra }; }
jest.mock("@/models/KhojWord", () => mockModel({ countDocuments: jest.fn(async () => 3) }));
jest.mock("@/models/SchoolMagazineArticle", () => mockModel({ countDocuments: jest.fn(async () => 2) }));
jest.mock("@/models/Achievement", () => mockModel({ find: jest.fn() }));
jest.mock("@/models/Event", () => mockModel({}));
jest.mock("@pravyo/db/models/PortfolioEntry", () => mockModel({ countDocuments: jest.fn(async () => 1) }));

import Achievement from "@/models/Achievement";
import KhojWord from "@/models/KhojWord";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import PointsList from "@/components/student/PointsList";
import { studentPoints } from "@/lib/points/studentPoints";
import { draw, words } from "../helpers/drawnScreen";

it("adds up every activity, and leaves out what is not final or not checked", async () => {
  const query = { select: () => query, populate: () => query, lean: async () => [
    { placement: "WINNER", event: { resultsPublished: true } },
    { placement: "PARTICIPANT" },
    { placement: "WINNER", event: { resultsPublished: false } },
    { placement: "WINNER", certificateRevokedAt: new Date() },
  ] };
  Achievement.find.mockReturnValue(query);
  const points = await studentPoints("s1");
  // 3 words, 2 pieces, 2 events, 1 prize, 1 verified item.
  expect(points.total).toBe(30 + 40 + 60 + 50 + 20);
  expect(points.parts.map(({ id, count }) => [id, count])).toEqual([["words", 3], ["writing", 2], ["events", 2], ["prizes", 1], ["portfolio", 1]]);
  expect(KhojWord.countDocuments.mock.calls[0][0]).toMatchObject({ student: "s1", removedAt: null });
  expect(PortfolioEntry.countDocuments.mock.calls[0][0]).toMatchObject({ certificate: null, "verification.status": "VERIFIED" });
});

it("shows visitors only what there is, and the student every way to earn", () => {
  const parts = [["words", 3, 30], ["writing", 0, 0], ["events", 0, 0], ["prizes", 0, 0], ["portfolio", 0, 0]].map(([id, count, points]) => ({ id, count, points }));
  expect(words(draw(<PointsList parts={parts} />))).toBe("Old words saved 3 30");
  const own = words(draw(<PointsList parts={parts} own />));
  expect(own).toContain("Save an old word in Khoj 10 points each, 3 done 30");
  expect(own).toContain("Win a prize 50 points each 0");
});
