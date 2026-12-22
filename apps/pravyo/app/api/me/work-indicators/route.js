import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import { getWorkIndicatorsCached } from "@/lib/notifications/workIndicators";

export async function GET() {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const indicators = await getWorkIndicatorsCached(session);

    return NextResponse.json({
      role: session.user.role,
      indicators,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("GET /api/me/work-indicators error:", error);
    return NextResponse.json(
      { message: "Failed to load work indicators" },
      { status: 500 }
    );
  }
}
