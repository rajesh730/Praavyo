import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { getCertificate } from "@/lib/khoj/words";

export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not make the certificate." }, async ({ request, session }) =>
  successResponse(200, "Your certificate is ready", await getCertificate(session, (await request.json().catch(() => null))?.words))
);
