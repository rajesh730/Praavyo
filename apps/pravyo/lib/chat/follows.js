import { APIError } from "@/lib/infrastructure/apiResponse";
import { ON_PRAAVYO_STUDENT } from "@/lib/public/publicStudent";
import { tellStudent } from "@/lib/portfolio/portfolioVerification";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import Student from "@/models/Student";
import StudentTie from "@/models/StudentTie";
import { MESSAGES_PATH, pairKey } from "./chatRules";
import { MOST_FOLLOWS_A_DAY, levelOf, sameLevel, tieState } from "./followRules";

const text = (value) => String(value?._id || value || "");
const firstName = (name) => String(name || "Student").trim().split(/\s+/)[0];
const ALONE = { status: "INDEPENDENT", isDeleted: { $ne: true } };
const openProfile = (student) => ["PRAAVYO", "PUBLIC"].includes(student.publicProfile?.visibility);

/** Friends (both follow) and those who wait for an answer, each only while both are without a school and on one level. */
export async function circleAlone(me) {
  const ties = await StudentTie.find({ people: me._id, "follows.0": { $exists: true } }).sort({ updatedAt: -1 }).limit(500).lean();
  const other = (tie) => tie.people.map(text).find((one) => one !== text(me));
  const rows = await Student.find({ ...ALONE, _id: { $in: ties.map(other) } }).select("name grade").sort({ name: 1 }).lean();
  const near = new Map(rows.filter((row) => sameLevel(row.grade, me.grade)).map((row) => [text(row), row]));
  const states = new Map(ties.map((tie) => [other(tie), tieState(tie, me)]));
  return {
    mates: new Map([...near].filter(([one]) => states.get(one) === "FRIENDS").map(([one, row]) => [one, row.name])),
    asks: [...near].filter(([one]) => states.get(one) === "ASKS").map(([one, row]) => ({ id: one, name: row.name, grade: row.grade })),
  };
}

/** What the button on someone's page says, or null when these two cannot follow each other. */
export async function followState(session, student) {
  if (session.user.role !== "STUDENT" || !session.user.independent || student.status !== "INDEPENDENT") return null;
  const me = await Student.findOne({ $and: [buildEventStudentLookupForSession(session), ALONE] }).select("grade").lean();
  if (!me || !sameLevel(me.grade, student.grade)) return null;
  const state = tieState(await StudentTie.findOne({ key: pairKey(me, student) }).lean(), me);
  // "Not now" is never told.
  return state === "CLOSED" ? null : state;
}

/** FOLLOW, NOT_NOW or UNFOLLOW one person. Gives back how the two stand now. */
export async function changeFollow(session, { person, action } = {}) {
  const me = await Student.findOne({ $and: [buildEventStudentLookupForSession(session), ALONE] }).select("name grade publicProfile.visibility").lean();
  if (!me) throw new APIError("Following is for students without a school.", 403, "FORBIDDEN");
  if (!/^[a-f0-9]{24}$/i.test(String(person || "")) || String(person) === text(me)) throw new APIError("Choose a student.", 400, "VALIDATION_ERROR");
  const key = pairKey(me, person);
  const before = await StudentTie.findOne({ key }).lean();
  const state = tieState(before, me);

  if (action === "NOT_NOW" || action === "UNFOLLOW") {
    if (before) await StudentTie.updateOne({ key }, { $pull: { follows: me._id }, ...(state !== "ASKED" && { $addToSet: { saidNo: me._id } }) });
    return "NONE";
  }
  if (action !== "FOLLOW") throw new APIError("Choose what to do.", 400, "VALIDATION_ERROR");
  if (!levelOf(me.grade)) throw new APIError("Following is for Grade 6 and above.", 403, "TOO_YOUNG");
  if (state === "ASKED" || state === "FRIENDS") return state;
  const them = await Student.findOne(state === "ASKS" ? { ...ALONE, _id: person } : { $and: [ON_PRAAVYO_STUDENT, ALONE], _id: person }).select("name grade school").lean();
  if (!them || state === "CLOSED" || !sameLevel(me.grade, them.grade)) throw new APIError("You cannot follow this student.", 403, "FORBIDDEN");
  // Whoever is asked must be able to see who asks.
  if (!openProfile(me)) throw new APIError("Open your own profile first, so they can see who you are.", 403, "CLOSED_PROFILE");
  const today = await StudentTie.countDocuments({ askedBy: me._id, askedAt: { $gt: new Date(Date.now() - 86400000) } });
  if (state === "NONE" && today >= MOST_FOLLOWS_A_DAY) throw new APIError("You followed many students today. Go on tomorrow.", 429, "ENOUGH");

  const tie = await StudentTie.findOneAndUpdate({ key }, {
    $setOnInsert: { people: [me._id, them._id] },
    $addToSet: { follows: me._id },
    $pull: { saidNo: me._id },
    ...(state === "NONE" && { $set: { askedBy: me._id, askedAt: new Date() } }),
  }, { upsert: true, new: true }).lean();
  const now = tieState(tie, me);
  // One ring for one question, also when someone stops and follows again.
  if (now === "FRIENDS" || !before) {
    await tellStudent(them, now === "FRIENDS"
      ? { title: `${firstName(me.name)} followed you back`, message: "You can write to each other now.", href: MESSAGES_PATH }
      : { title: `${firstName(me.name)} followed you`, message: "Follow back only if you want to write to each other.", href: `/people/${text(me)}` });
  }
  return now;
}
