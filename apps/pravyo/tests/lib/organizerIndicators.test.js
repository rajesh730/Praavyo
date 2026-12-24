// What Home says is waiting for an organisation, and what opening a screen clears.
jest.mock("@/models/Event", () => ({ __esModule: true, default: { countDocuments: jest.fn() } }));
jest.mock("@/models/Training", () => ({ __esModule: true, default: { find: jest.fn(), countDocuments: jest.fn() } }));
jest.mock("@/models/TrainingRegistration", () => ({ __esModule: true, default: { countDocuments: jest.fn() } }));
jest.mock("@pravyo/db/models/TalentOpportunity", () => ({ __esModule: true, default: { countDocuments: jest.fn() } }));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: { countDocuments: jest.fn(), find: jest.fn(), updateMany: jest.fn() } }));
jest.mock("@/lib/infrastructure/db", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushUserNotifications: jest.fn() }));

import Event from "@/models/Event";
import Training from "@/models/Training";
import TrainingRegistration from "@/models/TrainingRegistration";
import TalentOpportunity from "@pravyo/db/models/TalentOpportunity";
import UserNotification from "@/models/UserNotification";
import { getWorkIndicators } from "@/lib/notifications/workIndicators";
import { markOrganizerNotifications } from "@/lib/notifications/organizerInbox";

it("counts only this organisation's own work, and adds up new students", async () => {
  Event.countDocuments.mockImplementation(async (query) => (query.status === "APPROVED" ? 2 : 1));
  Training.find.mockReturnValue({ distinct: async () => ["t1"] });
  Training.countDocuments.mockResolvedValue(0);
  TrainingRegistration.countDocuments.mockResolvedValue(3);
  TalentOpportunity.countDocuments.mockResolvedValue(0);
  UserNotification.countDocuments.mockResolvedValue(1);
  UserNotification.find.mockReturnValue({ select: () => ({ lean: async () => [{ metadata: { count: 5 } }, { metadata: { count: 2 } }] }) });

  const result = await getWorkIndicators({ user: { id: "o1", role: "ORGANIZER" } });
  const count = (key) => (result.indicators || result)[key]?.count || 0;
  expect(["results", "newStudents", "attendance", "acceptedStudents", "events", "trainings", "talent"].map((key) => count(`organizer.${key}`))).toEqual([2, 7, 3, 1, 3, 3, 1]);
  Event.countDocuments.mock.calls.forEach(([query]) => expect(query).toMatchObject({ ownerType: "ORGANIZER", ownerId: "o1" }));
  expect(TrainingRegistration.countDocuments.mock.calls[0][0].training).toEqual({ $in: ["t1"] });
});

it("clears only the opened event's news", async () => {
  await markOrganizerNotifications("o1", { about: ["EVENT_ENTRIES_JOINED"], entityId: "e1" });
  expect(UserNotification.updateMany.mock.calls[0][0]).toMatchObject({ recipientUser: "o1", entityId: "e1", "metadata.action": { $in: ["EVENT_ENTRIES_JOINED"] } });
});
