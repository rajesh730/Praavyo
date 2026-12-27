/** Super Admin's devices ring when a school or a student joins Praavyo. */
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/platform/webPush", () => ({ sendAccountPush: jest.fn(async () => ({ sent: 1 })) }));
jest.mock("@/lib/notifications/workIndicatorRealtime", () => ({ publishWorkIndicatorsUpdate: jest.fn() }));
jest.mock("@/lib/infrastructure/afterResponse", () => ({ runAfterResponse: (task) => task() }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendSchoolRegistrationReceivedEmail: jest.fn(async () => ({ success: true })) }));
jest.mock("@/lib/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@/lib/identity/iemisRegistry", () => ({ checkSchoolIemis: jest.fn(async () => ({ iemisNumber: "123456789" })) }));
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn() }));
jest.mock("@/models/SchoolConfig", () => ({ __esModule: true, default: { findOneAndUpdate: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findOne: jest.fn(async () => null), create: jest.fn(async (doc) => ({ _id: "school1", ...doc })) } }));

import { sendAccountPush } from "@pravyo/platform/webPush";
import { POST } from "@/app/api/register/route";
import { HREF_INDICATOR_KEYS } from "@/components/navigation/appNavigation";
import { STUDENTS_SEEN, notifyAdminsOfStudent, notifyAdminsOfWriting } from "@/lib/notifications/adminNotifications";
import User from "@/models/User";

const register = () => POST(new Request("http://localhost/api/register", { method: "POST", body: JSON.stringify({ email: "s@example.com", password: "school123", schoolName: "Shree Janata", principalName: "Hari Rai", schoolLocation: "Dharan", district: "Sunsari", schoolPhone: "025000000", iemisNumber: "123456789" }) }));

beforeEach(() => jest.clearAllMocks());

it("rings for a new school, which opens Approvals", async () => {
  expect((await register()).status).toBe(201);
  expect(sendAccountPush.mock.calls).toEqual([[{ role: "SUPER_ADMIN" }, { notificationId: "school-registered-school1", title: "New school to approve", body: "Shree Janata, Sunsari", href: "/admin/dashboard?tab=approvals", schoolId: null }]]);
});

it("does not ring when the registration is refused", async () => {
  User.findOne.mockResolvedValueOnce({ _id: "other" });
  expect((await register()).status).toBe(400);
  expect(sendAccountPush).not.toHaveBeenCalled();
});

it("rings for a student, and an alert that fails never fails the registration", async () => {
  await notifyAdminsOfStudent({ id: "s1", name: "Sita Rai", grade: "Grade 11" });
  expect(sendAccountPush).toHaveBeenCalledWith({ role: "SUPER_ADMIN" }, expect.objectContaining({ title: "New student joined", body: "Sita Rai, Grade 11", href: "/admin/independent-students" }));
  jest.spyOn(console, "error").mockImplementation(() => {});
  sendAccountPush.mockRejectedValueOnce(new Error("no network"));
  expect((await register()).status).toBe(201);
});

it("rings for public writing, again after a change, and opens that student", async () => {
  const piece = (submittedAt) => notifyAdminsOfWriting({ article: { _id: "w1", title: "The river", submittedAt }, student: { _id: "s1", name: "Sita Rai" } });
  await piece(new Date(1));
  await piece(new Date(2));
  const sent = sendAccountPush.mock.calls.map(([, alert]) => alert);
  expect(sent[0]).toMatchObject({ title: "New student writing to read", body: "Sita Rai: The river", href: "/admin/independent-students/s1" });
  expect(sent[0].notificationId).not.toBe(sent[1].notificationId);
});

it("counts new students beside their list in the menu", () => {
  expect(HREF_INDICATOR_KEYS["/admin/independent-students"]).toBe(STUDENTS_SEEN);
});
