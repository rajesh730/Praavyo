// Organisations: their own password first, a bell that keeps every alert, and
// a next step after a student says yes (owner, 2026-12-23).
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("bcryptjs", () => ({ __esModule: true, default: { compare: jest.fn(), hash: jest.fn(async () => "hash") } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), exists: jest.fn(), create: jest.fn() } }));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: { create: jest.fn(async (rows) => rows), findOneAndUpdate: jest.fn(), updateOne: jest.fn(), updateMany: jest.fn(), countDocuments: jest.fn(async () => 0) } }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushUserNotifications: jest.fn() }));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));
jest.mock("@pravyo/db/models/TalentOrganizerApplication", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@pravyo/db/models/TalentDiscoveryRequest", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/StudentTalentProfile", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/Student", () => ({}));
jest.mock("@/lib/talent/organizerReviews", () => ({ announceSubmission: jest.fn(), assertActiveOrganizer: jest.fn() }));
jest.mock("@/lib/talent/talentDiscovery", () => ({ isTalentProfileDiscoverable: jest.fn(), talentCategory: jest.fn() }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendOrganizerDecisionEmail: jest.fn() }));
jest.mock("@/models/MediaAsset", () => ({ __esModule: true, default: {} }));
jest.mock("@/lib/media/mediaCleanup", () => ({ deleteMediaAssets: jest.fn() }));

import { getServerSession } from "next-auth";
import User from "@/models/User";
import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { sendOrganizerDecisionEmail } from "@/lib/infrastructure/emailService";
import { markOrganizerNotifications, notifyOrganizerOfEntries } from "@/lib/notifications/organizerInbox";
import TalentOrganizerApplication from "@pravyo/db/models/TalentOrganizerApplication";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import { GET as listRequests } from "@/app/api/talent-discovery/requests/route";
import { POST as changePassword } from "@/app/api/organizer/password/route";
import { PATCH as saveProfile } from "@/app/api/organizer/profile/route";
import { PATCH as decideApplication } from "@/app/api/admin/talent-organizer-applications/[id]/route";

const ID = "507f1f77bcf86cd799439011";
const signIn = (user) => getServerSession.mockResolvedValue({ user: { id: ID, role: "ORGANIZER", status: "APPROVED", ...user } });
const send = (body) => new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) });
const finds = (rows) => {
  const query = {};
  ["populate", "sort", "limit"].forEach((name) => (query[name] = () => query));
  query.lean = async () => rows;
  TalentDiscoveryRequest.find.mockReturnValue(query);
};

beforeEach(() => {
  jest.clearAllMocks();
  signIn();
});

describe("the starting password", () => {
  it("opens nothing", async () => {
    signIn({ mustChangePassword: true });
    const response = await listRequests(send({}));
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("PASSWORD_CHANGE_REQUIRED");
  });
  it("can be changed, but not to itself", async () => {
    signIn({ mustChangePassword: true });
    const response = await changePassword(send({ currentPassword: "given1234", newPassword: "password@123" }));
    expect(response.status).toBe(400);
    expect(User.findOne).not.toHaveBeenCalled();
  });
});

describe("after a student says yes", () => {
  const row = {
    _id: "r1", status: "ACCEPTED", item: "Singing",
    school: { schoolName: "Green", schoolPhone: "01-555", principalName: "Hari" },
    student: { _id: "s1", name: "Ram", grade: "Grade 8", phone: "9800", parentContactNumber: "9811", publicProfile: { visibility: "PRIVATE" } },
  };
  it("shows the name and the school to call, never the family's phone", async () => {
    finds([row]);
    const body = await (await listRequests(send({}))).json();
    expect(body.data.requests[0]).toMatchObject({ student: { name: "Ram", grade: "Grade 8", portfolioUrl: "" }, school: { phone: "01-555", contactName: "Hari" } });
    expect(JSON.stringify(body)).not.toMatch(/9800|9811/);
  });
  it("shows neither before that", async () => {
    finds([{ ...row, status: "PENDING_STUDENT" }]);
    const [request] = (await (await listRequests(send({}))).json()).data.requests;
    expect(request.student).toBeNull();
    expect(request.school.phone).toBeUndefined();
  });
});

