import SiteVisit, { KEEP_VISIT_DAYS } from "@pravyo/db/models/SiteVisit";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import PlatformActivity from "@pravyo/db/models/PlatformActivity";
import StudentConnection from "@pravyo/db/models/StudentConnection";
import { NO_SCHOOL_STATUSES } from "@pravyo/db/studentStatus";
import Achievement from "@/models/Achievement";
import EventNotice from "@/models/EventNotice";
import Notice from "@/models/Notice";
import Parent from "@/models/Parent";
import ParticipationRequest from "@/models/ParticipationRequest";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import { spanOf, spanOfDay, startOfNepalDay } from "@/lib/admin/trackingQuery";
import { nepalDay } from "@/lib/shared/nepalTime";
import { PERIODS, lastSpans } from "@/lib/shared/periods";

const DAY_MS = 24 * 60 * 60 * 1000;
const ONLINE_MS = 5 * 60 * 1000;
const QUIET_DAYS = 7;
/** Before this day nobody noted who opened Praavyo from the installed app. */
const APP_SINCE = "2026-12-28";
const PEOPLE = ["STUDENT", "TEACHER", "PARENT", "SCHOOL_ADMIN", "ORGANIZER"];
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

/**
 * Who has Praavyo open, from the rows seen in the last minutes. A device counts
 * once, as it was last seen; an account on two devices is one person.
 */
export function onlineFrom(rows) {
  const devices = new Map();
  for (const row of [...rows].sort((a, b) => new Date(b.lastSeenAt) - new Date(a.lastSeenAt))) {
    if (!devices.has(row.visitor)) devices.set(row.visitor, row);
  }
  const seen = [...devices.values()];
  const accounts = new Map(seen.filter((row) => row.account).map((row) => [String(row.account), row.role]));
  const signedOut = seen.filter((row) => !row.account).length;
  return {
    total: accounts.size + signedOut,
    signedIn: accounts.size,
    signedOut,
    ...Object.fromEntries(PEOPLE.map((role) => [role, [...accounts.values()].filter((one) => one === role).length])),
    schools: new Set(seen.filter((row) => row.school).map((row) => String(row.school))).size,
  };
}

/** Today's failed sign-ins when they are far above what is usual, else null. */
export function unusualFailures(days) {
  const today = days.at(-1).failedSignIns;
  const before = days.slice(0, -1).map((day) => day.failedSignIns).filter((n) => n !== null).slice(-7);
  if (before.length < 3) return null;
  const usual = Math.round(sum(before) / before.length);
  return today >= 10 && today > usual * 3 ? { today, usual } : null;
}

/**
 * Who has the app: devices that installed it or opened Praavyo from it, and the
 * people on them beside everyone who came since then. Taking the app off a
 * phone cannot be seen.
 */
async function appUsers() {
  const [devices, people] = await Promise.all([
    SiteVisit.distinct("visitor", { app: true }),
    SiteVisit.aggregate([
      { $match: { day: { $gte: APP_SINCE }, account: { $ne: null } } },
      { $group: { _id: { role: "$role", account: "$account" }, app: { $max: { $cond: ["$app", 1, 0] } } } },
      { $group: { _id: "$_id.role", all: { $sum: 1 }, app: { $sum: "$app" } } },
    ]),
  ]);
  const of = (role) => people.find(({ _id }) => _id === role) || { all: 0, app: 0 };
  return { since: APP_SINCE, devices: devices.length, people: Object.fromEntries(PEOPLE.map((role) => [role, { all: of(role).all, app: of(role).app }])) };
}

/** How many records in each span: a function of its start, and of `by` when given. */
async function perSpan(Model, field, spans, match = {}, by = null) {
  const rows = await Model.aggregate([
    { $match: { ...match, [field]: { $gte: startOfNepalDay(spans[0].start) } } },
    { $group: { _id: { span: spanOf(field, spans), by }, n: { $sum: 1 } } },
  ]);
  const found = new Map(rows.map(({ _id, n }) => [`${_id.span} ${_id.by ?? ""}`, n]));
  return (start, kind = "") => found.get(`${start} ${kind}`) || 0;
}

/** Different accounts or schools in each span: someone who came every day counts once. */
const differentPerSpan = (Model, match, span, key) => Model.aggregate([
  { $match: match },
  { $group: { _id: { span, key } } },
  { $group: { _id: "$_id.span", n: { $sum: 1 } } },
]);

