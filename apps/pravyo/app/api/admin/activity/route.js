import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import PlatformActivity from "@pravyo/db/models/PlatformActivity";
import { PLATFORM_ACTIVITY_ACTIONS } from "@pravyo/core/platformActivityActions";
import { PAGE_SIZE, dateRange, objectId, pageNumber, searchRegex, startOfNepalToday } from "@/lib/admin/trackingQuery";

export const dynamic = "force-dynamic";

/**
 * Super Admin activity feed.
 * GET ?action&group&school&q&from&to&page
 */
export async function GET(req) {
  try {
    const { error } = await requireApiSession(["SUPER_ADMIN"]);
    if (error) return error;
    await connectDB();

    const params = new URL(req.url).searchParams;
    const filter = {};
    const action = params.get("action");
    const group = params.get("group");
    if (action && PLATFORM_ACTIVITY_ACTIONS[action]) {
      filter.action = action;
    } else if (group) {
      filter.action = {
        $in: Object.entries(PLATFORM_ACTIVITY_ACTIONS)
          .filter(([, meta]) => meta.group === group)
          .map(([code]) => code),
      };
    }
    const school = objectId(params.get("school"));
    if (school) filter.school = school;
    const range = dateRange(params);
    if (range) filter.createdAt = range;
    const search = searchRegex(params.get("q"));
    if (search) {
      filter.$or = [
        { summary: search },
        { "actor.name": search },
        { schoolName: search },
        { "target.name": search },
      ];
    }

    const page = pageNumber(params);
    const [items, total, today, firstEntry] = await Promise.all([
      PlatformActivity.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      PlatformActivity.countDocuments(filter),
      PlatformActivity.countDocuments({ createdAt: { $gte: startOfNepalToday() } }),
      PlatformActivity.findOne({}).sort({ createdAt: 1 }).select("createdAt").lean(),
    ]);

    return NextResponse.json({
      items: items.map((item) => ({
        id: String(item._id),
        action: item.action,
        summary: item.summary,
        actor: { id: item.actor?.id ? String(item.actor.id) : "", role: item.actor?.role || "", name: item.actor?.name || "" },
        school: item.school ? String(item.school) : "",
        schoolName: item.schoolName || "",
        target: { type: item.target?.type || "", name: item.target?.name || "" },
        details: item.details || null,
        ip: item.ip || "",
        createdAt: item.createdAt,
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      today,
      trackingSince: firstEntry?.createdAt || null,
    });
  } catch (error) {
    console.error("Admin activity feed error:", error);
    return NextResponse.json({ message: "Could not load activity." }, { status: 500 });
  }
}
