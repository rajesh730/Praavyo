import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { notifyAdminsOfReportedStudent } from "@/lib/notifications/adminNotifications";
import { ON_PRAAVYO_STUDENT, openProfileHref } from "@/lib/public/publicStudent";
import { tellStudent } from "@/lib/portfolio/portfolioVerification";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import { normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { nepalHour } from "@/lib/shared/nepalTime";
import { plural } from "@/lib/shared/plural";
import { hidePhones } from "@/lib/writing/hidePhones";
import Feedback from "@/models/Feedback";
import Student from "@/models/Student";
import StudentTie from "@/models/StudentTie";
import UserNotification from "@/models/UserNotification";
import { MESSAGES_PATH, pairKey } from "./chatRules";
import { CONNECTIONS_PATH, MOST_FOLLOWS_A_DAY, sameLevel, tieState, waitsForMe } from "./followRules";

const text = (value) => String(value?._id || value || "");
const firstName = (name) => String(name || "Student").trim().split(/\s+/)[0];
/** Following is for students without a school (owner, 2027-01-02: leave students of a school as they are). */
const ALONE = { status: "INDEPENDENT", isDeleted: { $ne: true } };
const CARD = "name grade status isDeleted photoUrl publicProfile.visibility publicProfile.headline";
const MOST_TIES = 5000;
const MOST_SHOWN = 30;
const DAY = 86400000;

const otherOf = (tie, me) => tie.people.map(text).find((one) => one !== text(me));
const tiesOf = (me) => StudentTie.find({ people: text(me) }).sort({ updatedAt: -1 }).limit(MOST_TIES).lean();
const studentOf = (session, fields) => Student.findOne({ $and: [buildEventStudentLookupForSession(session), ALONE] }).select(fields).lean();

/** One person in a list. `state`: how the reader stands to them. `canWrite`: once both follow. */
const personFor = (row, state, me) => ({
  id: text(row),
  name: row.name || "Student",
  grade: row.grade || "",
  photoUrl: row.photoUrl || "",
  headline: hidePhones(row.publicProfile?.headline) || "",
  href: openProfileHref(row),
  state,
  canWrite: Boolean(me) && sameLevel(me.grade, row.grade),
});

/**
 * `mates`: who a student may write to: both follow, and they are on one level.
 * `followers`: everyone else who follows them, for the search in Messages.
 */
export async function circleAlone(me) {
  const states = new Map((await tiesOf(me)).map((tie) => [otherOf(tie, me), tieState(tie, me)]).filter(([, state]) => ["CONNECTED", "FOLLOWER"].includes(state)));
  const rows = await Student.find({ ...ALONE, _id: { $in: [...states.keys()] } }).select(CARD).sort({ name: 1 }).lean();
  const isMate = (row) => states.get(text(row)) === "CONNECTED" && sameLevel(row.grade, me.grade);
  return {
    mates: new Map(rows.filter(isMate).map((row) => [text(row), row.name])),
    followers: rows.filter((row) => !isMate(row)).map((row) => personFor(row, states.get(text(row)), me)),
  };
}

/** Everything on the Connections screen. `closed`: my own profile is not open, so I cannot follow. */
export async function myConnections(session) {
  const me = await studentOf(session, CARD);
  if (!me) throw new APIError("Connections are for students without a school.", 403, "FORBIDDEN");
  const ties = await tiesOf(me);
  const rows = new Map((await Student.find({ ...ALONE, _id: { $in: ties.map((tie) => otherOf(tie, me)) } }).select(CARD).lean()).map((row) => [text(row), row]));
  const people = ties.flatMap((tie) => {
    const row = rows.get(otherOf(tie, me));
    return row ? [{ ...personFor(row, tieState(tie, me), me), waits: waitsForMe(tie, me) }] : [];
  });
  const only = (...states) => people.filter(({ state }) => states.includes(state));
  return {
    closed: !openProfileHref(me),
    fresh: people.filter(({ waits }) => waits),
    followers: only("FOLLOWER", "CONNECTED"),
    following: only("FOLLOWING", "CONNECTED"),
    blocked: only("BLOCKED"),
  };
}

/** How many new followers wait for an answer: the number on the menu. */
export async function waitingFollowers(me) {
  const waiting = (await tiesOf(me)).filter((tie) => waitsForMe(tie, me));
  return waiting.length ? Student.countDocuments({ ...ALONE, _id: { $in: waiting.map((tie) => otherOf(tie, me)) } }) : 0;
}

/** The two lists of any student without a school, as ids, without those who left. */
async function listsOf(student) {
  const ties = (await tiesOf(student)).map((tie) => [otherOf(tie, student), tieState(tie, student)]);
  const rows = new Map((await Student.find({ ...ALONE, _id: { $in: ties.map(([one]) => one) } }).select(CARD).lean()).map((row) => [text(row), row]));
  const only = (...states) => ties.filter(([one, state]) => rows.has(one) && states.includes(state)).map(([one]) => rows.get(one));
  return { followers: only("FOLLOWER", "CONNECTED"), following: only("FOLLOWING", "CONNECTED") };
}

/** "12 followers, 8 following" under the name. Null for a student of a school, and when it cannot be counted. */
export async function followNumbers(student) {
  if (student?.status !== "INDEPENDENT") return null;
  try {
    const { followers, following } = await listsOf(student);
    return { followers: followers.length, following: following.length };
  } catch (error) {
    console.error("[follows] not counted:", error.message);
    return null;
  }
}

/** The people behind a number, for someone signed in. A closed profile is counted, but not named. */
export async function followList(session, student, which) {
  const lists = await listsOf(student);
  const all = lists[which === "following" ? "following" : "followers"];
  const states = await followStates(session, all);
  const hidden = new Set(await blockedFor(session));
  const shown = all.filter((row) => openProfileHref(row) && !hidden.has(text(row))).slice(0, 200);
  return {
    numbers: { followers: lists.followers.length, following: lists.following.length },
    people: shown.map((row) => ({ ...personFor(row), state: states.get(text(row))?.state || "", canWrite: Boolean(states.get(text(row))?.canWrite) })),
  };
}

/** Students to follow, as a list: open profiles one has no tie with. The same grade comes first, then the newest. */
export async function studentsToFollow(session) {
  const me = await studentOf(session, CARD);
  if (!me) return { closed: false, people: [] };
  if (!openProfileHref(me)) return { closed: true, people: [] };
  // Who follows me stands under New and Followers, whoever I follow under Following.
  const known = (await tiesOf(me)).filter((tie) => tieState(tie, me) !== "NONE").map((tie) => otherOf(tie, me));
  const rows = await Student.find({ $and: [ON_PRAAVYO_STUDENT, ALONE], _id: { $nin: [me._id, ...known] } }).select(CARD).sort({ _id: -1 }).limit(500).lean();
  const mine = normalizeGradeValue(me.grade);
  const near = (row) => (normalizeGradeValue(row.grade) === mine ? 0 : 1);
  return { closed: false, people: rows.sort((one, other) => near(one) - near(other)).slice(0, MOST_SHOWN).map((row) => personFor(row, "NONE", me)) };
}

/** What the button beside each of these students says: id -> { state, canWrite }. Left out: whoever this reader cannot follow. */
export async function followStates(session, students) {
  const near = session?.user?.role === "STUDENT" && session.user.independent ? students.filter(({ status }) => status === "INDEPENDENT") : [];
  const me = near.length ? await studentOf(session, "grade") : null;
  const others = me ? near.filter((one) => text(one) !== text(me)) : [];
  if (!others.length) return new Map();
  const ties = new Map((await StudentTie.find({ key: { $in: others.map((one) => pairKey(me, one)) } }).lean()).map((tie) => [tie.key, tie]));
  return new Map(others.map((one) => [text(one), { state: tieState(ties.get(pairKey(me, one)), me), canWrite: sameLevel(me.grade, one.grade) }]));
}

/** The same for one student's page, or null when these two cannot follow each other. */
export const followState = async (session, student) => (await followStates(session, [student])).get(text(student)) || null;

/** Whoever blocked this student, or was blocked by them: they do not find each other. */
export async function blockedFor(session) {
  const me = session?.user?.role === "STUDENT" && session.user.independent ? await studentOf(session, "_id") : null;
  return me ? (await StudentTie.find({ people: me._id, "blocked.0": { $exists: true } }).select("people").lean()).map((tie) => otherOf(tie, me)) : [];
}

/** New followers of one day are one alert; the phone stays quiet from 20:00 to 7:00. */
async function tellFollowed(them, me) {
  const unread = await UserNotification.findOne({ recipientStudent: them._id, href: CONNECTIONS_PATH, isDeleted: { $ne: true }, "readBy.0": { $exists: false }, createdAt: { $gt: new Date(Date.now() - DAY) } }).sort({ createdAt: -1 }).lean();
  const waiting = unread ? await waitingFollowers(them) : 1;
  if (unread) {
    const title = waiting > 1 ? `${firstName(me.name)} and ${plural(waiting - 1, "other")} followed you` : `${firstName(me.name)} followed you`;
    return UserNotification.updateOne({ _id: unread._id }, { $set: { title, publishedAt: new Date() } });
  }
  return tellStudent(them, { title: `${firstName(me.name)} followed you`, message: "See who it is, and follow back if you like.", href: CONNECTIONS_PATH }, { ring: isDay() });
}
const isDay = (hour = nepalHour()) => hour >= 7 && hour < 20;

/** FOLLOW, UNFOLLOW, NOT_NOW, REMOVE, BLOCK, UNBLOCK or REPORT one person. Gives back how the two stand now. */
export async function changeFollow(session, { person, action } = {}) {
  const me = await studentOf(session, CARD);
  if (!me) throw new APIError("Following is for students without a school.", 403, "FORBIDDEN");
  if (!/^[a-f0-9]{24}$/i.test(String(person || "")) || String(person) === text(me)) throw new APIError("Choose a student.", 400, "VALIDATION_ERROR");
  const key = pairKey(me, person);
  const before = await StudentTie.findOne({ key }).lean();
  const state = tieState(before, me);
  const change = async (update) => tieState(await StudentTie.findOneAndUpdate({ key }, update, { new: true }).lean(), me);

  if (["NOT_NOW", "UNFOLLOW", "REMOVE", "UNBLOCK"].includes(action)) {
    // Blocked by the other one: nothing changes, and nothing is told.
    if (!before || state === "CLOSED") return "NONE";
    if (action === "UNBLOCK") return change({ $pull: { blocked: me._id } });
    if (action === "REMOVE") return change({ $pull: { follows: before.people.find((one) => text(one) !== text(me)) }, $addToSet: { answered: me._id } });
    return change({ ...(action === "UNFOLLOW" && { $pull: { follows: me._id } }), $addToSet: { answered: me._id } });
  }
  if (!["FOLLOW", "BLOCK", "REPORT"].includes(action)) throw new APIError("Choose what to do.", 400, "VALIDATION_ERROR");

  const them = await Student.findOne({ ...ALONE, _id: person }).select(`${CARD} school`).lean();
  if (!them) throw new APIError("This student is not here any more.", 404, "NOT_FOUND");
  if (action !== "FOLLOW") {
    if (action === "REPORT") await report(session, me, them);
    await StudentTie.updateOne({ key }, { $setOnInsert: { people: [me._id, them._id] }, $set: { follows: [] }, $addToSet: { blocked: me._id, answered: me._id } }, { upsert: true });
    return "BLOCKED";
  }

  if (state === "FOLLOWING" || state === "CONNECTED") return state;
  if (state === "BLOCKED") throw new APIError("You blocked this student. Unblock them first.", 409, "BLOCKED");
  if (state === "CLOSED" || (state === "NONE" && (!openProfileHref(them) || HIDDEN_FROM_PUBLIC_STATUSES.includes(them.status)))) throw new APIError("You cannot follow this student.", 403, "FORBIDDEN");
  // Whoever is followed must be able to see who it is.
  if (!openProfileHref(me)) throw new APIError("Open your own profile first, so they can see who you are.", 403, "CLOSED_PROFILE");
  if (state === "NONE" && await StudentTie.countDocuments({ askedBy: me._id, askedAt: { $gt: new Date(Date.now() - DAY) } }) >= MOST_FOLLOWS_A_DAY) {
    throw new APIError("You followed many students today. Go on tomorrow.", 429, "ENOUGH");
  }

  const tie = await StudentTie.findOneAndUpdate({ key }, {
    $setOnInsert: { people: [me._id, them._id] },
    $addToSet: { follows: me._id },
    $pull: { answered: me._id },
    ...(state === "NONE" && { $set: { askedBy: me._id, askedAt: new Date() } }),
  }, { upsert: true, new: true }).lean();
  const now = tieState(tie, me);
  if (now === "CONNECTED" && !tie.connectedAt) {
    await StudentTie.updateOne({ key }, { $set: { connectedAt: new Date() } }, { timestamps: false });
    const canWrite = sameLevel(me.grade, them.grade);
    await tellStudent(them, { title: `${firstName(me.name)} followed you back`, message: canWrite ? "You are connected, and can write to each other now." : "You are connected now.", href: canWrite ? MESSAGES_PATH : `${CONNECTIONS_PATH}?tab=followers` }, { ring: isDay() });
  } else if (now === "FOLLOWING" && !before) {
    // One ring for one person, also when someone stops and follows again.
    await tellFollowed(them, me).catch((error) => console.error("[follows] not told:", error.message));
  }
  return now;
}

/** To Praavyo's own Feedback list; the person is never told. */
async function report(session, me, them) {
  const since = new Date(Date.now() - DAY);
  if (await Feedback.exists({ submittedBy: me._id, aboutStudent: them._id, createdAt: { $gt: since } })) return;
  const made = await Feedback.create({
    submittedBy: me._id, submitterModel: "Student", submitterRole: "STUDENT", submitterName: me.name, grade: me.grade,
    recipient: "PLATFORM", aboutStudent: them._id, aboutStudentName: them.name,
    title: `A student was reported: ${them.name}`.slice(0, 160),
    message: `${me.name} (${me.grade}) reported ${them.name} (${them.grade}) in Connections. Look at the profile and the writing: /admin/independent-students/${text(them)}`,
  });
  runAfterResponse(() => notifyAdminsOfReportedStudent({ id: text(made), name: them.name }));
}
