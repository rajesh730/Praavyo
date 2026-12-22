import { defineRoute } from "@/lib/infrastructure/routeHandler";
import SchoolInquiry from "@/models/SchoolInquiry";
import { successResponse } from "@/lib/infrastructure/apiResponse";

export const dynamic = "force-dynamic";

/**
 * GET — the school's newest inquiry, whatever its status (null when none).
 * Open dashboard tabs ask for it to notice a new one; only the school's own.
 */
export const GET = defineRoute(
  { roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to check inquiries" },
  async ({ session }) => {
    const row = await SchoolInquiry.findOne({ school: session.user.schoolId || session.user.id })
      .sort({ createdAt: -1 })
      .select("type name createdAt")
      .lean();
    return successResponse(200, "Latest inquiry", {
      latest: row ? { id: String(row._id), type: row.type || "GENERAL", name: row.name, createdAt: row.createdAt } : null,
    });
  }
);
