import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { platformUpdate } from "@/lib/admin/platformUpdate";
import { periodKind } from "@/lib/shared/periods";

export const dynamic = "force-dynamic";

/** Super Admin. GET ?period=day|week|month|year&calendar=BS|AD: numbers only (lib/admin/platformUpdate.js). */
export const GET = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not load the updates." },
  async ({ request }) => {
    const params = new URL(request.url).searchParams;
    return Response.json(await platformUpdate(periodKind(params.get("period")), params.get("calendar")));
  }
);
