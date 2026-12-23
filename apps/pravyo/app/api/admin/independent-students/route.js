import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { independentStudentSummary, listIndependentStudents } from "@/lib/admin/independentStudents";

export const dynamic = "force-dynamic";

/** GET ?q&grade&school&status&page. `summary=1` adds the totals and school counts. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load the students" }, async ({ request }) => {
  const params = new URL(request.url).searchParams;
  const [list, summary] = await Promise.all([
    listIndependentStudents(params),
    params.get("summary") === "1" ? independentStudentSummary() : null,
  ]);
  return successResponse(200, "Loaded", { ...list, summary });
});
