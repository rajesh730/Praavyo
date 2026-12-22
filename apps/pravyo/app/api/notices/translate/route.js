import { applyRateLimit } from "@pravyo/auth/rateLimit";
import { errorResponse, successResponse } from "@/lib/infrastructure/apiResponse";
import { requireParentSession } from "@/lib/parents/parentAccess";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import {
  cleanTranslationInput,
  findCachedTranslation,
  requestTranslation,
  saveTranslation,
} from "@/lib/notices/noticeTranslation";

export const dynamic = "force-dynamic";
// A fresh translation takes a few seconds; leave room above the SDK timeout.
export const maxDuration = 60;

const FRESH_TRANSLATIONS_PER_HOUR = 60;

/**
 * POST /api/notices/translate  { title, body }
 *
 * The "Translate" button on every notice: English notices come back in
 * Nepali, Nepali notices in English. Any signed-in reader can use it (school,
 * teacher, student, parent, Praavyo admin). It translates the text the reader
 * is already looking at, so it reveals nothing new, and a cached translation
 * is returned without calling the model. Only fresh translations count
 * against the reader's hourly allowance.
 */
export const POST = defineRoute(
  { roles: [], errorMessage: "Failed to translate notice" },
  async ({ request, session }) => {
    if (session.user.role === "PARENT") {
      // A guardian whose access the school removed keeps a token for a while.
      const { error } = await requireParentSession();
      if (error) return error;
    }

    const payload = await request.json().catch(() => ({}));
    const cleaned = cleanTranslationInput(payload);

    const cached = await findCachedTranslation(cleaned);
    if (cached) {
      return successResponse(200, "Notice translated", { translation: { ...cached, cached: true } });
    }

    const limit = await applyRateLimit({
      key: `notice-translate:${session.user.id}`,
      windowMs: 60 * 60 * 1000,
      max: FRESH_TRANSLATIONS_PER_HOUR,
    });
    if (!limit.ok) {
      return errorResponse(429, "You have translated many notices. Please try again a little later.", "RATE_LIMITED");
    }

    const translated = await requestTranslation(cleaned);
    await saveTranslation(cleaned, translated);

    return successResponse(200, "Notice translated", {
      translation: {
        title: translated.title,
        body: translated.body,
        sourceLang: cleaned.sourceLang,
        targetLang: cleaned.targetLang,
        cached: false,
      },
    });
  }
);
