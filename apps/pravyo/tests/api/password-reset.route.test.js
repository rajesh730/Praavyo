jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@/lib/auth/passwordRecovery", () => ({
  RESET_LINK_MINUTES: 30,
  findRecoveryAccount: jest.fn(),
  issueResetToken: jest.fn(async () => "c".repeat(64)),
}));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendPasswordResetEmail: jest.fn(async () => ({ success: true })) }));

import { applyRateLimit } from "@pravyo/auth/rateLimit";
import { findRecoveryAccount } from "@/lib/auth/passwordRecovery";
import { sendPasswordResetEmail } from "@/lib/infrastructure/emailService";
import { POST } from "@/app/api/password-reset/request/route";

const post = (body) => new Request("http://localhost/api/password-reset/request", { method: "POST", body: JSON.stringify(body) });

beforeEach(() => jest.clearAllMocks());

describe("forgot password request", () => {
  it("answers the same whether or not an account matched", async () => {
    findRecoveryAccount.mockResolvedValueOnce({ accountType: "STUDENT", id: "s1", email: "sita@x.org", name: "Sita" });
    const found = await (await POST(post({ scope: "student", identifier: "1234567890" }))).json();
    findRecoveryAccount.mockResolvedValueOnce(null);
    const missing = await (await POST(post({ scope: "student", identifier: "0000000000" }))).json();
    expect(found.message).toBe(missing.message);
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    expect(sendPasswordResetEmail.mock.calls[0][0].link).toMatch(/\/reset-password\/c{64}$/);
  });

  it("throttles repeated requests", async () => {
    applyRateLimit.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false });
    expect((await POST(post({ scope: "teacher", identifier: "gita" }))).status).toBe(429);
    expect(findRecoveryAccount).not.toHaveBeenCalled();
  });

  it("needs a scope and an identifier", async () => {
    expect((await POST(post({ scope: "parent", identifier: "x" }))).status).toBe(400);
    expect((await POST(post({ scope: "student", identifier: "" }))).status).toBe(400);
  });
});
