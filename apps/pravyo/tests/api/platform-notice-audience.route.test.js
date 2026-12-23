jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/notifications/noticeRealtime", () => ({ publishNoticeRealtimeEvent: jest.fn() }));
jest.mock("@/lib/notifications/service", () => ({ publishNoticeToParents: jest.fn() }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushNoticePublished: jest.fn() }));
jest.mock("@/models/Notice", () => {
  const Notice = jest.fn(function Notice(doc) {
    Object.assign(this, doc);
    this.save = jest.fn().mockResolvedValue(this);
    this.populate = jest.fn().mockResolvedValue(this);
  });
  Notice.findById = jest.fn();
  return { __esModule: true, default: Notice };
});

import { getServerSession } from "next-auth";
import Notice from "@/models/Notice";
import { PATCH } from "@/app/api/notices/[id]/route";
import { POST } from "@/app/api/notices/route";

const send = (method, body) => new Request("http://localhost/api/notices", { method, body: JSON.stringify(body) });
const post = (targetAudience) =>
  POST(send("POST", { title: "Hello", content: "Text", scope: "PLATFORM", status: "PUBLISHED", targetAudience }), {});

beforeEach(() => {
  jest.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: "admin", role: "SUPER_ADMIN" } });
});

it.each([
  [undefined, { schools: true, students: false }],
  [{ students: true }, { schools: true, students: true }],
  [{ schools: false, students: true, parents: true }, { schools: false, students: true, parents: false }],
])("saves who a Praavyo notice is for: %j", async (sent, saved) => {
  expect((await post(sent)).status).toBe(201);
  expect(Notice.mock.calls[0][0].targetAudience).toMatchObject(saved);
});

it("refuses a Praavyo notice for nobody", async () => {
  expect((await post({ schools: false, students: false })).status).toBe(400);
  expect(Notice).not.toHaveBeenCalled();
});

it("keeps schools from sending one", async () => {
  getServerSession.mockResolvedValue({ user: { id: "school", role: "SCHOOL_ADMIN" } });
  expect((await post({ students: true })).status).toBe(403);
});

it("changes who it is for on edit", async () => {
  const notice = { scope: "PLATFORM", status: "PUBLISHED", targetAudience: {}, save: jest.fn(), populate: jest.fn() };
  Notice.findById.mockResolvedValue(notice);
  const edit = { title: "Hello", content: "Text", status: "PUBLISHED", targetAudience: { schools: false, students: true } };
  expect((await PATCH(send("PATCH", edit), { params: Promise.resolve({ id: "n1" }) })).status).toBe(200);
  expect(notice.targetAudience).toMatchObject({ schools: false, students: true });
});
