import { listForAdmin, saveClassLink } from "@/lib/freeTraining/seats";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** GET: everyone who registered, in order. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load the list" }, async () =>
  successResponse(200, "Loaded", await listForAdmin())
);

/** POST { classLink }: where the online class meets. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not save the link" }, async ({ request }) => {
  const { classLink } = (await request.json().catch(() => null)) || {};
  return successResponse(200, "Saved", await saveClassLink(classLink));
});
