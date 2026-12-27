import { faultsForAdmin, setFaultFixed } from "@/lib/admin/faults";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** GET: every fault, open and fixed. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load the faults" }, async () =>
  successResponse(200, "Loaded", await faultsForAdmin())
);

/** POST { id, fixed }: mark one as fixed, or open it again. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not save the change" }, async ({ request }) => {
  const change = (await request.json().catch(() => null)) || {};
  await setFaultFixed(change);
  return successResponse(200, change.fixed ? "Marked as fixed" : "Open again", await faultsForAdmin());
});
