import mongoose from "mongoose";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import UserNotification from "@/models/UserNotification";
import { recordActivity, actorFrom } from "@pravyo/db/platformTracking";
import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { cleanupRemovedWritingMedia, resolveWritingCover } from "@/lib/writing/writingMedia";
import { normalizeWritingTags } from "@/lib/writing/writingTags";
import { isToRead } from "@/lib/writing/writingToRead";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";

/**
 * Writing by a student who has no school (owner, 2026-12-23): the student
 * chooses Private or Public and nobody checks it first. Praavyo's team reads it
 * afterwards (writingToRead.js) and can delete it. Such a piece has
 * `school: null` for good, also when a school connects the student later.
 *
 * Public writing (status APPROVED) is read by everyone while the student's
 * profile is public: on that profile, and since 2026-12-26 on the home page and
 * Student Voices like any other (lib/public/publicWritings.js). `isPublished`
 * stays false: that is a school's decision.
 */
const PAGE_SIZE = 20;

export const isIndependentWriting = (article) => !article?.school;

/** What the student is told after making a piece public. */
export const publicWritingMessage = (student) =>
  student?.publicProfile?.visibility === "PUBLIC"
    ? "Posted. Everyone can read it on your profile and in Student Voices."
    : "Posted. People can read it once your profile is public.";

/** The status fields of a public or private piece. */
export function independentStatus(isPublic, article = {}) {
  const now = new Date();
  return isPublic
    ? { status: "APPROVED", submittedAt: now, firstSubmittedAt: article.firstSubmittedAt || now, publishedAt: article.publishedAt || now }
    : { status: "DRAFT", publishedAt: null };
}

/** The author's own change to one of these pieces. */
export async function changeOwnWriting({ article, student, body }) {
  const action = String(body.action || "").toUpperCase();

  if (action === "MAKE_PRIVATE" || action.startsWith("WITHDRAW_")) {
    article.set({ status: "DRAFT", showOnSchoolWall: false, publishedAt: null });
    await article.save();
    return { message: "Writing made private", article };
  }

  const postAsItIs = action === "RELEASE_SCHOOL_WALL";
  if (action && !postAsItIs) throw new APIError("This action is not available for this writing.", 400, "VALIDATION_ERROR");
  const submit = postAsItIs || String(body.status || "").toUpperCase() === "SUBMITTED";

  const previousCover = article.coverImage?.url ? article.coverImage : null;
  let coverImage = previousCover;

  if (!postAsItIs) {
    const title = String(body.title || "").trim();
    const content = String(body.content || "").trim();
    if (!title || !content) throw new APIError("Title and content are required", 400, "VALIDATION_ERROR");
    const media = { studentId: student._id, writingId: article._id };
    try {
      // Left out of the request means unchanged, not removed.
      if (body.coverImage !== undefined) coverImage = await resolveWritingCover({ coverImage: body.coverImage, ...media });
    } catch (error) {
      throw new APIError(error.message, 400, "VALIDATION_ERROR");
    }
    article.set({ title, content, coverImage });
    if (body.tags !== undefined) article.tags = normalizeWritingTags(body.tags);
  }

  article.set({
    submissionSource: "FREE_WRITE",
    requestedIssue: null,
    showOnSchoolWall: false,
    ...independentStatus(submit, article),
  });
  await article.save();
  await cleanupRemovedWritingMedia({
    previousCover, nextCover: coverImage, studentId: student._id, writingId: article._id,
  });
  return { message: submit ? publicWritingMessage(student) : "Private writing updated", article };
}

// -------------------------------------------------------------- Super Admin