/**
 * The numbers of the last days, weeks, months or years (`kind`), oldest first,
 * with one span more to compare the first with. Numbers only: never a name.
 */
export async function platformUpdate(kind, calendar, now = new Date()) {
  const spans = lastSpans(kind, calendar, PERIODS[kind].count + 1, now);
  const weekAgo = new Date(now.getTime() - QUIET_DAYS * DAY_MS);
  const visitDays = { day: { $gte: spans[0].start } };
  const visitSpan = spanOfDay(spans);

  const [owners, connected] = await Promise.all([
    User.find({ role: "SUPER_ADMIN" }).select("email").lean(),
    // Joined alone, and a school connected the same record later.
    StudentConnection.distinct("student", { kind: "JOINED" }),
  ]);
  // A mistyped Super Admin password is recorded without an account type.
  const ownerNames = owners.map(({ email }) => String(email || "").toLowerCase()).filter(Boolean);
  const notOwner = {
    accountType: { $ne: "SUPER_ADMIN" },
    $expr: { $not: [{ $in: [{ $toLower: "$identifier" }, ownerNames] }] },
  };
  const howJoined = { $cond: [{ $or: [{ $in: ["$status", NO_SCHOOL_STATUSES] }, { $in: ["$_id", connected] }] }, "ALONE", "SCHOOL"] };
  const kept = { isDeleted: { $ne: true } };
  const published = { $in: ["CAS_RESULTS_PUBLISHED", "INTERNAL_RESULTS_PUBLISHED"] };

  const [
    users, students, teachers, parents, signIns, signedInPeople, writing, joined, results, certificates, notices, eventNotices,
    devices, usedRows, activeSchools, openRows, firstVisit, firstSignIn, firstActivity, schools, app, ...schoolsSeen
  ] = await Promise.all([
    perSpan(User, "createdAt", spans, { role: { $in: ["SCHOOL_ADMIN", "ORGANIZER"] } }, "$role"),
    perSpan(Student, "createdAt", spans, kept, howJoined),
    perSpan(Teacher, "createdAt", spans, kept),
    // Schools make parent records in bulk; a parent registers by signing in.
    perSpan(Parent, "activatedAt", spans, kept),
    perSpan(SignInEvent, "createdAt", spans, notOwner, { $cond: ["$success", "OK", "FAILED"] }),
    differentPerSpan(
      SignInEvent,
      { success: true, accountId: { $ne: null }, accountType: { $ne: "SUPER_ADMIN" }, createdAt: { $gte: startOfNepalDay(spans[0].start) } },
      spanOf("createdAt", spans),
      "$accountId"
    ),
    perSpan(SchoolMagazineArticle, "submittedAt", spans),
    perSpan(ParticipationRequest, "requestedAt", spans),
    perSpan(PlatformActivity, "createdAt", spans, { action: published, "actor.role": { $ne: "SUPER_ADMIN" } }),
    perSpan(Achievement, "certificateIssuedAt", spans),
    // Praavyo's own notices are Super Admin's work.
    perSpan(Notice, "publishedAt", spans, { ...kept, scope: { $ne: "PLATFORM" } }),
    perSpan(EventNotice, "publishedAt", spans, { status: "PUBLISHED" }),
    SiteVisit.aggregate([
      { $match: visitDays },
      {
        $group: {
          _id: { span: visitSpan, visitor: "$visitor" },
          signedIn: { $max: { $cond: [{ $ifNull: ["$account", false] }, 1, 0] } },
          phone: { $max: { $cond: ["$phone", 1, 0] } },
          app: { $max: { $cond: ["$app", 1, 0] } },
          pages: { $sum: "$pages" },
        },
      },
      { $group: { _id: "$_id.span", visitors: { $sum: 1 }, signedIn: { $sum: "$signedIn" }, phone: { $sum: "$phone" }, app: { $sum: "$app" }, pages: { $sum: "$pages" } } },
    ]),
    SiteVisit.aggregate([
      { $match: { ...visitDays, account: { $ne: null } } },
      { $group: { _id: { span: visitSpan, role: "$role", account: "$account" } } },
      { $group: { _id: { span: "$_id.span", role: "$_id.role" }, n: { $sum: 1 } } },
    ]),
    differentPerSpan(SiteVisit, { ...visitDays, school: { $ne: null } }, visitSpan, "$school"),
    SiteVisit.find({ lastSeenAt: { $gte: new Date(now.getTime() - ONLINE_MS) } }).select("visitor account role school lastSeenAt").lean(),
    SiteVisit.findOne({}).sort({ day: 1 }).select("day").lean(),
    SignInEvent.findOne({}).sort({ createdAt: 1 }).select("createdAt").lean(),
    PlatformActivity.findOne({}).sort({ createdAt: 1 }).select("createdAt").lean(),
    User.find({ role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] }, createdAt: { $lt: weekAgo } }).select("_id").lean(),
    appUsers(),
    SiteVisit.distinct("school", { lastSeenAt: { $gte: weekAgo } }),
    SignInEvent.distinct("school", { success: true, createdAt: { $gte: weekAgo } }),
    PlatformActivity.distinct("school", { "actor.role": { $ne: "SUPER_ADMIN" }, createdAt: { $gte: weekAgo } }),
  ]);

  const visitsSince = firstVisit?.day || null;
  const signInsSince = firstSignIn ? nepalDay(firstSignIn.createdAt) : null;
  const activitySince = firstActivity ? nepalDay(firstActivity.createdAt) : null;
  // Visits older than this are being deleted, so their count would be too low.
  const visitsKept = nepalDay(now.getTime() - KEEP_VISIT_DAYS * DAY_MS);
  // Before counting began the answer is "not known", never 0.
  const from = (since, { end }, value) => (since && end >= since ? value : null);
  const numberOn = (rows, start) => rows.find((row) => row._id === start)?.n || 0;

  const numbers = spans.map((span) => {
    const { start } = span;
    const device = devices.find((row) => row._id === start) || { visitors: 0, signedIn: 0, phone: 0, app: 0, pages: 0 };
    const used = Object.fromEntries(PEOPLE.map((role) => [role, usedRows.find(({ _id }) => _id.span === start && _id.role === role)?.n || 0]));
    const visit = (value) => (start < visitsKept ? null : from(visitsSince, span, value));
    const registered = {
      newSchools: users(start, "SCHOOL_ADMIN"),
      newSchoolStudents: students(start, "SCHOOL"),
      newAloneStudents: students(start, "ALONE"),
      newTeachers: teachers(start),
      newParents: parents(start),
      newOrganisers: users(start, "ORGANIZER"),
    };
    return {
      ...span,
      visitors: visit(device.visitors),
      visitorsSignedIn: visit(device.signedIn),
      visitorsSignedOut: visit(device.visitors - device.signedIn),
      onPhone: visit(device.phone),
      onComputer: visit(device.visitors - device.phone),
      onApp: from(APP_SINCE, span, visit(device.app)),
      pages: visit(device.pages),
      registered: sum(Object.values(registered)),
      ...registered,
      signedInPeople: from(signInsSince, span, numberOn(signedInPeople, start)),
      signIns: from(signInsSince, span, signIns(start, "OK")),
      failedSignIns: from(signInsSince, span, signIns(start, "FAILED")),
      used: visit(sum(Object.values(used))),
      usedStudents: visit(used.STUDENT),
      usedTeachers: visit(used.TEACHER),
      usedParents: visit(used.PARENT),
      usedSchoolAdmins: visit(used.SCHOOL_ADMIN),
      usedOrganisers: visit(used.ORGANIZER),
      schoolsActive: visit(numberOn(activeSchools, start)),
      writing: writing(start),
      eventsJoined: joined(start),
      results: from(activitySince, span, results(start)),
      certificates: certificates(start),
      notices: notices(start) + eventNotices(start),
    };
  });

  // People stay signed in for weeks, so a quiet school is only known after a
  // full week of visits.
  const weekKnown = Boolean(visitsSince) && visitsSince <= nepalDay(weekAgo);
  const seen = new Set(schoolsSeen.flat().filter(Boolean).map(String));
  return {
    at: now,
    online: onlineFrom(openRows),
    app,
    spans: numbers,
    visitsSince,
    quietSchools: weekKnown ? schools.filter(({ _id }) => !seen.has(String(_id))).length : null,
    failures: kind === "day" ? unusualFailures(numbers) : null,
  };
}
