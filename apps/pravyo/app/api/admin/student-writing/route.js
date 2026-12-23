import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { listIndependentWriting } from "@/lib/writing/independentWriting";

export const dynamic = "force-dynamic";

/** GET ?page&student: public writing by students without a school, or by one of them. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load the writing" }, async ({ request }) =>
  successResponse(200, "Loaded", await listIndependentWriting(new URL(request.url).searchParams))
);
