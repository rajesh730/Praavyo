jest.mock("@/models/UserNotification", () => ({
  __esModule: true,
  default: { create: jest.fn() },
}));
jest.mock("@/lib/notifications/devicePush", () => ({
  pushUserNotifications: jest.fn(),
}));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));

import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import {
  notifyTalentOrganizerOfSchoolDecision,
  notifyTalentOrganizerOfStudentDecision,
  notifyTalentSchoolOfRequest,
  notifyTalentStudentOfRequest,
} from "@/lib/notifications/talentDiscoveryNotifications";

const request = {
  _id: "request-1",
  organizer: "organizer-1",
  student: "student-1",
  school: "school-1",
  item: "Football",
  opportunityTitle: "Football trial",
};

beforeEach(() => {
  jest.clearAllMocks();
  UserNotification.create.mockImplementation(async (row) => (Array.isArray(row) ? row : { _id: `notification-${row.entityId}`, ...row }));
  pushUserNotifications.mockResolvedValue({ sent: 1 });
});

it("creates a school bell alert and pushes it to the school device", async () => {
  await notifyTalentSchoolOfRequest(request);

  expect(UserNotification.create).toHaveBeenCalledWith(expect.objectContaining({
    targetRole: "SCHOOL_ADMIN",
    recipientUser: "school-1",
    entityId: "request-1",
  }));
  expect(pushUserNotifications).toHaveBeenCalledWith([
    expect.objectContaining({ targetRole: "SCHOOL_ADMIN" }),
  ]);
});

it("pushes the student without exposing identity to the organiser", async () => {
  await notifyTalentStudentOfRequest(request);

  expect(pushUserNotifications).toHaveBeenCalledWith([
    expect.objectContaining({ targetRole: "STUDENT", recipientStudent: "student-1" }),
  ]);
  expect(UserNotification.create.mock.calls[0][0].message).toContain("Football trial");
});

it("puts the school's answer in the organiser's bell, without the student", async () => {
  await notifyTalentOrganizerOfSchoolDecision(request, { approved: true });

  const [row] = UserNotification.create.mock.calls[0][0];
  expect(row).toMatchObject({ targetRole: "ORGANIZER", recipientUser: "organizer-1", title: "School approved your talent request" });
  expect(row.message).toContain("Football");
  expect(JSON.stringify(row)).not.toContain("student-1");
  expect(pushUserNotifications).toHaveBeenCalledTimes(1);
});

it("tells the organiser and the school when the student says yes", async () => {
  await notifyTalentOrganizerOfStudentDecision(request, { accepted: true, organizerName: "Music Club", studentName: "Ram" });

  expect(UserNotification.create.mock.calls[0][0][0]).toMatchObject({ targetRole: "ORGANIZER", title: "A student accepted your talent request" });
  expect(UserNotification.create.mock.calls[1][0]).toMatchObject({ targetRole: "SCHOOL_ADMIN", school: "school-1", title: "Ram said yes to Music Club" });
});

it("does not trouble the school when the student says no", async () => {
  await notifyTalentOrganizerOfStudentDecision(request, { accepted: false });
  expect(UserNotification.create).toHaveBeenCalledTimes(1);
});
