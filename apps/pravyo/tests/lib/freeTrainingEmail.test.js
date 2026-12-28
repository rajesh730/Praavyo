/** The email and the bell message about the free training: each person once, and nobody at a dead address. */
jest.mock("@/models/FreeTrainingList", () => ({ __esModule: true, default: { updateOne: jest.fn() } }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendFreeTrainingEmail: jest.fn(async () => ({ success: true })) }));
jest.mock("node:dns/promises", () => ({ resolveMx: jest.fn(async () => [{ exchange: "mx.mail.example" }]) }));

import { resolveMx } from "node:dns/promises";
import { GET } from "@/app/welcome/route";
import { canReceiveMail, emailTraining } from "@/lib/freeTraining/emailTraining";
import { freeTrainingEmail } from "@/lib/freeTraining/trainingEmail";
import { sendFreeTrainingEmail } from "@/lib/infrastructure/emailService";
import FreeTrainingList from "@/models/FreeTrainingList";

const NOW = new Date("2026-12-29T10:00:00+05:45").getTime();
const siteUrl = "https://www.praavyo.com";
let marks;
beforeEach(() => {
  jest.clearAllMocks();
  marks = new Set();
  // As MongoDB does it: a mark that is already there changes nothing.
  FreeTrainingList.updateOne.mockImplementation(async (filter, { $push, $pull }) => {
    if ($pull) { marks.delete($pull.emailed); return { modifiedCount: 1 }; }
    if (marks.has($push.emailed)) throw Object.assign(new Error("dup"), { code: 11000, once: true });
    marks.add($push.emailed);
    return { modifiedCount: 1 };
  });
});
const receivers = () => sendFreeTrainingEmail.mock.calls.map(([email]) => email);

it("writes to each address once, however often it is asked", async () => {
  expect(await emailTraining([{ email: "A@x.com" }, { email: "a@x.com " }, { email: "" }, {}, { email: "b@x.com", language: "ne" }], NOW)).toMatchObject({ sent: 2 });
  FreeTrainingList.updateOne.mockImplementation(async (filter, change, options) => {
    if (options?.upsert) throw Object.assign(new Error("dup"), { code: 11000 });
    return { modifiedCount: 0 };
  });
  expect(await emailTraining([{ email: "a@x.com" }], NOW)).toMatchObject({ sent: 0, already: 1 });
  expect(receivers()).toEqual(["a@x.com", "b@x.com"]);
  expect(sendFreeTrainingEmail.mock.calls[1][1]).toEqual({ language: "ne", phase: "SOON" });
  expect([...marks].join()).not.toContain("@");
});

it("skips addresses that cannot receive mail", async () => {
  const says = (answer) => async () => { if (answer.code) throw answer; return answer; };
  expect(await canReceiveMail("a@example.com", says([{ exchange: "" }]))).toBe(false);
  expect(await canReceiveMail("a@none.praavyo.com", says({ code: "ENOTFOUND" }))).toBe(false);
  expect(await canReceiveMail("not an address")).toBe(false);
  // Our own network trouble is no reason to leave a person out.
  expect(await canReceiveMail("a@x.com", says({ code: "ETIMEOUT" }))).toBe(true);
  resolveMx.mockResolvedValueOnce([{ exchange: "" }]);
  expect(await emailTraining([{ email: "p@example.com" }], NOW)).toMatchObject({ sent: 0, cannotReceive: 1 });
  expect(receivers()).toEqual([]);
});

it("tries again later after a failure, and stops when the mail server refuses", async () => {
  sendFreeTrainingEmail.mockResolvedValue({ success: false });
  expect(await emailTraining(["1", "2", "3", "4", "5"].map((n) => ({ email: `${n}@x.com` })), NOW)).toMatchObject({ sent: 0, failed: 3 });
  expect(marks.size).toBe(0);
  sendFreeTrainingEmail.mockResolvedValue({ success: true });
});

it("stops by itself when registration closes", async () => {
  expect(await emailTraining([{ email: "a@x.com" }], new Date("2027-01-04T00:00:00+05:45").getTime())).toMatchObject({ sent: 0 });
  expect(sendFreeTrainingEmail).not.toHaveBeenCalled();
});

it("never makes joining fail", async () => {
  const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
  FreeTrainingList.updateOne.mockRejectedValue(new Error("down"));
  await expect(emailTraining([{ email: "a@x.com" }], NOW)).resolves.toMatchObject({ sent: 0 });
  quiet.mockRestore();
});

it("says when, for whom and where, in both languages", async () => {
  const soon = freeTrainingEmail({ siteUrl });
  expect(soon.subject).toBe("Free UI/UX training for Praavyo students");
  expect(soon.text).toContain("Registration opens on Friday, 1 January at 10:00.");
  expect(soon.html).toContain(`${siteUrl}/free-training`);
  expect(freeTrainingEmail({ siteUrl, phase: "OPEN" }).text).toContain("Registration is open now.");
  const ne = freeTrainingEmail({ siteUrl, language: "ne" });
  expect(ne.html).toContain(`${siteUrl}/free-training?lang=ne`);
  for (const mail of [soon, ne]) expect(mail.subject + mail.html + mail.text).not.toMatch(/undefined|null|\[object/);
  expect(await GET(new Request("http://x/welcome?mail=training&lang=ne")).text()).toContain("निःशुल्क UI/UX");
});
