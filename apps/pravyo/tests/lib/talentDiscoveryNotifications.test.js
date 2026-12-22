jest.mock("@/models/UserNotification", () => ({
  __esModule: true,
  default: { create: jest.fn() },
}));
jest.mock("@/lib/notifications/devicePush", () => ({
  pushUserNotifications: jest.fn(),
}));
jest.mock("@pravyo/platform/webPush", () => ({
  sendAccountPush: jest.fn(),
}));

import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { sendAccountPush } from "@pravyo/platform/webPush";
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
  UserNotification.create.mockImplementation(async (row) => ({ _id: `notification-${row.entityId}`, ...row }));
  pushUserNotifications.mockResolvedValue({ sent: 1 });
  sendAccountPush.mockResolvedValue({ sent: 1 });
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

it("pushes the organiser when the school decides, without student identity", async () => {
  await notifyTalentOrganizerOfSchoolDecision(request, { approved: true });

  expect(sendAccountPush).toHaveBeenCalledWith(
    { role: "ORGANIZER", accountIds: ["organizer-1"] },
    expect.objectContaining({
      title: "School approved your talent request",
      href: "/organizer/talent-discovery",
      body: expect.stringContaining("Football"),
    })
  );
  expect(JSON.stringify(sendAccountPush.mock.calls[0])).not.toContain("student-1");
});

it("pushes the organiser after the student decides", async () => {
  await notifyTalentOrganizerOfStudentDecision(request, { accepted: true });

  expect(sendAccountPush).toHaveBeenCalledWith(
    { role: "ORGANIZER", accountIds: ["organizer-1"] },
    expect.objectContaining({
      title: "A student accepted your talent request",
      href: "/organizer/talent-discovery",
    })
  );
});
