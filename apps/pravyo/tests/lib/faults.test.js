/** Fault Report: what goes wrong is noticed by itself, without anyone's private data. */
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn(async () => ({ session: { user: { role: "SUPER_ADMIN" } } })) }));
jest.mock("@/lib/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("next/server", () => ({ ...jest.requireActual("next/server"), after: (task) => { global.lastTask = task(); } }));
jest.mock("@pravyo/db/platformTracking", () => ({ requestIp: () => "1.1.1.1", describeDevice: () => "Chrome on Android" }));
jest.mock("@pravyo/db/models/Fault", () => ({ __esModule: true, default: { updateOne: jest.fn(async () => ({ matchedCount: 1 })) } }));
const mockSend = jest.fn();
jest.mock("nodemailer", () => ({ __esModule: true, default: { createTransport: () => ({ sendMail: mockSend }) } }));

import connectDB from "@/lib/infrastructure/db";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import { requireApiSession } from "@/lib/auth/authz";
import { POST as crashed } from "@/app/api/faults/route";
import { GET, POST as change } from "@/app/api/admin/faults/route";
import { FaultDetails, FaultRow } from "@/components/admin/FaultReport";
import { recordFault, recordRequestError, watchServerErrors } from "@/lib/faults/faultLog";
import { cleanFault, cleanPath, faultMeaning, faultReport } from "@/lib/faults/faultText";
import { sendStudentWelcomeEmail } from "@/lib/infrastructure/emailService";
import Fault from "@pravyo/db/models/Fault";
import { draw, words } from "../helpers/drawnScreen";

const env = { ...process.env };
const quiet = console.error;
const saved = () => Fault.updateOne.mock.calls.map(([, update]) => update.$set);
const tell = (body) => crashed(new Request("http://x/api/faults", { method: "POST", body: JSON.stringify(body) }));
beforeEach(() => {
  jest.clearAllMocks();
  process.env.NODE_ENV = "production";
  console.error = jest.fn();
});
afterEach(() => { delete globalThis.praavyoEmailFailed; process.env = { ...env }; console.error = quiet; });

it("keeps no person's data", () => {
  const text = cleanFault('E11000 dup key: { email: "sita@x.com" }');
  expect(text).toBe("E11000 dup key");
  expect(cleanFault("no sita@x.com, 984-1234567 or 6a8e95eb0ededff148af938e at mongodb+srv://me:secret@host/db")).toBe("no [email], [number] or [id] at [address]");
  expect(cleanPath("https://www.praavyo.com/schools/6a8e95eb0ededff148af938e?token=abc")).toBe("/schools/[id]");
});

it("counts the same fault once, opens a fixed one again, and writes nothing outside the live site", async () => {
  await recordFault({ kind: "SERVER", where: "GET /a", message: "bad 6a8e95eb0ededff148af938e" });
  await recordFault({ kind: "SERVER", where: "GET /a", message: "bad 6a8e95eb0ededff148af938f" });
  const [[first, update], [second]] = Fault.updateOne.mock.calls;
  expect(first).toEqual(second);
  expect(update.$inc).toEqual({ count: 1 });
  expect(update.$set.fixedAt).toBeNull();
  process.env.NODE_ENV = "development";
  await recordFault({ kind: "SERVER", message: "bad" });
  expect(Fault.updateOne).toHaveBeenCalledTimes(2);
});

it("never breaks the work it happened in, nor lists its own trouble", async () => {
  watchServerErrors();
  connectDB.mockImplementationOnce(async () => { console.error("MongoDB error:", new Error("down")); throw new Error("down"); });
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  await expect(recordFault({ kind: "SERVER", message: "x" })).resolves.toBeUndefined();
  expect(Fault.updateOne).not.toHaveBeenCalled();
  warn.mockRestore();
});

it("hears the errors that routes catch themselves, and those they do not", async () => {
  const log = console.error;
  watchServerErrors();
  console.error("GET http://x/api/notices?id=1 failed:", new TypeError("x is not a function"));
  await global.lastTask;
  console.error("only words");
  console.error(" ⨯ next", new Error("logged by Next.js"));
  expect(log).toHaveBeenCalledTimes(3);
  await recordRequestError(new Error("boom"), { method: "GET", path: "/a?b=1" }, { routePath: "/schools/[id]" });
  expect(saved().map(({ where, message }) => [where, message])).toEqual([["GET /api/notices", "TypeError: x is not a function"], ["GET /schools/[id]", "Error: boom"]]);
});

it("lists an email that did not leave, with its address, and not one that did", async () => {
  Object.assign(process.env, { SMTP_HOST: "h", SMTP_USER: "u", SMTP_PASSWORD: "p" });
  watchServerErrors();
  mockSend.mockResolvedValueOnce({ messageId: "1" });
  await sendStudentWelcomeEmail("good@x.com", { name: "Sita" });
  expect(Fault.updateOne).not.toHaveBeenCalled();
  mockSend.mockRejectedValueOnce(new Error("550 no mailbox for bad@x.com"));
  expect((await sendStudentWelcomeEmail("bad@x.com", { name: "Sita" })).success).toBe(false);
  expect(saved()[0]).toMatchObject({ kind: "EMAIL", about: "bad@x.com", message: "550 no mailbox for [email]" });
  expect(faultMeaning(saved()[0])).toContain("refused this email address");
});

it("takes a crashed screen from anyone, but not endlessly", async () => {
  expect((await tell({ path: "/student/school-wall?x=1", message: "TypeError: a", detail: "TypeError: a\n at b (https://www.praavyo.com/c.js:1:2)", digest: "123" })).status).toBe(200);
  expect(saved()[0]).toMatchObject({ kind: "SCREEN", where: "/student/school-wall", detail: "Chrome on Android\nServer number 123\nat b (/c.js:1:2)" });
  applyRateLimit.mockResolvedValueOnce({ ok: false });
  await tell({ message: "again" });
  await tell(null);
  expect(Fault.updateOne).toHaveBeenCalledTimes(1);
});

it("is for Super Admin only, who marks a fault as fixed", async () => {
  const chain = { sort: () => chain, limit: () => chain, lean: async () => [] };
  Fault.find = jest.fn(() => chain);
  const send = (body) => change(new Request("http://x", { method: "POST", body: JSON.stringify(body) }));
  expect((await GET(new Request("http://x"))).status).toBe(200);
  expect(requireApiSession).toHaveBeenCalledWith(["SUPER_ADMIN"]);
  expect((await send({ id: "a".repeat(40), fixed: true })).status).toBe(200);
  expect(Fault.updateOne.mock.calls[0][1].$set.fixedAt).toBeInstanceOf(Date);
  expect((await send({ id: { $ne: null }, fixed: true })).status).toBe(400);
});

it("shows and copies what is known", () => {
  const fault = { id: "1", kind: "SERVER", where: "GET /a", message: "TypeError: x", detail: "at b", about: "", count: 2, firstAt: "2026-12-26T06:00:00Z", lastAt: "2026-12-27T06:00:00Z", fixedAt: null };
  expect(words(draw(<FaultRow fault={fault} />))).toContain("Something failed");
  expect(words(draw(<FaultDetails fault={fault} />))).toContain("A mistake in Praavyo's code");
  const report = faultReport([fault, { ...fault, kind: "EMAIL", about: "bad@x.com" }], new Date("2026-12-27T08:00:00Z"));
  expect(report).toContain("2 open");
  expect(report).toContain("Times: 2, first 2026-12-26 06:00, last 2026-12-27 06:00");
  expect(report).not.toContain("bad@x.com");
});
