const mockCreate = jest.fn();
jest.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }
  class AuthenticationError extends APIError {}
  class PermissionDeniedError extends APIError {}
  class RateLimitError extends APIError {}
  function Anthropic() {
    return { beta: { messages: { create: (...args) => mockCreate(...args) } } };
  }
  Object.assign(Anthropic, { APIError, AuthenticationError, PermissionDeniedError, RateLimitError });
  return { __esModule: true, default: Anthropic };
});
jest.mock("@pravyo/db/models/NoticeTranslation", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), updateOne: jest.fn() },
}));

import Anthropic from "@anthropic-ai/sdk";
import NoticeTranslation from "@pravyo/db/models/NoticeTranslation";
import { detectNoticeLanguage, translationTargetFor } from "@/lib/notices/noticeLanguage";
import {
  TRANSLATION_MODEL,
  cleanTranslationInput,
  findCachedTranslation,
  requestTranslation,
  saveTranslation,
  translationCacheKey,
} from "@/lib/notices/noticeTranslation";

const reply = (payload, extra = {}) => ({
  stop_reason: "end_turn",
  model: TRANSLATION_MODEL,
  content: [{ type: "text", text: JSON.stringify(payload) }],
  ...extra,
});

beforeEach(() => jest.clearAllMocks());

describe("notice language", () => {
  it("reads Devanagari as Nepali and Latin letters as English", () => {
    expect(detectNoticeLanguage("भोलि विद्यालय बिदा रहनेछ।")).toBe("ne");
    expect(detectNoticeLanguage("School is closed tomorrow.")).toBe("en");
  });

  it("goes by the main script, not a borrowed word", () => {
    expect(detectNoticeLanguage("Holiday for सरस्वती पूजा on Friday, all classes closed")).toBe("en");
    expect(detectNoticeLanguage("PTM", "आइतबार अभिभावक भेला हुनेछ, सबै अभिभावकलाई अनुरोध छ")).toBe("ne");
  });

  it("has nothing to translate without letters", () => {
    expect(detectNoticeLanguage("2082-05-10", "")).toBeNull();
  });

  it("translates each language into the other", () => {
    expect(translationTargetFor("en")).toBe("ne");
    expect(translationTargetFor("ne")).toBe("en");
  });
});

describe("cleanTranslationInput", () => {
  it("trims and picks the direction", () => {
    expect(cleanTranslationInput({ title: "  Exam  ", body: " Starts Sunday " })).toEqual({
      title: "Exam",
      body: "Starts Sunday",
      sourceLang: "en",
      targetLang: "ne",
    });
  });

  it("refuses empty, wordless or oversized text", () => {
    expect(() => cleanTranslationInput({ title: " ", body: "" })).toThrow(/no notice text/);
    expect(() => cleanTranslationInput({ title: "10:00", body: "" })).toThrow(/no words/);
    expect(() => cleanTranslationInput({ title: "x", body: "a".repeat(3001) })).toThrow(/too long/);
  });
});

describe("translation cache", () => {
  it("keys by target language and exact text", () => {
    const a = translationCacheKey({ targetLang: "ne", title: "Exam", body: "" });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(translationCacheKey({ targetLang: "en", title: "Exam", body: "" })).not.toBe(a);
    expect(translationCacheKey({ targetLang: "ne", title: "Exam.", body: "" })).not.toBe(a);
  });

  it("returns a stored translation", async () => {
    NoticeTranslation.findOne.mockReturnValue({
      select: () => ({ lean: async () => ({ title: "परीक्षा", body: "", sourceLang: "en", targetLang: "ne" }) }),
    });
    const found = await findCachedTranslation(cleanTranslationInput({ title: "Exam" }));
    expect(found).toEqual({ title: "परीक्षा", body: "", sourceLang: "en", targetLang: "ne" });
  });

  it("ignores the duplicate-key race when two readers save at once", async () => {
    NoticeTranslation.updateOne.mockRejectedValueOnce(Object.assign(new Error("dup"), { code: 11000 }));
    await expect(
      saveTranslation(cleanTranslationInput({ title: "Exam" }), { title: "परीक्षा", body: "", model: "m" })
    ).resolves.toBeUndefined();
  });
});

describe("requestTranslation", () => {
  const cleaned = () => cleanTranslationInput({ title: "Holiday", body: "School is closed on Friday." });

  it("sends only the notice text, with fallbacks and a JSON schema", async () => {
    mockCreate.mockResolvedValueOnce(reply({ title: "बिदा", body: "शुक्रबार विद्यालय बन्द रहनेछ।" }));
    const result = await requestTranslation(cleaned());

    expect(result).toEqual({ title: "बिदा", body: "शुक्रबार विद्यालय बन्द रहनेछ।", model: TRANSLATION_MODEL });
    const params = mockCreate.mock.calls[0][0];
    expect(params.model).toBe("claude-opus-5-5");
    expect(params.fallbacks).toBe("default");
    expect(params.betas).toEqual(["server-side-fallback-2026-07-01"]);
    expect(params.output_config.format.type).toBe("json_schema");
    expect(params.messages).toHaveLength(1);
    expect(params.messages[0].content).toContain("from English into Nepali");
    expect(params.messages[0].content).toContain("School is closed on Friday.");
  });

  it("says translation is not set up when the key is missing or wrong", async () => {
    mockCreate.mockRejectedValueOnce(new Anthropic.AuthenticationError(401, "invalid x-api-key"));
    await expect(requestTranslation(cleaned())).rejects.toMatchObject({ status: 503, code: "TRANSLATION_UNAVAILABLE" });
  });

  it("asks to retry when the API is busy", async () => {
    mockCreate.mockRejectedValueOnce(new Anthropic.RateLimitError(429, "slow down"));
    await expect(requestTranslation(cleaned())).rejects.toMatchObject({ status: 503, code: "TRANSLATION_BUSY" });
  });

  it("fails cleanly on a refusal, a cut-off or unreadable output", async () => {
    mockCreate.mockResolvedValueOnce(reply({ title: "x", body: "" }, { stop_reason: "refusal" }));
    await expect(requestTranslation(cleaned())).rejects.toMatchObject({ status: 502 });
    mockCreate.mockResolvedValueOnce(reply({ title: "x", body: "" }, { stop_reason: "max_tokens" }));
    await expect(requestTranslation(cleaned())).rejects.toMatchObject({ status: 502 });
    mockCreate.mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: "not json" }] });
    await expect(requestTranslation(cleaned())).rejects.toMatchObject({ status: 502 });
  });
});
