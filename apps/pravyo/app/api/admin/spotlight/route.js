import { revalidatePath, revalidateTag } from "next/cache";
import { setHiddenFromHome, spotlightForAdmin } from "@/lib/admin/spotlight";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** GET: every school with its points, in the order of the home page. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load School Spotlight" }, async () =>
  successResponse(200, "Loaded", await spotlightForAdmin())
);

/** POST { schoolId, hidden }: the home page follows at once. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not save the change" }, async ({ request, session }) => {
  const message = await setHiddenFromHome({ body: await request.json().catch(() => null), session, request });
  revalidateTag("public-schools-directory", { expire: 0 });
  revalidatePath("/");
  return successResponse(200, message, await spotlightForAdmin());
});
