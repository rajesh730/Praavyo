import { PLATFORM_ACTIVITY_ACTIONS } from "@pravyo/core/platformActivityActions";
import PlatformActivity from "@pravyo/db/models/PlatformActivity";
import { activityList } from "@/lib/admin/trackingLists";
import { chosenPeriod, objectId, pageNumber, searchRegex } from "@/lib/admin/trackingQuery";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** Super Admin activity feed. GET ?action&group&school&q&page&period&at&calendar (see chosenPeriod). */
export const GET = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not load activity." },
  async ({ request }) => {
    const params = new URL(request.url).searchParams;
    const filter = {};
    const action = params.get("action");
    const group = params.get("group");
    if (Object.hasOwn(PLATFORM_ACTIVITY_ACTIONS, action || "")) {
      filter.action = action;
    } else if (group) {
      filter.action = { $in: Object.keys(PLATFORM_ACTIVITY_ACTIONS).filter((code) => PLATFORM_ACTIVITY_ACTIONS[code].group === group) };
    }
    const school = objectId(params.get("school"));
    if (school) filter.school = school;
    const search = searchRegex(params.get("q"));
    if (search) filter.$or = [{ summary: search }, { "actor.name": search }, { schoolName: search }, { "target.name": search }];

    const [list, firstEntry] = await Promise.all([
      activityList(filter, chosenPeriod(params), pageNumber(params)),
      PlatformActivity.findOne({}).sort({ createdAt: 1 }).select("createdAt").lean(),
    ]);
    return Response.json({ ...list, trackingSince: firstEntry?.createdAt || null });
  }
);
