import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { decidePhotos, listWaitingPhotos } from "@/lib/students/studentPhotos";

export const dynamic = "force-dynamic";
const roles = ["SCHOOL_ADMIN", "SUPER_ADMIN"];

/** Photos waiting for this school, or for Praavyo (students with no school). */
export const GET = defineRoute({ roles, errorMessage: "Could not load the photos" }, async ({ session }) =>
  successResponse(200, "Loaded", await listWaitingPhotos(session)));

/** POST { action: APPROVE | RETURN, reason, items: [{ studentId, assetId }] } */
export const POST = defineRoute({ roles, errorMessage: "Could not save the decision" }, async ({ request, session }) =>
  successResponse(200, await decidePhotos({ session, body: await request.json().catch(() => null), request })));
