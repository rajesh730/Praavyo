import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { errorResponse, successResponse } from "@/lib/infrastructure/apiResponse";
import { addTalentItem } from "@/lib/talent/talentCatalog";

export const dynamic = "force-dynamic";

/**
 * POST { category, label }: add a talent to a category for everyone to use.
 * 201 with { category, item, created: true } for a new talent; 200 with
 * created: false when it already exists (the existing spelling is returned);
 * 409 with details.existing when the name lives in another category.
 */
export const POST = defineRoute(
  { roles: ["ORGANIZER", "SUPER_ADMIN"], errorMessage: "Failed to add talent" },
  async ({ request, session }) => {
    const body = await request.json().catch(() => ({}));
    const result = await addTalentItem({ category: body?.category, label: body?.label, session });
    if (result.conflict) {
      return errorResponse(409, result.conflict.message, "TALENT_IN_OTHER_CATEGORY", { existing: result.conflict.existing });
    }
    return successResponse(
      result.created ? 201 : 200,
      result.created ? `"${result.item}" added. Schools and students can now choose it too.` : `"${result.item}" is already in the list.`,
      result
    );
  }
);
