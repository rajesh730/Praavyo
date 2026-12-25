import { formatDate, formatRelativeDay } from "@pravyo/core/nepaliDate";
import {
  ACCOUNT_TYPE_LABELS,
  PLATFORM_ACTIVITY_ACTIONS,
  PLATFORM_ACTIVITY_GROUPS,
  accountTypeLabel,
  activityLabel,
} from "@pravyo/core/platformActivityActions";
import { plural } from "@/lib/shared/plural";

const accountTypes = {
  key: "accountType",
  name: "All accounts",
  options: Object.entries(ACCOUNT_TYPE_LABELS).filter(([code]) => code !== "UNKNOWN"),
};

/**
 * The three lists of Activity & Sign-ins, by the `tab` of the address. For
 * each: where its rows come from, its filters (after the schools), its line of
 * numbers, and how a row reads: `what`, `about` (who, where), `at`, and the
 * `facts` that open under it.
 */
export const TRACKING = {
  activity: {
    label: "Activity",
    search: "Search a person, school or event",
    url: (query) => `/api/admin/activity?${query}`,
    filters: ({ group }) => [
      { key: "group", name: "All areas", options: PLATFORM_ACTIVITY_GROUPS.map((name) => [name, name]) },
      {
        key: "action",
        name: "All actions",
        options: Object.entries(PLATFORM_ACTIVITY_ACTIONS).filter(([, meta]) => !group || meta.group === group).map(([code, meta]) => [code, meta.label]),
      },
    ],
    today: ({ today }) => (today > 0 ? `${plural(today, "action")} today` : ""),
    row: ({ id, action, summary, actor, schoolName, ip, createdAt }) => {
      const what = summary || activityLabel(action);
      const said = `${what} ${actor.name}`.includes(schoolName);
      return {
        id,
        at: createdAt,
        what,
        about: [actor.name || "Unknown", !said && schoolName],
        facts: [["Kind", activityLabel(action)], ["Account", accountTypeLabel(actor.role)], ["School", schoolName], ["IP address", ip]],
      };
    },
  },
  "sign-ins": {
    label: "Sign-ins",
    search: "Search a name, login or school",
    url: (query) => `/api/admin/sign-ins?${query}`,
    filters: () => [accountTypes, { key: "result", name: "All results", options: [["success", "Signed in"], ["failed", "Failed"]] }],
    today: ({ summary }) => [
      summary.todaySuccess > 0 && `${plural(summary.todaySuccess, "sign-in")} today`,
      summary.todayFailed > 0 && `${summary.todayFailed} failed${summary.todaySuccess > 0 ? "" : " today"}`,
    ].filter(Boolean).join(", "),
    row: ({ id, success, accountType, name, identifier, schoolName, method, failureReason, device, ip, createdAt }) => ({
      id,
      at: createdAt,
      what: name || identifier || "Unknown account",
      about: success ? [accountTypeLabel(accountType), schoolName] : [failureReason],
      failed: !success,
      facts: [["Login", identifier], ["Method", method], ["Device", device], ["IP address", ip]],
    }),
  },
  "last-seen": {
    label: "Last seen",
    search: "Search a name, login or school",
    url: (query) => `/api/admin/sign-ins?view=accounts&${query}`,
    filters: () => [accountTypes, { key: "inactiveDays", name: "Seen any time", options: [["3", "Not for 3 days"], ["7", "Not for 7 days"], ["30", "Not for 30 days"]] }],
    today: ({ summary }) => (summary.activeAccountsWeek > 0 ? `${plural(summary.activeAccountsWeek, "account")} used in the last 7 days` : ""),
    row: ({ id, accountType, name, identifier, schoolName, method, device, ip, count, firstAt, lastAt }, calendar) => ({
      id,
      at: lastAt,
      what: name || identifier || "Unknown account",
      about: [accountTypeLabel(accountType), schoolName],
      facts: [["Signed in", count === 1 ? "Once" : `${count} times`], ["First seen", formatDate(firstAt, calendar)], ["Login", identifier], ["Method", method], ["Device", device], ["IP address", ip]],
    }),
  },
};

/** Rows under the day they fell on, in the order they came: [["Today", rows], …]. */
export function byDay(rows, calendar, now) {
  const days = [];
  for (const row of rows) {
    const day = formatRelativeDay(row.at, calendar, now);
    if (days.at(-1)?.[0] !== day) days.push([day, []]);
    days.at(-1)[1].push(row);
  }
  return days;
}
