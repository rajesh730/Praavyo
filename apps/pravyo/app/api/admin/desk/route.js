import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { changeDesk, deskForAdmin } from "@/lib/admin/desk";
import { alertStudents } from "@/lib/desk/deskAlert";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** GET: the switch and every Praavyo Desk post. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load Praavyo Desk" }, async () =>
  successResponse(200, "Loaded", await deskForAdmin())
);

/** POST { action, … }: one change (lib/admin/desk.js). The home page follows at once. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not save the change" }, async ({ request }) => {
  const body = await request.json().catch(() => null);
  const { message, desk } = await changeDesk(body);
  revalidatePath("/");
  if (["switch", "pace", "good"].includes(body.action)) after(() => alertStudents());
  return successResponse(200, message, desk);
});
