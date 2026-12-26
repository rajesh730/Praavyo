import { ACCOUNT_TYPE_LABELS } from "@pravyo/core/platformActivityActions";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import { lastSeenList, signInList } from "@/lib/admin/trackingLists";
import { chosenPeriod, objectId, pageNumber, searchRegex } from "@/lib/admin/trackingQuery";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/**
 * Super Admin sign-in tracking.
 * GET ?view=log|accounts&accountType&school&q&page, and
 *   log       &result=success|failed&period&at&calendar (see chosenPeriod): everyone
 *             who signed in within the period, once
 *   accounts  &inactiveDays: every account once, by its last sign-in
 */
export const GET = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not load sign-ins." },
  async ({ request }) => {
    const params = new URL(request.url).searchParams;
    const page = pageNumber(params);
    const filter = {};
    const accountType = params.get("accountType");
    if (Object.hasOwn(ACCOUNT_TYPE_LABELS, accountType || "")) filter.accountType = accountType;
    const school = objectId(params.get("school"));
    if (school) filter.school = school;
    const search = searchRegex(params.get("q"));
    if (search) filter.$or = [{ name: search }, { identifier: search }, { schoolName: search }, { ip: search }];
    const result = params.get("result");
    if (["success", "failed"].includes(result)) filter.success = result === "success";

    const [list, firstEntry] = await Promise.all([
      params.get("view") === "accounts"
        ? lastSeenList(filter, Number.parseInt(params.get("inactiveDays") || "", 10), page)
        : signInList(filter, chosenPeriod(params), page),
      SignInEvent.findOne({}).sort({ createdAt: 1 }).select("createdAt").lean(),
    ]);
    return Response.json({ ...list, trackingSince: firstEntry?.createdAt || null });
  }
);
