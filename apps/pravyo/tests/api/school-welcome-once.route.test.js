// One account, one welcome email (owner, 2026-12-27).
jest.mock("next-auth", () => ({ getServerSession: jest.fn(async () => ({ user: { id: "a1", role: "SUPER_ADMIN" } })) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn(async () => ({ session: { user: { id: "a1", role: "SUPER_ADMIN" } } })) }));
jest.mock("@/lib/freeTraining/emailTraining", () => ({ emailTraining: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/User", () => ({ __esModule: true, default: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), updateOne: jest.fn() } }));
jest.mock("@/lib/notifications/workIndicatorRealtime", () => ({ publishWorkIndicatorsUpdate: jest.fn() }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendSchoolApprovalEmail: jest.fn() }));
jest.mock("@pravyo/cas/lib/curriculum/casLibraryService", () => ({ provisionDefaultCurriculum: jest.fn() }));
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn(), actorFrom: jest.fn(() => ({})) }));

import { PUT } from "@/app/api/schools/[id]/status/route";
import User from "@/models/User";
import { emailTraining } from "@/lib/freeTraining/emailTraining";
import { sendSchoolApprovalEmail } from "@/lib/infrastructure/emailService";

const ID = "64b000000000000000000001";

it.each([
  ["PENDING", "APPROVED", false, 1],
  ["REJECTED", "APPROVED", false, 1],
  ["PENDING", "APPROVED", true, 0],
  ["UNSUBSCRIBED", "APPROVED", false, 0],
  ["APPROVED", "SUBSCRIBED", false, 0],
  ["PENDING", "REJECTED", false, 0],
])("%s to %s (welcomed before: %s) sends %i", async (from, to, welcomed, times) => {
  User.updateOne.mockResolvedValue({ modifiedCount: welcomed ? 0 : 1 });
  emailTraining.mockClear();
  sendSchoolApprovalEmail.mockClear().mockResolvedValue({ success: true });
  const school = { _id: ID, status: from, email: "school@example.com", schoolName: "Hill School", schoolPhone: "9800000000" };
  User.findOne.mockReturnValue({ select: () => ({ lean: async () => school }) });
  User.findOneAndUpdate.mockResolvedValue({ ...school, status: to });
  const response = await PUT(new Request("http://localhost/x", { method: "PUT", body: JSON.stringify({ status: to }) }), { params: Promise.resolve({ id: ID }) });
  expect(response.status).toBe(200);
  expect(sendSchoolApprovalEmail).toHaveBeenCalledTimes(times);
  expect(emailTraining).toHaveBeenCalledTimes(times);
});
