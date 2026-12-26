import { formatDate, formatRelativeDay, formatWeekday } from "@pravyo/core/nepaliDate";
import {
  ACCOUNT_TYPE_LABELS,
  PLATFORM_ACTIVITY_ACTIONS,
  PLATFORM_ACTIVITY_GROUPS,
  accountTypeLabel,
  activityLabel,
} from "@pravyo/core/platformActivityActions";

const accountTypes = {
  key: "accountType",
  name: "All accounts",
  main: true,
  options: Object.entries(ACCOUNT_TYPE_LABELS).filter(([code]) => code !== "UNKNOWN"),
};

/** Something was taken away or refused: shown in red. */
const TAKEN_AWAY = /_(DELETED|REJECTED|CANCELLED|BLOCKED|UNPUBLISHED|DEACTIVATED)$/;

const SCHOOL_STATUS_WORDS = {
  PENDING: "Waiting for approval", APPROVED: "Active", SUBSCRIBED: "Active", UNSUBSCRIBED: "Deactivated", REJECTED: "Rejected",
};

/**
 * A sentence of the feed without the login (and old status code) in brackets at
 * its end: "Deleted Himal Academy (info@himal.example, was UNSUBSCRIBED)".
 */
function readSummary(summary) {
  const [, what, login, status] = /^(.*\S) \(([^\s(),]+@[^\s(),]+)(?:, was ([A-Z_]+))?\)$/.exec(summary) || [];
  return what ? { what, login, before: SCHOOL_STATUS_WORDS[status] || status } : { what: summary };
}

const PEOPLE = [["STUDENT", "Students"], ["TEACHER", "Teachers"], ["PARENT", "Parents"], ["SCHOOL_ADMIN", "School admins"], ["ORGANIZER", "Organisers"], ["SUPER_ADMIN", "Super Admin"]];

const times = (count) => (count > 1 ? `${count} times` : "");

/**
 * The three lists of Activity & Sign-ins, by the `tab` of the address. For
 * each: where its rows come from, its filters (after the schools; `main` ones
 * always in sight), its `chart` (one bar for each period; none: a list of no
 * period), its `totals` and `meters` of the chosen period, and how a row reads: `kind` (its picture), `what`, `about`
 * (who, where), `at`, and the `facts` and `attempts` that open under it.
 */
export const TRACKING = {
  activity: {
    label: "Activity",
    search: "Search a person, school or event",
    url: (query) => `/api/admin/activity?${query}`,
    filters: ({ group }) => [
      { key: "group", name: "All areas", main: true, options: PLATFORM_ACTIVITY_GROUPS.map((name) => [name, name]) },
      {
        key: "action",
        name: "All actions",
        options: Object.entries(PLATFORM_ACTIVITY_ACTIONS).filter(([, meta]) => !group || meta.group === group).map(([code, meta]) => [code, meta.label]),
      },
    ],
    chart: "Actions",
    // Under the day each happened on, whatever the period.
    byDay: true,
    totals: ({ numbers }) => [["Actions", Object.values(numbers.areas).reduce((total, n) => total + n, 0)]],
    meters: ({ numbers }) => PLATFORM_ACTIVITY_GROUPS.map((area) => [area, numbers.areas[area]]),
    row: ({ id, action, summary, actor, schoolName, ip, createdAt, count }) => {
      const { what, login, before } = readSummary(summary || activityLabel(action));
      const said = `${what} ${actor.name}`.includes(schoolName);
      return {
        id,
        at: createdAt,
        kind: PLATFORM_ACTIVITY_ACTIONS[action]?.group,
        bad: TAKEN_AWAY.test(action),
        what,
        count: times(count),
        // Someone who did it for themselves is already in the sentence.
        about: [!(actor.name && what.startsWith(`${actor.name} `)) && (actor.name || "Unknown"), !said && schoolName],
        facts: [["Kind", activityLabel(action)], ["Account", accountTypeLabel(actor.role)], ["School", schoolName], ["Login", login], ["Before", before], ["IP address", ip]],
      };
    },
  },
  "sign-ins": {
    label: "Sign-ins",
    search: "Search a name, login or school",
    url: (query) => `/api/admin/sign-ins?${query}`,
    filters: () => [accountTypes, { key: "result", name: "All results", main: true, options: [["success", "Signed in"], ["failed", "Failed"]] }],
    chart: "People who signed in",
    totals: ({ numbers }) => [["People", Object.values(numbers.types).reduce((total, n) => total + n, 0)], ["Sign-ins", numbers.signIns], ["Failed", numbers.failed]],
    meters: ({ numbers }) => PEOPLE.filter(([type]) => type !== "SUPER_ADMIN" || numbers.types[type]).map(([type, name]) => [name, numbers.types[type] || 0]),
    row: ({ id, success, accountType, name, identifier, schoolName, method, failureReason, createdAt, count, attempts }) => ({
      id,
      at: createdAt,
      kind: accountType,
      bad: !success,
      what: name || identifier || "Unknown account",
      count: times(count),
      about: success ? [accountTypeLabel(accountType), schoolName] : [failureReason],
      failed: !success,
      facts: [["Login", identifier], ["Method", method]],
      attempts,
      more: count - attempts.length,
    }),
  },
  "last-seen": {
    label: "Last seen",
    search: "Search a name, login or school",
    url: (query) => `/api/admin/sign-ins?view=accounts&${query}`,
    filters: () => [accountTypes, { key: "inactiveDays", name: "Seen any time", main: true, options: [["3", "Not for 3 days"], ["7", "Not for 7 days"], ["30", "Not for 30 days"]] }],
    byDay: true,
    totals: ({ numbers }) => [["Accounts", Object.values(numbers).reduce((total, n) => total + n, 0)]],
    meters: ({ numbers }) => [["Seen today", numbers.today], ["In the last 7 days", numbers.week], ["In the last 30 days", numbers.month], ["Longer ago", numbers.longer]],
    row: ({ id, accountType, name, identifier, schoolName, method, device, ip, count, firstAt, lastAt }, calendar) => ({
      id,
      at: lastAt,
      kind: accountType,
      what: name || identifier || "Unknown account",
      about: [accountTypeLabel(accountType), schoolName],
      facts: [["Signed in", count === 1 ? "Once" : `${count} times`], ["First seen", formatDate(firstAt, calendar)], ["Login", identifier], ["Method", method], ["Device", device], ["IP address", ip]],
    }),
  },
};

/**
 * Rows under the day they fell on, in the order they came:
 * [["Today", "Dec 26, 2026", rows], ["Wednesday", "Dec 23, 2026", rows], …].
 */
export function byDay(rows, calendar, now = new Date()) {
  const near = [0, 1].map((ago) => formatRelativeDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago), calendar, now));
  const days = [];
  for (const row of rows) {
    const date = formatDate(row.at, calendar);
    if (days.at(-1)?.[1] !== date) {
      const relative = formatRelativeDay(row.at, calendar, now);
      days.push([near.includes(relative) ? relative : formatWeekday(row.at, calendar), date, []]);
    }
    days.at(-1)[2].push(row);
  }
  return days;
}
