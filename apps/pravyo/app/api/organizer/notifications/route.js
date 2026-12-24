import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { listOrganizerNotifications } from "@/lib/notifications/organizerInbox";

export const dynamic = "force-dynamic";

/** The organisation's notification bell. */
export const GET = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to load notifications" }, async ({ request, session }) => {
  const requested = Number.parseInt(new URL(request.url).searchParams.get("limit") || "20", 10);
  const limit = Number.isFinite(requested) ? Math.max(1, Math.min(requested, 100)) : 20;
  return NextResponse.json(await listOrganizerNotifications(session.user.id, limit));
});
