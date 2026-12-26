import { revalidatePath } from "next/cache";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { setHiddenFromStars, starStudentsForAdmin } from "@/lib/admin/starStudents";

export const dynamic = "force-dynamic";

/** GET: who stands in Star Students on the home page, and who is hidden. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load Star Students" }, async () =>
  successResponse(200, "Loaded", await starStudentsForAdmin())
);

/** POST { studentId, hidden }: the home page follows at once. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not save the change" }, async ({ request, session }) => {
  const message = await setHiddenFromStars({ body: await request.json().catch(() => null), session, request });
  revalidatePath("/");
  return successResponse(200, message, await starStudentsForAdmin());
});
