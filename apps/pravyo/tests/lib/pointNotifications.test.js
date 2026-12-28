/** The student hears of each point once: a published piece, a saved old word. */
jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/KhojWord", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));
jest.mock("@/lib/notifications/trainingNotifications", () => ({ upsertNotifications: jest.fn(async (rows) => rows) }));
jest.mock("@/lib/points/studentPoints", () => ({ studentPoints: jest.fn(async () => ({ total: 4 })) }));

import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { congratulateWord, congratulateWriting } from "@/lib/notifications/pointNotifications";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import KhojWord from "@/models/KhojWord";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";

const chain = (value) => { const one = { select: () => one, lean: async () => value }; return one; };
const piece = (change) => SchoolMagazineArticle.findById.mockReturnValue(chain({ _id: "a1", title: "My village", authorStudent: "s1", status: "APPROVED", ...change }));
beforeEach(() => {
  jest.clearAllMocks();
  Student.findOne.mockReturnValue(chain({ _id: "s1", name: "Sita Rai" }));
});

it("congratulates on a published piece, one key per piece", async () => {
  piece();
  expect(await congratulateWriting("a1")).toBe(true);
  const [[[row]]] = upsertNotifications.mock.calls;
  expect(row).toMatchObject({
    recipientStudent: "s1", title: "Congratulations, Sita! 🎉", dedupeKey: "points:writing:a1", href: "/student/journey/points",
    message: "“My village” is published. You got 1 point and now have 4. Keep going!",
  });
  expect(row).not.toHaveProperty("school");
  expect(publishRealtimeEvent).toHaveBeenCalledTimes(1);
});

it("says nothing about a draft, a piece waiting for the school or a deleted one", async () => {
  for (const change of [{ status: "DRAFT" }, { status: "SUBMITTED" }, { isDeleted: true }]) {
    piece(change);
    expect(await congratulateWriting("a1")).toBe(false);
  }
  expect(upsertNotifications).not.toHaveBeenCalled();
});

it("does the same for an old word, and never breaks the saving", async () => {
  KhojWord.findOne.mockReturnValue(chain({ _id: "w1", word: "ढिकी", student: "s1" }));
  Student.findOne.mockReturnValue(chain({ _id: "s1", name: "Sita Rai", school: "k1" }));
  await congratulateWord("w1");
  expect(upsertNotifications.mock.calls[0][0][0]).toMatchObject({ school: "k1", dedupeKey: "points:words:w1", message: "Your old word “ढिकी” is saved. You got 1 point and now have 4. Keep going!" });
  upsertNotifications.mockRejectedValueOnce(new Error("down"));
  jest.spyOn(console, "error").mockImplementationOnce(() => {});
  expect(await congratulateWord("w1")).toBe(false);
});
