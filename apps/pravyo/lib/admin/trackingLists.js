import PlatformActivity from "@pravyo/db/models/PlatformActivity";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import { PLATFORM_ACTIVITY_ACTIONS, PLATFORM_ACTIVITY_GROUPS } from "@pravyo/core/platformActivityActions";
import { PAGE_SIZE, spanOf, startOfNepalDay } from "@/lib/admin/trackingQuery";
import { nepalDay } from "@/lib/shared/nepalTime";
import { addDays } from "@/lib/shared/periods";

/**
 * The three lists of Activity & Sign-ins with the numbers of their charts.
 * `filter`: what the reader asked for. `period`: see chosenPeriod. A list never
 * repeats a line: the same person, or the same action, is one line with a count.
 */

// As many attempts as one line opens to.
const MOST_ATTEMPTS = 20;

/** Lines of one page, latest first; `lines` are the stages that make them. */
async function pageOf(Model, page, lines, afterwards = []) {
  const [result] = await Model.aggregate([
    ...lines,
    { $facet: { items: [{ $skip: (page - 1) * PAGE_SIZE }, { $limit: PAGE_SIZE }, ...afterwards], total: [{ $count: "n" }] } },
  ]).allowDiskUse(true);
  const total = result?.total?.[0]?.n || 0;
  return { rows: result?.items || [], page: { total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) } };
}

const withValues = (spans, rows) => {
  const found = new Map(rows.map(({ _id, n }) => [_id, n]));
  return spans.map((span) => ({ ...span, value: found.get(span.start) || 0 }));
};

/** An account, or what was typed when no account matched. */
const WHO = { $ifNull: ["$accountId", { $toLower: "$identifier" }] };

/** Super Admin is not one of the people counted, unless asked for. Their line stays in the list. */
const counted = (filter) => (filter.accountType ? filter : { ...filter, accountType: { $ne: "SUPER_ADMIN" } });

/** Everyone who signed in within the period, once, with their attempts. Failed ones stand apart. */
export async function signInList(filter, { kind, spans, within, charted }, page) {
  const failedOnly = filter.success === false;
  const [{ rows, page: place }, bars, types, results] = await Promise.all([
    pageOf(SignInEvent, page, [
      { $match: { ...filter, createdAt: within } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: { who: WHO, success: "$success" },
          last: { $first: "$$ROOT" },
          count: { $sum: 1 },
          attempts: { $push: { at: "$createdAt", device: "$device", ip: "$ip" } },
        },
      },
      { $sort: { "last.createdAt": -1 } },
    ], [{ $set: { attempts: { $slice: ["$attempts", MOST_ATTEMPTS] } } }]),
    SignInEvent.aggregate([
      { $match: { ...counted(filter), success: !failedOnly, createdAt: charted } },
      { $group: { _id: { span: spanOf("createdAt", spans), who: WHO } } },
      { $group: { _id: "$_id.span", n: { $sum: 1 } } },
    ]),
    SignInEvent.aggregate([
      { $match: { ...counted(filter), success: true, createdAt: within } },
      { $group: { _id: { type: "$accountType", who: WHO } } },
      { $group: { _id: "$_id.type", n: { $sum: 1 } } },
    ]),
    SignInEvent.aggregate([{ $match: { ...counted(filter), createdAt: within } }, { $group: { _id: "$success", n: { $sum: 1 } } }]),
  ]);
  const attempts = (success) => results.find(({ _id }) => _id === success)?.n || 0;
  return {
    ...place,
    period: kind,
    spans: withValues(spans, bars),
    numbers: { signIns: attempts(true), failed: attempts(false), types: Object.fromEntries(failedOnly ? [] : types.map(({ _id, n }) => [_id, n])) },
    items: rows.map(({ last, count, attempts: tries }) => ({
      id: String(last._id),
      success: last.success,
      accountType: last.accountType,
      name: last.name || "",
      identifier: last.identifier || "",
      schoolName: last.schoolName || "",
      method: last.method || "",
      failureReason: last.failureReason || "",
      createdAt: last.createdAt,
      count,
      attempts: tries.map(({ at, device, ip }) => ({ at, device: device || "", ip: ip || "" })),
    })),
  };
}

