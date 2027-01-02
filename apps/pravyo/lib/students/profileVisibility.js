import Student from "@/models/Student";
import { isIndependentStudentStatus } from "@pravyo/db/studentStatus";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { parentsWho, tellParents } from "@/lib/notifications/tellParents";
import { tellStudent } from "@/lib/portfolio/portfolioVerification";

/**
 * Opening a school student's profile to the whole internet needs a parent's yes.
 * A student without a school decides alone (owner, 2026-12-23).
 * Inside Praavyo the student decides alone. Nothing is ever opened wider than
 * the student asked for, and a parent can close the internet again at any time.
 */
const ADULT_YEARS = 18;
const DONE_WITH_SCHOOL = ["ALUMNI", "GRADUATED"];

/** Without a school, or a grown-up. */
export function decidesAlone(student, now = new Date()) {
  const { dateOfBirth: born, status } = student || {};
  if (isIndependentStudentStatus(status)) return true;
  if (born) {
    const birthday = new Date(born);
    birthday.setUTCFullYear(birthday.getUTCFullYear() + ADULT_YEARS);
    return birthday <= now;
  }
  return !born && DONE_WITH_SCHOOL.includes(status) && /\b12\b|bachelor/i.test(String(student.grade || ""));
}

/** What a choice changes. `ask`: a parent must say yes before the internet opens. */
export function planVisibility(student, wanted, now = new Date()) {
  const profile = student.publicProfile || {};
  const chosen = { "publicProfile.chosenAt": now, "publicProfile.openByDefault": false };
  if (wanted !== "PUBLIC") return { set: { ...chosen, "publicProfile.visibility": wanted }, drop: profile.internet?.status === "ASKED" };
  if (profile.visibility === "PUBLIC") return { set: { ...chosen, "publicProfile.visibility": "PUBLIC" } };
  if (profile.internet?.status === "YES" || decidesAlone(student, now)) return { set: { ...chosen, "publicProfile.visibility": "PUBLIC" } };
  return {
    ask: true,
    // Open inside Praavyo while the parent decides.
    set: { ...chosen, "publicProfile.visibility": "PRAAVYO", "publicProfile.internet": { status: "ASKED", at: now, by: null } },
  };
}

/** Is there a parent who can answer: with a working account and the school's permission to consent? */
export const hasParentToAsk = async (studentId) => (await parentsWho(studentId, "canGiveConsent")).length > 0;

export const firstName = (student) => String(student?.name || "Student").trim().split(/\s+/)[0];

export async function requestParentYes(student, now = new Date()) {
  return tellParents({
    studentId: student._id,
    permission: "canGiveConsent",
    type: "CONSENT",
    priority: "ACTION",
    title: "permit.profileTitle",
    body: "permit.profileBody",
    params: { name: firstName(student) },
    actionUrl: "/parent",
    dedupeKey: `profile-internet:${student._id}:${now.getTime()}`,
  });
}

/** What a parent is asked, or may still take back. Null when there is nothing. */
export function askOf(student) {
  const { visibility, internet } = student.publicProfile || {};
  if (internet?.status === "ASKED") return "ASKED";
  return visibility === "PUBLIC" ? "OPEN" : null;
}

/** The parent's answer. `yes: false` also takes a page that is open off the internet. */
export async function answerForParent({ studentId, parentId, yes, now = new Date() }) {
  const state = { _id: studentId, isDeleted: { $ne: true } };
  const answer = { "publicProfile.internet": { status: yes ? "YES" : "NO", at: now, by: parentId } };
  const before = yes
    ? await Student.findOneAndUpdate({ ...state, "publicProfile.internet.status": "ASKED" }, { $set: { ...answer, "publicProfile.visibility": "PUBLIC" } }).select("name school").lean()
    : await Student.findOneAndUpdate(
      { ...state, $or: [{ "publicProfile.internet.status": "ASKED" }, { "publicProfile.visibility": "PUBLIC" }] },
      { $set: { ...answer, "publicProfile.visibility": "PRAAVYO" } }
    ).select("name school").lean();
  if (!before) throw new APIError("This has changed. Open the page again.", 409, "CHANGED");
  await tellStudent(before, yes
    ? { title: "Your profile is on the internet now", message: "Your parent said yes.", href: "/student/journey" }
    : { title: "Your profile is not on the internet", message: "Your parent said no. Everyone on Praavyo can still see it.", href: "/student/journey" });
}
