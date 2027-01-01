import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { recordLifecycleAudit } from "@/lib/shared/lifecycle";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";
import { notifySchoolWallShown } from "@/lib/notifications/schoolWallNotifications";
import { notifyWritingMilestone } from "@/lib/notifications/writingMilestoneNotifications";
import { notifyWritingSentBack } from "@/lib/notifications/magazineNotifications";
import { congratulateWriting } from "@/lib/notifications/pointNotifications";
import { givesPoint } from "@/lib/points/points";
import { MAX_COMMENT, sharedWith, wantedFrom } from "@/lib/writing/readers";

/**
 * The school reads a student's piece and decides (owner, 2027-01-01). It is
 * always the same piece: it goes back to the student with a comment, the
 * student changes it and sends it again. Used by the school and by the
 * grade's class teacher; each route first checks that this person may act.
 */
export const REVIEW_ACTIONS = ["PUBLISH_FOR", "SEND_BACK", "HIDE"];

const SHOWN_NOWHERE = { showOnSchoolWall: false, isPublished: false, isGlobalWallPublished: false, isFeatured: false, publishedAt: null };

/** One comment under a piece. Only the student and the school ever see it. */
export function newComment(session, text) {
  const words = String(text || "").trim();
  if (words.length > MAX_COMMENT) throw new APIError(`A comment can be at most ${MAX_COMMENT} letters.`, 400, "VALIDATION_ERROR");
  if (!words) return null;
  const { id, role, name } = session.user;
  return { role, by: id, name: role === "SCHOOL_ADMIN" ? "Your school" : name || "", text: words, at: new Date() };
}

/** The school never shares a piece with more people than the student asked for. */
export function assertAskedFor(article, readers) {
  if (readers === "EVERYONE" && article.wantedReaders === "SCHOOL") {
    throw new APIError("The student wants only your school to read this.", 400, "VALIDATION_ERROR");
  }
}

function changesFor(article, action, body, comment) {
  const now = new Date();
  if (action === "SEND_BACK") {
    if (!comment) throw new APIError("Write what the student should change.", 400, "VALIDATION_ERROR");
    return {
      ...SHOWN_NOWHERE,
      status: "REJECTED",
      reviewNote: comment.text,
      reviewedAt: now,
      // What the student sent, to mark later what they changed.
      sentBack: { title: article.title, content: article.content, at: now },
    };
  }
  if (action === "HIDE") return { ...SHOWN_NOWHERE, status: "SUBMITTED" };
  const readers = wantedFrom(body.readers);
  if (!readers) throw new APIError("Choose who can read it.", 400, "VALIDATION_ERROR");
  assertAskedFor(article, readers);
  return { ...sharedWith(readers, article.publishedAt), reviewNote: "", reviewedAt: now };
}

const DONE = {
  SEND_BACK: () => "Sent back to the student",
  HIDE: () => "Hidden. It is under To read again.",
  PUBLISH_FOR: (updates) => `Published for ${updates.isPublished ? "everyone" : "your school"}`,
};

export async function reviewWriting({ article, school, action, body, session }) {
  if (article.submissionSource === "MAGAZINE" || article.isMagazinePublished) {
    throw new APIError("This writing is for the magazine. Use the Magazine tab.", 400, "VALIDATION_ERROR");
  }
  const comment = newComment(session, body.comment);
  const updates = changesFor(article, action, body, comment);
  // Only the version that was on the screen: the student may have taken it
  // back or changed it while the school was reading.
  const seen = new Date(body.sentAt || article.submittedAt || NaN);
  const saved = await SchoolMagazineArticle.findOneAndUpdate(
    {
      _id: article._id,
      school,
      status: { $in: ["SUBMITTED", "APPROVED"] },
      isDeleted: { $ne: true },
      submittedAt: Number.isNaN(seen.getTime()) ? null : seen,
    },
    { $set: updates, ...(comment ? { $push: { comments: comment } } : {}) },
    { new: true }
  ).lean();
  if (!saved) throw new APIError("The student changed this writing. Open it again.", 409, "CONFLICT");

  const fields = ["status", "showOnSchoolWall", "isPublished", "isGlobalWallPublished", "publishedAt"];
  const pick = (from) => Object.fromEntries(fields.map((field) => [field, from[field]]));
  await recordLifecycleAudit({ entityType: "SchoolMagazineArticle", entityId: article._id, action, session, before: pick(article), after: pick(saved) });
  publishWorkIndicatorsUpdate("student-writing-updated", { schoolId: String(school), studentId: String(saved.authorStudent), status: saved.status });

  const actor = { role: session.user.role, id: session.user.id, name: session.user.name };
  const ids = { articleId: saved._id, schoolId: school, actor };
  runAfterResponse(() => Promise.all([
    action === "SEND_BACK" && notifyWritingSentBack({ article: saved, schoolId: school, comment: comment.text }),
    action === "PUBLISH_FOR" && notifySchoolWallShown(ids),
    action === "PUBLISH_FOR" && saved.isPublished && !article.isPublished && notifyWritingMilestone({ ...ids, milestone: "ON_GLOBAL_WALL" }),
    givesPoint(saved) && !givesPoint(article) && congratulateWriting(saved._id),
  ].filter(Boolean)));

  return { message: DONE[action](updates), saved };
}
