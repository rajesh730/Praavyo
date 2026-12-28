import { after } from "next/server";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { alertReport, reportWord } from "@/lib/khoj/words";

/** A student says something is wrong with a word. Praavyo's phone rings for the first report. */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not send the report." }, async ({ request, session }) => {
  const first = await reportWord(session, (await request.json().catch(() => null))?.id);
  if (first) after(() => alertReport(first));
  return successResponse(200, "Thank you. Praavyo will look at it.");
});
