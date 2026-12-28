import { after } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { congratulateWord } from "@/lib/notifications/pointNotifications";
import { addWord, alertPraavyo, deleteOwnWord, khojFeed, khojStudent } from "@/lib/khoj/words";

export const dynamic = "force-dynamic";
const body = (request) => request.json().catch(() => null);

/** The words, for anyone. A signed-in student also gets their own numbers, or with ?mine=1 only their own words. */
export const GET = defineRoute({ roles: null, errorMessage: "Could not load the words" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const { session } = await requireApiSession(["STUDENT"]);
  const studentId = session && !session.error ? (await khojStudent(session))?._id : null;
  const page = Math.min(500, Math.max(1, Number.parseInt(searchParams.get("page"), 10) || 1));
  return successResponse(200, "Loaded", await khojFeed({ page, studentId, mine: Boolean(studentId) && searchParams.get("mine") === "1" }));
});

export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not save the word. Please try again." }, async ({ request, session }) => {
  // No limit on words; this only stops a machine.
  const rate = await applyRateLimit({ key: `khoj:${session.user.id}`, windowMs: 60 * 1000, max: 10 });
  if (!rate.ok) throw new APIError("That was very fast. Please wait a minute.", 429, "RATE_LIMITED");
  const saved = await addWord(session, await body(request));
  after(() => Promise.all([alertPraavyo(saved), congratulateWord(saved.word.id)]));
  return successResponse(201, "Saved", { words: saved.words, reached: saved.reached });
});

export const DELETE = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not delete the word." }, async ({ request, session }) => {
  await deleteOwnWord(session, (await body(request))?.id);
  return successResponse(200, "Deleted");
});
