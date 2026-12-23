jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/UserNotification", () => ({ __esModule: true, default: { distinct: jest.fn(), insertMany: jest.fn(async (rows) => rows) } }));
jest.mock("@pravyo/platform/webPush", () => ({ sendAccountPush: jest.fn() }));

import Student from "@/models/Student";
import UserNotification from "@pravyo/db/models/UserNotification";
import { sendAccountPush } from "@pravyo/platform/webPush";
import { notifyIndependentsOfOpenEvent } from "@/lib/notifications/openEventNotifications";

const event = (extra = {}) => ({
  _id: "e1", title: "Solo Song", date: new Date(Date.now() + 864e5), openToIndependents: true, eventScope: "PLATFORM",
  status: "APPROVED", participationFormat: "INDIVIDUAL", eligibleGrades: ["Grade 8"], ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  Student.find.mockReturnValue({ select: () => ({ lean: async () => [{ _id: "s8", grade: "Grade 8" }, { _id: "s9", grade: "Grade 9" }] }) });
  UserNotification.distinct.mockResolvedValue([]);
});

it("tells independent students of the event's grades, on the bell and the device", async () => {
  expect(await notifyIndependentsOfOpenEvent(event())).toEqual({ students: 1 });
  expect(Student.find.mock.calls[0][0].status).toBe("INDEPENDENT");
  expect(UserNotification.insertMany.mock.calls[0][0]).toEqual([expect.objectContaining({ recipientStudent: "s8", school: null, href: "/student/events/e1" })]);
  expect(sendAccountPush.mock.calls[0][0]).toEqual({ role: "STUDENT", accountIds: ["s8"] });
});

it("tells everyone when the event has no grades, and nobody twice", async () => {
  UserNotification.distinct.mockResolvedValue(["open-event:e1:s8"]);
  expect(await notifyIndependentsOfOpenEvent(event({ eligibleGrades: [] }))).toEqual({ students: 1 });
  expect(sendAccountPush.mock.calls[0][0].accountIds).toEqual(["s9"]);
});

it.each([
  ["closed to them", { openToIndependents: false }],
  ["still waiting for approval", { status: "PENDING" }],
  ["a team event", { participationFormat: "TEAM" }],
  ["past its deadline", { registrationDeadline: new Date(Date.now() - 3 * 864e5) }],
])("stays silent for an event that is %s", async (_label, extra) => {
  expect(await notifyIndependentsOfOpenEvent(event(extra))).toEqual({ students: 0 });
  expect(Student.find).not.toHaveBeenCalled();
});
