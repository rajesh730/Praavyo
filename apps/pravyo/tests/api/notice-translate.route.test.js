jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@/lib/parents/parentAccess", () => ({ requireParentSession: jest.fn(async () => ({ parent: { _id: "p1" } })) }));
jest.mock("@/lib/notices/noticeTranslation", () => {
  const actual = jest.requireActual("@/lib/notices/noticeTranslation");
  return {
    ...actual,
    findCachedTranslation: jest.fn(async () => null),
    requestTranslation: jest.fn(async () => ({ title: "बिदा", body: "शुक्रबार बिदा।", model: "claude-opus-5-5" })),
    saveTranslation: jest.fn(async () => {}),
  };
});

import { getServerSession } from "next-auth";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import { requireParentSession } from "@/lib/parents/parentAccess";
import { errorResponse } from "@/lib/infrastructure/apiResponse";
import { findCachedTranslation, requestTranslation, saveTranslation } from "@/lib/notices/noticeTranslation";
import { POST } from "@/app/api/notices/translate/route";

const post = (body) =>
  new Request("http://localhost/api/notices/translate", { method: "POST", body: JSON.stringify(body) });
const signIn = (role) => getServerSession.mockResolvedValue({ user: { id: "u1", role } });

beforeEach(() => jest.clearAllMocks());

describe("POST /api/notices/translate", () => {
  it("needs a signed-in reader", async () => {
    getServerSession.mockResolvedValue(null);
    expect((await POST(post({ title: "Holiday" }))).status).toBe(401);
    expect(requestTranslation).not.toHaveBeenCalled();
  });

  it.each(["SCHOOL_ADMIN", "TEACHER", "STUDENT"])("translates for a %s", async (role) => {
    signIn(role);
    const res = await POST(post({ title: "Holiday", body: "Friday off." }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.translation).toEqual({
      title: "बिदा",
      body: "शुक्रबार बिदा।",
      sourceLang: "en",
      targetLang: "ne",
      cached: false,
    });
    expect(saveTranslation).toHaveBeenCalledTimes(1);
    expect(requireParentSession).not.toHaveBeenCalled();
  });

  it("checks that a parent's access is still active", async () => {
    signIn("PARENT");
    requireParentSession.mockResolvedValueOnce({ error: errorResponse(401, "Your access has been removed.", "ACCESS_REVOKED") });
    expect((await POST(post({ title: "Holiday" }))).status).toBe(401);
    expect(requestTranslation).not.toHaveBeenCalled();

    expect((await POST(post({ title: "Holiday" }))).status).toBe(200);
  });

  it("serves a cached translation without the model or the allowance", async () => {
    signIn("PARENT");
    findCachedTranslation.mockResolvedValueOnce({ title: "Holiday", body: "", sourceLang: "ne", targetLang: "en" });
    const res = await POST(post({ title: "बिदा" }));
    const { data } = await res.json();
    expect(data.translation.cached).toBe(true);
    expect(applyRateLimit).not.toHaveBeenCalled();
    expect(requestTranslation).not.toHaveBeenCalled();
  });

  it("limits fresh translations per reader", async () => {
    signIn("STUDENT");
    applyRateLimit.mockResolvedValueOnce({ ok: false, retryAfter: 60 });
    expect((await POST(post({ title: "Holiday" }))).status).toBe(429);
    expect(requestTranslation).not.toHaveBeenCalled();
  });

  it("rejects text it cannot translate", async () => {
    signIn("TEACHER");
    expect((await POST(post({ title: "", body: "" }))).status).toBe(400);
    expect((await POST(post({ title: "x", body: "a".repeat(3001) }))).status).toBe(400);
  });
});