describe("students joining an organisation's event", () => {
  const event = { _id: "e1", title: "Quiz", ownerType: "ORGANIZER", ownerId: "org" };
  it("is one alert that grows while unread", async () => {
    UserNotification.findOneAndUpdate.mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: "n1", metadata: { count: 5 } });
    await notifyOrganizerOfEntries({ event, count: 1 });
    expect(UserNotification.create.mock.calls[0][0][0]).toMatchObject({ recipientUser: "org", title: "1 student joined Quiz" });
    await notifyOrganizerOfEntries({ event, count: 4 });
    expect(UserNotification.updateOne).toHaveBeenCalledWith({ _id: "n1" }, { $set: { title: "5 students joined Quiz" } });
    expect(pushUserNotifications).toHaveBeenCalledTimes(1);
  });
  it("says nothing for a school's or Praavyo's own event", async () => {
    await notifyOrganizerOfEntries({ event: { ...event, ownerType: "SCHOOL" } });
    expect(UserNotification.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it("marks only its own alerts", async () => {
    await markOrganizerNotifications("org", { ids: [ID, "bad"] });
    expect(UserNotification.updateMany.mock.calls[0][0]).toMatchObject({ recipientUser: "org", targetRole: "ORGANIZER", _id: { $in: [ID] } });
  });
});

describe("what schools read", () => {
  const details = { about: "We teach music", name: "Hari", phone: "9812345678", district: "Kathmandu", website: "" };
  it("saves the details, never the checked name", async () => {
    User.findOneAndUpdate.mockReturnValue({ lean: async () => ({}) });
    expect((await saveProfile(send({ details: { ...details, organizationName: "Other", role: "SUPER_ADMIN" } }))).status).toBe(200);
    const { $set } = User.findOneAndUpdate.mock.calls[0][1];
    expect($set).toMatchObject({ organizationAbout: "We teach music", phone: "9812345678", district: "Kathmandu" });
    expect($set).not.toHaveProperty("organizationName");
    expect($set).not.toHaveProperty("role");
  });
  it("keeps a speciality and a Google map, and nothing else as a map", async () => {
    User.findOneAndUpdate.mockReturnValue({ lean: async () => ({}) });
    const map = "https://www.google.com/maps/embed?pb=!1m18!2d85.3!3d27.7";
    await saveProfile(send({ details: { ...details, specialities: "Music, Dance", mapUrl: `<iframe src="${map}"></iframe>` } }));
    expect(User.findOneAndUpdate.mock.calls[0][1].$set).toMatchObject({ organizationSpecialities: ["Music", "Dance"], organizationMapUrl: map });
    expect((await saveProfile(send({ details: { ...details, mapUrl: "https://evil.example/x" } }))).status).toBe(400);
    // An open page from before this change does not send them: nothing is wiped.
    await saveProfile(send({ details }));
    expect(User.findOneAndUpdate.mock.calls[1][1].$set).not.toHaveProperty("organizationMapUrl");
  });
  it("needs a phone and a safe website", async () => {
    expect((await saveProfile(send({ details: { ...details, phone: "" } }))).status).toBe(400);
    expect((await saveProfile(send({ details: { ...details, website: "javascript:alert(1)" } }))).status).toBe(400);
  });
});

describe("an application", () => {
  const application = () => ({ email: "a@b.org", phone: "9812345678", contactName: "Hari", organizationName: "Music Club", purpose: "Teach music", website: "https://m.org", save: jest.fn() });
  const decide = (body) => decideApplication(send(body), { params: Promise.resolve({ id: ID }) });
  beforeEach(() => signIn({ role: "SUPER_ADMIN" }));

  it("becomes an account that must choose its password, and is emailed", async () => {
    TalentOrganizerApplication.findOne.mockResolvedValue(application());
    User.create.mockResolvedValue({ _id: ID });
    sendOrganizerDecisionEmail.mockResolvedValue({ success: true });
    const body = await (await decide({ decision: "APPROVE" })).json();
    expect(User.create.mock.calls[0][0]).toMatchObject({ mustChangePassword: true, organizationAbout: "Teach music", website: "https://m.org" });
    expect(body.message).toContain("An email was sent");
  });
  it("is declined only with a reason, and says when the email failed", async () => {
    TalentOrganizerApplication.findOne.mockResolvedValue(application());
    expect((await decide({ decision: "DECLINE" })).status).toBe(400);
    sendOrganizerDecisionEmail.mockResolvedValue({ success: false });
    const body = await (await decide({ decision: "DECLINE", note: "No phone answer" })).json();
    expect(body.message).toContain("could not be sent");
  });
});
