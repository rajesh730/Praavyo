jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: { create: jest.fn(async (rows) => rows) } }));
jest.mock("@/models/ParticipationRequest", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushUserNotifications: jest.fn() }));
jest.mock("@/lib/notifications/parentNotifications", () => ({ notifyGuardians: jest.fn().mockResolvedValue({ sent: 1 }) }));

import ParticipationRequest from "@/models/ParticipationRequest";
import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { notifyGuardians } from "@/lib/notifications/parentNotifications";
import { newlyRegisteredStudents, notifyEventRegistration } from "@/lib/notifications/eventRegistrationNotifications";

const event = { _id: "e1", title: "Quiz" };
beforeEach(() => jest.clearAllMocks());

it("finds only the students this save added", async () => {
  ParticipationRequest.find.mockReturnValue({ distinct: async () => ["a", "b"] });
  await expect(newlyRegisteredStudents("e1", "s1", ["a"])).resolves.toEqual(["b"]);
});

it("tells each student and guardians, in the bell and on the device", async () => {
  await notifyEventRegistration({ event, schoolId: "s1", studentIds: ["a", "b", "a"] });
  expect(UserNotification.create.mock.calls[0][0].map((row) => row.recipientStudent)).toEqual(["a", "b"]);
  expect(pushUserNotifications).toHaveBeenCalledTimes(1);
  expect(notifyGuardians).toHaveBeenCalledTimes(2);
});

it("stays silent when nobody is new", async () => {
  await notifyEventRegistration({ event, schoolId: "s1", studentIds: [] });
  expect(UserNotification.create).not.toHaveBeenCalled();
});
