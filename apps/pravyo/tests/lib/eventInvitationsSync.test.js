jest.mock("@/models/Event", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/EventSchoolInvitation", () => ({ __esModule: true, default: { updateMany: jest.fn(async () => ({ modifiedCount: 0 })), bulkWrite: jest.fn(async () => ({ upsertedIds: {} })), find: jest.fn(() => ({ distinct: async () => [] })) } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: {} }));
jest.mock("@pravyo/platform/webPush", () => ({ sendAccountPush: jest.fn() }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushUserNotifications: jest.fn() }));
jest.mock("@/lib/schools/schoolAudience", () => ({ findAudienceSchoolIds: jest.fn(async () => ["s1"]), schoolMatchesAudience: jest.fn() }));

import mongoose from "mongoose";
import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import { syncEventSchoolInvitations } from "@/lib/events/eventInvitations";

// Editing an event passes its ObjectId, which has an `_id` of its own.
it("keeps every school's invitation when a published event is edited", async () => {
  const id = new mongoose.Types.ObjectId();
  Event.findById.mockResolvedValue({ _id: id, eventScope: "PLATFORM", status: "APPROVED", lifecycleStatus: "ACTIVE", visibility: "INVITED", title: "Quiz" });
  await expect(syncEventSchoolInvitations(id)).resolves.toMatchObject({ invitedSchools: 1 });
  expect(Event.findById).toHaveBeenCalledWith(id);
  const withdrawals = EventSchoolInvitation.updateMany.mock.calls.filter(([, update]) => update.$set.status === "WITHDRAWN");
  expect(withdrawals).toHaveLength(1);
  expect(withdrawals[0][0].school).toEqual({ $nin: ["s1"] });
});
