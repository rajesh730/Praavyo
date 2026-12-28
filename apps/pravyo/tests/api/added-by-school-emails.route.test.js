/** Whoever gets a new account gets one welcome email of their own kind; whoever already had one gets none. */
jest.mock("next/server", () => ({ ...jest.requireActual("next/server"), after: (work) => work() }));
jest.mock("next-auth", () => ({ getServerSession: jest.fn(async () => ({ user: { id: "school-a", role: "SCHOOL_ADMIN", status: "APPROVED" } })) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/freeTraining/emailTraining", () => ({ emailTraining: jest.fn(async () => ({})) }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("bcryptjs", () => ({ __esModule: true, default: { hash: async () => "hashed" }, hash: async () => "hashed" }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: {
  findOne: jest.fn(({ email }) => ({ select: () => ({ lean: async () => (email === "old@x.com" ? { _id: "t0", name: "Old", username: "old" } : null) }) })),
  exists: jest.fn(async () => null),
  create: jest.fn(async (row) => ({ _id: "t1", ...row })),
} }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { exists: jest.fn(async () => null) } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { exists: jest.fn(async () => null) } }));
jest.mock("@pravyo/db/models/TeacherMembership", () => ({ __esModule: true, default: { findOne: () => ({ select: () => ({ lean: async () => null }) }), create: jest.fn() } }));
jest.mock("@pravyo/db/teacherMemberships", () => ({ ensureTeacherIndexes: jest.fn() }));
const mockSend = jest.fn(async () => ({ messageId: "1" }));
jest.mock("nodemailer", () => ({ __esModule: true, default: { createTransport: () => ({ sendMail: (mail) => mockSend(mail) }) } }));

process.env.SMTP_HOST = "smtp.test";
process.env.SMTP_USER = "info@test";
process.env.SMTP_PASSWORD = "x";

const { sendAddedBySchoolEmails } = require("@/lib/infrastructure/emailService");
const { emailTraining } = require("@/lib/freeTraining/emailTraining");
const { POST: addTeacher } = require("@/app/api/teachers/register/route");
const { POST: addTeachers } = require("@/app/api/teachers/bulk-register/route");

const send = (POST, body) => POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }), {});
const sent = () => mockSend.mock.calls.map(([{ to, subject }]) => `${to} | ${subject}`);
const settle = () => new Promise((done) => setTimeout(done, 20));

beforeEach(() => mockSend.mockClear());

it("welcomes a new teacher once, without the password", async () => {
  expect((await send(addTeacher, { name: "Sita Rai", email: "sita@x.com", password: "secret-password" })).status).toBe(201);
  await settle();
  expect(sent()).toEqual(["sita@x.com | Welcome to Praavyo, Sita Rai"]);
  // The free training is a second email, after the welcome.
  expect(emailTraining.mock.calls).toEqual([[[{ name: "Sita Rai", email: "sita@x.com" }]]]);
  expect(JSON.stringify(mockSend.mock.calls)).not.toContain("secret-password");
});

it("welcomes only the new teachers of a list", async () => {
  await send(addTeachers, { teachers: [{ name: "Old", email: "old@x.com" }, { name: "Hari", email: "hari@x.com" }, { name: "No email" }] });
  await settle();
  expect(sent()).toEqual(["hari@x.com | Welcome to Praavyo, Hari"]);
});

it("leaves out students without an email, and stops when the mail server refuses", async () => {
  const people = ["", undefined, "a", "b", "c", "d"].map((name) => ({ email: name && `${name}@x.com`, name }));
  await sendAddedBySchoolEmails("STUDENT", people);
  expect(sent()).toHaveLength(4);
  expect(mockSend.mock.calls[0][0].text).toContain("IEMIS number");
  mockSend.mockClear();
  mockSend.mockRejectedValue(new Error("limit"));
  jest.spyOn(console, "error").mockImplementation(() => {});
  await sendAddedBySchoolEmails("STUDENT", people);
  expect(sent()).toHaveLength(3);
});
