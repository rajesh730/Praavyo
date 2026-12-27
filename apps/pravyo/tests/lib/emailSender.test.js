// An old MAIL_FROM on the host once made Zoho refuse every email.
const mockSendMail = jest.fn(async () => ({ messageId: "m1" }));
jest.mock("nodemailer", () => ({ __esModule: true, default: { createTransport: () => ({ sendMail: mockSendMail }) } }));
jest.mock("resend", () => ({ Resend: jest.fn() }));

const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });

const senderWith = async (env) => {
  jest.resetModules();
  mockSendMail.mockClear();
  Object.assign(process.env, { SMTP_HOST: "smtp.example.com", SMTP_PASSWORD: "x", MAIL_FROM_NAME: "Praavyo", ...env });
  const { sendNewPasswordEmail } = require("@/lib/infrastructure/emailService");
  const sent = await sendNewPasswordEmail({ to: "a@x.org", name: "Sita", signInId: "STU-2026-1", password: "kite7river", signInLink: "https://x.org/in", changeLink: "https://x.org/own", hours: 24 });
  expect(sent.success).toBe(true);
  return mockSendMail.mock.calls[0][0];
};

it("sends as the mailbox it signed in to, whatever MAIL_FROM says", async () => {
  const mail = await senderWith({ SMTP_USER: "info@praavyo.com", MAIL_FROM: "old@praavyo.com" });
  expect(mail.from).toBe("Praavyo <info@praavyo.com>");
  for (const part of ["STU-2026-1", "kite7river", "https://x.org/in", "https://x.org/own"]) expect(mail.html).toContain(part);
  expect(mail.html).toContain("We suggest that you change it");
});

it("uses MAIL_FROM when the SMTP user is not an address", async () => {
  expect((await senderWith({ SMTP_USER: "emailapikey", MAIL_FROM: "info@praavyo.com" })).from).toBe("Praavyo <info@praavyo.com>");
});