/** Public writing, newest first. Private writing is never listed. */
export async function listIndependentWriting(params) {
  const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
  const query = { school: null, status: "APPROVED", isDeleted: { $ne: true } };
  const author = params.get("student");
  if (author) {
    if (!mongoose.isValidObjectId(author)) throw new APIError("Student not found", 404, "NOT_FOUND");
    query.authorStudent = author;
  }
  const [total, rows] = await Promise.all([
    SchoolMagazineArticle.countDocuments(query),
    SchoolMagazineArticle.find(query)
      .populate("authorStudent", "name grade platformStudentId")
      .sort({ submittedAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
  ]);
  return {
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    items: rows.map((row) => ({
      id: String(row._id),
      title: row.title,
      content: row.content,
      coverImage: row.coverImage?.url ? row.coverImage : null,
      postedAt: row.submittedAt,
      toRead: isToRead(row),
      author: {
        name: row.authorStudent?.name || "Student",
        grade: row.authorGrade || row.authorStudent?.grade || "",
        platformStudentId: row.authorStudent?.platformStudentId || "",
      },
    })),
  };
}

/**
 * Super Admin opened a public piece: it leaves the "to read" number.
 * `postedAt` is the version on the screen, so a change made meanwhile still
 * has to be read.
 */
export async function markWritingRead(id, postedAt) {
  const seen = new Date(postedAt || NaN);
  if (!mongoose.isValidObjectId(id) || Number.isNaN(seen.getTime())) throw new APIError("Writing not found", 404, "NOT_FOUND");
  await SchoolMagazineArticle.updateOne(
    { _id: id, school: null, status: "APPROVED" },
    { $set: { checkedAt: seen } },
    { timestamps: false }
  );
  publishWorkIndicatorsUpdate("student-writing-read");
}

/** Super Admin deletes a public piece. The record is kept, marked deleted. */
export async function deleteIndependentWriting({ id, reason, session, request }) {
  if (!mongoose.isValidObjectId(id)) throw new APIError("Writing not found", 404, "NOT_FOUND");
  const why = String(reason || "").trim().slice(0, 500);
  const article = await SchoolMagazineArticle.findOneAndUpdate(
    { _id: id, school: null, status: "APPROVED", isDeleted: { $ne: true } },
    { $set: { isDeleted: true, deletedAt: new Date(), deletedByRole: "SUPER_ADMIN", reviewNote: why } },
    { new: true }
  ).lean();
  if (!article) throw new APIError("Writing not found", 404, "NOT_FOUND");

  await tellAuthor(article, why);
  await recordActivity({
    action: "WRITING_DELETED",
    actor: actorFrom(session),
    target: { type: "Writing", id: article._id, name: article.title },
    summary: `Deleted the writing “${article.title}”${why ? `: ${why}` : ""}`,
    req: request,
  });
  return "Writing deleted";
}

/** Best-effort: a failed alert never undoes the deletion. */
async function tellAuthor(article, why) {
  try {
    const [alert] = await UserNotification.create([{
      targetRole: "STUDENT",
      recipientStudent: article.authorStudent,
      school: null,
      category: "MAGAZINE",
      title: "Praavyo deleted your writing",
      message: `“${article.title}”${why ? `: ${why}` : " was deleted."}`,
      href: "/student/writing",
      metadata: { articleId: String(article._id), action: "PRAAVYO_DELETED" },
    }]);
    publishRealtimeEvent("student-notifications", { kind: "writing-deleted", articleId: String(article._id) });
    await pushUserNotifications([alert]);
  } catch (error) {
    console.error("[independentWriting] student alert failed:", error.message);
  }
}

/** Is this public piece on a profile anyone can open? (its pictures) */
export async function isOnPublicProfile(writingId) {
  const article = await SchoolMagazineArticle.findOne({ _id: writingId, school: null, status: "APPROVED", isDeleted: { $ne: true } })
    .select("authorStudent")
    .lean();
  return Boolean(
    article &&
      (await Student.exists({
        _id: article.authorStudent,
        isDeleted: { $ne: true },
        status: { $nin: HIDDEN_FROM_PUBLIC_STATUSES },
        "publicProfile.visibility": "PUBLIC",
      }))
  );
}
