import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { invalidateWorkIndicatorsCache } from "@/lib/notifications/workIndicators";
import { markOrganizerNotifications } from "@/lib/notifications/organizerInbox";

export const dynamic = "force-dynamic";

/** Mark the organisation's own alerts read or unread. */
export const POST = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to update notifications" }, async ({ request, session }) => {
  const body = await request.json().catch(() => ({}));
  const items = Array.isArray(body?.notifications) ? body.notifications.slice(0, 100) : [];
  const result = await markOrganizerNotifications(session.user.id, {
    action: body?.action === "unread" ? "unread" : "read",
    ids: items.map((item) => String(item?.id || "")),
    all: Boolean(body?.allVisible),
    about: (Array.isArray(body?.about) ? body.about : []).map(String).slice(0, 10),
    entityId: String(body?.entityId || ""),
  });
  invalidateWorkIndicatorsCache(session.user.id);
  return NextResponse.json(result);
});
