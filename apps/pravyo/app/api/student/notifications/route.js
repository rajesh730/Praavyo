import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import { getStudentNotificationPayload } from "@/lib/notifications/studentNotifications";

export async function GET(request) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const requestedLimit = Number.parseInt(
      searchParams.get("limit") || "20",
      10
    );
    const limit = Number.isFinite(requestedLimit)
      ? Math.max(1, Math.min(requestedLimit, 100))
      : 20;
    const payload = await getStudentNotificationPayload(session, limit);
    if (payload.error) {
      return NextResponse.json(
        { message: payload.error.message },
        { status: payload.error.status }
      );
    }

    return NextResponse.json({
      notifications: payload.notifications,
      unreadCount: payload.unreadCount,
    });
  } catch (error) {
    console.error("GET /api/student/notifications error:", error);
    return NextResponse.json(
      { message: "Failed to load student notifications" },
      { status: 500 }
    );
  }
}