/** What was done within the period. The same sentence by the same person is one line. */
export async function activityList(filter, { kind, spans, within, charted }, page) {
  // The areas stay in sight when one of them is chosen.
  const anyArea = { ...filter };
  delete anyArea.action;
  const [{ rows, page: place }, bars, actions] = await Promise.all([
    pageOf(PlatformActivity, page, [
      { $match: { ...filter, createdAt: within } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: { action: "$action", summary: "$summary", actor: "$actor.id" }, last: { $first: "$$ROOT" }, count: { $sum: 1 } } },
      { $sort: { "last.createdAt": -1 } },
    ]),
    PlatformActivity.aggregate([
      { $match: { ...filter, createdAt: charted } },
      { $group: { _id: spanOf("createdAt", spans), n: { $sum: 1 } } },
    ]),
    PlatformActivity.aggregate([{ $match: { ...anyArea, createdAt: within } }, { $group: { _id: "$action", n: { $sum: 1 } } }]),
  ]);
  const areas = Object.fromEntries(PLATFORM_ACTIVITY_GROUPS.map((group) => [group, 0]));
  for (const { _id, n } of actions) {
    const group = PLATFORM_ACTIVITY_ACTIONS[_id]?.group;
    if (group) areas[group] += n;
  }
  return {
    ...place,
    period: kind,
    spans: withValues(spans, bars),
    numbers: { areas },
    items: rows.map(({ last, count }) => ({
      id: String(last._id),
      action: last.action,
      summary: last.summary,
      actor: { role: last.actor?.role || "", name: last.actor?.name || "" },
      schoolName: last.schoolName || "",
      ip: last.ip || "",
      createdAt: last.createdAt,
      count,
    })),
  };
}

/** Every account once, by its last sign-in. `quietDays`: only those not seen for so long. */
export async function lastSeenList(filter, quietDays, page, now = new Date()) {
  const today = nepalDay(now);
  const accounts = (wanted) => [
    { $match: { ...wanted, success: true, accountId: { $ne: null } } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$accountId",
        last: { $first: "$$ROOT" },
        lastAt: { $first: "$createdAt" },
        firstAt: { $last: "$createdAt" },
        count: { $sum: 1 },
      },
    },
  ];
  const since = (days) => ({ $gte: ["$lastAt", startOfNepalDay(addDays(today, -days))] });
  const [{ rows, page: place }, seen] = await Promise.all([
    pageOf(SignInEvent, page, [
      ...accounts(filter),
      ...(quietDays > 0 ? [{ $match: { lastAt: { $lt: new Date(now.getTime() - quietDays * 24 * 60 * 60 * 1000) } } }] : []),
      { $sort: { lastAt: -1 } },
    ]),
    SignInEvent.aggregate([
      ...accounts(counted(filter)),
      {
        $group: {
          _id: { $switch: { branches: [{ case: since(0), then: "today" }, { case: since(6), then: "week" }, { case: since(29), then: "month" }], default: "longer" } },
          n: { $sum: 1 },
        },
      },
    ]).allowDiskUse(true),
  ]);
  return {
    ...place,
    numbers: { today: 0, week: 0, month: 0, longer: 0, ...Object.fromEntries(seen.map(({ _id, n }) => [_id, n])) },
    items: rows.map(({ _id, last, lastAt, firstAt, count }) => ({
      id: String(_id),
      accountType: last.accountType,
      name: last.name || "",
      identifier: last.identifier || "",
      schoolName: last.schoolName || "",
      device: last.device || "",
      ip: last.ip || "",
      method: last.method || "",
      count,
      firstAt,
      lastAt,
    })),
  };
}
