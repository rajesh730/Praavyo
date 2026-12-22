jest.mock("@pravyo/platform/webPush", () => ({ sendAccountPush: jest.fn() }));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());

import { getServerSession } from "next-auth";
import { sendAccountPush } from "@pravyo/platform/webPush";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import UserNotification from "@/models/UserNotification";
import SchoolInquiry from "@/models/SchoolInquiry";
import { markInquiryNotificationRead, notifySchoolInquiry } from "@/lib/notifications/inquiryNotifications";
import { GET } from "@/app/api/school/inquiries/latest/route";
import { PATCH } from "@/app/api/school/inquiries/[id]/route";

const SCHOOL = "65f0c0ffee0000000000abcd";
const ID = "65f0c0ffee0000000000beef";
const inquiry = { _id: ID, school: SCHOOL, type: "GENERAL", source: "PRAAVYO", name: "Sita Sharma", subject: "Fees", phone: "9841234567" };
const application = { ...inquiry, type: "ADMISSION", source: "WEBSITE", name: "Ram Thapa", admission: { studentName: "Aarav Thapa", grade: "Grade 3" } };

let saved;
beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  // The real schema still checks every row.
  saved = jest.spyOn(UserNotification, "create").mockImplementation(async (doc) => {
    await new UserNotification(doc).validate();
    return doc;
  });
  sendAccountPush.mockResolvedValue({ sent: 1 });
  getServerSession.mockResolvedValue({ user: { id: SCHOOL, role: "SCHOOL_ADMIN" } });
});

it("puts a new inquiry in the school's bell, alerts open tabs and rings its devices", async () => {
  await notifySchoolInquiry(inquiry);

  await expect(saved.mock.results[0].value).resolves.toBeTruthy();
  const [row] = saved.mock.calls[0];
  expect(row).toMatchObject({
    targetRole: "SCHOOL_ADMIN", category: "INQUIRY", title: "New inquiry (Praavyo)", message: "Sita Sharma: Fees",
    href: "/school/dashboard?tab=inquiries", dedupeKey: `inquiry-${ID}`,
  });
  expect(String(row.school)).toBe(SCHOOL);
  expect(sendAccountPush).toHaveBeenCalledWith(
    { role: "SCHOOL_ADMIN", accountIds: [SCHOOL] },
    expect.objectContaining({ title: "New inquiry (Praavyo)", body: "Sita Sharma: Fees", href: "/school/dashboard?tab=inquiries" })
  );
  // Every school hears this channel: nothing about the visitor may be in it.
  expect(publishRealtimeEvent).toHaveBeenCalledWith("school-notifications", { kind: "inquiry-received" });
});

it("does the same for an admission application from the school's own website", async () => {
  await notifySchoolInquiry(application);
  expect(saved.mock.calls[0][0]).toMatchObject({
    title: "New admission application (your website)",
    message: "Aarav Thapa · Grade 3 · Ram Thapa",
    href: "/school/dashboard?tab=inquiries&type=ADMISSION",
  });
});

it("still rings when the bell row cannot be saved", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  saved.mockRejectedValue(new Error("database down"));
  await notifySchoolInquiry(inquiry);
  expect(publishRealtimeEvent).toHaveBeenCalled();
  expect(sendAccountPush).toHaveBeenCalled();
});

it("marks the bell row read once the school opens the inquiry, and only then", async () => {
  const update = jest.spyOn(UserNotification, "updateOne").mockResolvedValue({});
  jest.spyOn(SchoolInquiry, "findOneAndUpdate").mockReturnValue({ lean: async () => ({ ...inquiry, status: "READ" }) });
  const patch = (status) => PATCH(
    new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ status }) }),
    { params: Promise.resolve({ id: ID }) }
  );
  expect((await patch("NEW")).status).toBe(200);
  expect(update).not.toHaveBeenCalled();
  expect((await patch("READ")).status).toBe(200);
  expect(update.mock.calls[0][0]).toMatchObject({ dedupeKey: `inquiry-${ID}`, school: SCHOOL });
  update.mockRejectedValue(new Error("x"));
  jest.spyOn(console, "error").mockImplementation(() => {});
  await expect(markInquiryNotificationRead(ID, SCHOOL)).resolves.toBeUndefined();
});

describe("the newest inquiry, for open tabs", () => {
  const find = (row) => jest.spyOn(SchoolInquiry, "findOne").mockReturnValue({ sort: () => ({ select: () => ({ lean: async () => row }) }) });

  it("is the school's own, without contact details", async () => {
    const query = find({ ...inquiry, createdAt: new Date("2026-12-07T10:00:00Z") });
    const { data } = await (await GET(new Request("http://localhost"))).json();
    expect(query).toHaveBeenCalledWith({ school: SCHOOL });
    expect(data.latest).toEqual({ id: ID, type: "GENERAL", name: "Sita Sharma", createdAt: "2026-12-07T10:00:00.000Z" });
  });

  it("is null when there are none, and refused to anyone but the school", async () => {
    find(null);
    expect((await (await GET(new Request("http://localhost"))).json()).data.latest).toBeNull();
    getServerSession.mockResolvedValue({ user: { id: "t", role: "TEACHER" } });
    expect((await GET(new Request("http://localhost"))).status).toBe(403);
  });
});
