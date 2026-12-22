import { successResponse, internalServerError } from "@/lib/infrastructure/apiResponse";
import { requireParentSession } from "@/lib/parents/parentAccess";
import { markParentNotificationsSeen } from "@/lib/notifications/parentNotifications";

export const dynamic = "force-dynamic";

export async function PATCH() {
  try {
    const { parent, error } = await requireParentSession();
    if (error) return error;

    const result = await markParentNotificationsSeen({ parentId: parent._id });
    return successResponse(200, "Notifications marked as seen", result);
  } catch (error) {
    console.error("PATCH /api/notifications/mark-seen error:", error);
    return internalServerError("Failed to mark notifications as seen");
  }
}

