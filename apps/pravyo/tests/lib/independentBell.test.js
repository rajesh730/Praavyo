// A student without a school has a bell, and it never holds a school's notices.
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/desk/deskAlert", () => ({ deskNotice: jest.fn(async () => null) }));
const mockFind = (value) => { const chain = { select: () => chain, sort: () => chain, limit: () => chain, lean: async () => value }; return jest.fn(() => chain); };
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/Notice", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/Event", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/EventNotice", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/ParticipationRequest", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/User", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/UserSurfaceSeenState", () => ({ __esModule: true, default: { findOneAndUpdate: () => ({ lean: async () => ({ seenAt: new Date(0) }) }) } }));

import Event from "@/models/Event";
import EventNotice from "@/models/EventNotice";
import Notice from "@/models/Notice";
import ParticipationRequest from "@/models/ParticipationRequest";
import Student from "@/models/Student";
import User from "@/models/User";
import UserNotification from "@/models/UserNotification";
import { deskNotice } from "@/lib/desk/deskAlert";
import { getStudentNotificationPayload } from "@/lib/notifications/studentNotifications";

const session = { user: { id: "s1", role: "STUDENT", email: "s@example.com" } };

beforeEach(() => {
  Notice.find = mockFind([]);
  Event.find = mockFind([]);
  ParticipationRequest.find = jest.fn(() => ({ distinct: async () => [] }));
  UserNotification.find = mockFind([{ _id: "n1", title: "New event", category: "EVENT", publishedAt: new Date() }]);
});

it("shows their own alerts and asks for no school's notices", async () => {
  Student.findOne = mockFind({ _id: "s1", grade: "Grade 8", status: "INDEPENDENT" });
  const { notifications, unreadCount } = await getStudentNotificationPayload(session);
  expect(notifications.map((row) => row.title)).toEqual(["New event"]);
  expect(unreadCount).toBe(1);
  expect(Student.findOne.mock.calls[0][0].status.$in).toContain("INDEPENDENT");
  expect(Notice.find.mock.calls.map(([query]) => query.scope)).toEqual(["PLATFORM"]);
  expect(Event.find).not.toHaveBeenCalled();
  expect(UserNotification.find.mock.calls[0][0]).toMatchObject({ recipientStudent: "s1", school: { $in: [null, null] } });
});

it("shows Praavyo's notice and the notice of an event they entered, with who sent it", async () => {
  Student.findOne = mockFind({ _id: "s1", grade: "Grade 8", status: "INDEPENDENT" });
  Notice.find = mockFind([{ _id: "p1", title: "Welcome", content: "Hello", publishedAt: new Date() }]);
  ParticipationRequest.find = jest.fn(() => ({ distinct: async () => ["e1"] }));
  Event.find = mockFind([{ _id: "e1", title: "Quiz", ownerType: "ORGANIZER", ownerId: "o1" }]);
  EventNotice.find = mockFind([{ _id: "en1", event: "e1", title: "Bring a pen", message: "Blue", publishedAt: new Date() }]);
  User.find = mockFind([{ _id: "o1", organizationName: "Science Club" }]);
  const { notifications } = await getStudentNotificationPayload(session);
  expect(notifications).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: "p1", noticeType: "GENERAL", storageType: "NOTICE", from: "Praavyo" }),
    expect.objectContaining({ id: "en1", noticeType: "EVENT", from: "Science Club", href: "/student/events/e1?tab=notices" }),
  ]));
  expect(Notice.find.mock.calls[0][0]["targetAudience.students"]).toBe(true);
  expect(ParticipationRequest.find.mock.calls[0][0]).toMatchObject({ student: "s1", school: null });
  expect(EventNotice.find.mock.calls[0][0]).toMatchObject({ round: null, status: "PUBLISHED", visibility: "PUBLIC" });
});

it("holds the Praavyo Desk alert", async () => {
  Student.findOne = mockFind({ _id: "s1", grade: "Grade 8", status: "INDEPENDENT" });
  deskNotice.mockResolvedValueOnce({ id: "desk-1", noticeType: "DESK", title: "New post", publishedAt: new Date(), isRead: false });
  const { notifications, unreadCount } = await getStudentNotificationPayload(session);
  expect([notifications.map((row) => row.noticeType).sort(), unreadCount]).toEqual([["DESK", "EVENT"], 2]);
});

it("still asks for a school student's own school", async () => {
  Student.findOne = mockFind({ _id: "s1", grade: "Grade 8", school: "sch" });
  await getStudentNotificationPayload(session);
  expect(Notice.find.mock.calls.map(([query]) => query.school)).toEqual(["sch"]);
});
