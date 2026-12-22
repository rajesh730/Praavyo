import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { loadTalentCatalog } from "@/lib/talent/talentCatalog";

export const dynamic = "force-dynamic";

// Public on purpose: the organiser application form (signed out) lists the
// same talents. Only category and talent names are returned; hidden added
// talents are left out.
export const GET = defineRoute(
  { roles: null, errorMessage: "Failed to load talent categories" },
  async () => successResponse(200, "Talent categories loaded", { categories: await loadTalentCatalog() })
);
