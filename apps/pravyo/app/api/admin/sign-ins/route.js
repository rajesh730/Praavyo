import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import { ACCOUNT_TYPE_LABELS } from "@pravyo/core/platformActivityActions";
import { PAGE_SIZE, dateRange, objectId, pageNumber, searchRegex, startOfNepalToday } from "@/lib/admin/trackingQuery";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Super Admin sign-in tracking.
 * GET ?view=log|accounts&accountType&school&result=all|success|failed&q&from&to&inactiveDays&page
 *
 *   log       every attempt, newest first
 *   accounts  one row per account: last successful sign-in, how many, device
 */
export async function GET(req) {
  try {
    const { error } = await requireApiSession(["SUPER_ADMIN"]);
    if (error) return error;
    await connectDB();

    const params = new URL(req.url).searchParams;
    const view = params.get("view") === "accounts" ? "accounts" : "log";
    const page = pageNumber(params);

    const filter = {};
    const accountType = params.get("accountType");
    if (accountType && ACCOUNT_TYPE_LABELS[accountType]) filter.accountType = accountType;
    const school = objectId(params.get("school"));
    if (school) filter.school = school;
    const range = dateRange(params);
    if (range) filter.createdAt = range;
    const search = searchRegex(params.get("q"));
    if (search) {
      filter.$or = [{ name: search }, { identifier: search }, { schoolName: search }, { ip: search }];
    }

    const todayStart = startOfNepalToday();
    const [todaySuccess, todayFailed, activeWeek, firstEntry] = await Promise.all([
      SignInEvent.countDocuments({ success: true, createdAt: { $gte: todayStart } }),
      SignInEvent.countDocuments({ success: false, createdAt: { $gte: todayStart } }),
      SignInEvent.distinct("accountId", { success: true, createdAt: { $gte: new Date(Date.now() - 7 * DAY_MS) } }),
      SignInEvent.findOne({}).sort({ createdAt: 1 }).select("createdAt").lean(),
    ]);
    const summary = {
      todaySuccess,
      todayFailed,
      activeAccountsWeek: activeWeek.filter(Boolean).length,
      trackingSince: firstEntry?.createdAt || null,
    };

    if (view === "log") {
      const result = params.get("result");
      if (result === "success") filter.success = true;
      if (result === "failed") filter.success = false;
      const [items, total] = await Promise.all([
        SignInEvent.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
        SignInEvent.countDocuments(filter),
      ]);
      return NextResponse.json({
        view,
        summary,
        items: items.map((item) => ({
          id: String(item._id),
          success: item.success,
          accountType: item.accountType,
          accountId: item.accountId ? String(item.accountId) : "",
          name: item.name || "",
          identifier: item.identifier || "",
          school: item.school ? String(item.school) : "",
          schoolName: item.schoolName || "",
          method: item.method || "",
          failureReason: item.failureReason || "",
          ip: item.ip || "",
          device: item.device || "",
          createdAt: item.createdAt,
        })),
        total,
        page,
        pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      });
    }

    // One row per account, from its successful sign-ins in the chosen range.
    filter.success = true;
    filter.accountId = { $ne: null };
    const inactiveDays = Number.parseInt(params.get("inactiveDays") || "", 10);
    const after = [];
    if (Number.isFinite(inactiveDays) && inactiveDays > 0) {
      after.push({ $match: { lastAt: { $lt: new Date(Date.now() - inactiveDays * DAY_MS) } } });
    }
    const [result] = await SignInEvent.aggregate([
      { $match: filter },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$accountId",
          lastAt: { $first: "$createdAt" },
          firstAt: { $last: "$createdAt" },
          count: { $sum: 1 },
          accountType: { $first: "$accountType" },
          name: { $first: "$name" },
          identifier: { $first: "$identifier" },
          schoolName: { $first: "$schoolName" },
          school: { $first: "$school" },
          device: { $first: "$device" },
          ip: { $first: "$ip" },
          method: { $first: "$method" },
        },
      },
      ...after,
      { $sort: { lastAt: -1 } },
      {
        $facet: {
          items: [{ $skip: (page - 1) * PAGE_SIZE }, { $limit: PAGE_SIZE }],
          total: [{ $count: "n" }],
        },
      },
    ]).allowDiskUse(true);
    const total = result?.total?.[0]?.n || 0;
    return NextResponse.json({
      view,
      summary,
      items: (result?.items || []).map((item) => ({
        id: String(item._id),
        accountId: String(item._id),
        accountType: item.accountType,
        name: item.name || "",
        identifier: item.identifier || "",
        school: item.school ? String(item.school) : "",
        schoolName: item.schoolName || "",
        device: item.device || "",
        ip: item.ip || "",
        method: item.method || "",
        count: item.count,
        firstAt: item.firstAt,
        lastAt: item.lastAt,
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    });
  } catch (error) {
    console.error("Admin sign-in tracking error:", error);
    return NextResponse.json({ message: "Could not load sign-ins." }, { status: 500 });
  }
}
