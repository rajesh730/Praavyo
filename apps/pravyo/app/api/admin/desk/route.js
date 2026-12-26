import { revalidatePath } from "next/cache";
import { changeDesk, deskForAdmin } from "@/lib/admin/desk";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** GET: the switch and every Praavyo Desk post. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load Praavyo Desk" }, async () =>
  successResponse(200, "Loaded", await deskForAdmin())
);

/** POST { action, … }: one change (lib/admin/desk.js). The home page follows at once. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not save the change" }, async ({ request }) => {
  const { message, desk } = await changeDesk(await request.json().catch(() => null));
  revalidatePath("/");
  return successResponse(200, message, desk);
});
