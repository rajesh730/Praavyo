import Notice from "@/models/Notice";
import { publishNoticeToParents } from "@/lib/notifications/service";
import { pushNoticePublished } from "@/lib/notifications/devicePush";
import { publishNoticeRealtimeEvent } from "@/lib/notifications/noticeRealtime";

async function announceMagazineNotice({ issue, schoolId, authorId, title, content }) {
  try {
    if (!issue?._id || !schoolId || !authorId) return null;
    const notice = await Notice.create({
      title,
      content,
      type: "SHOWCASE",
      scope: "SCHOOL",
      priority: "NORMAL",
      status: "PUBLISHED",
      school: schoolId,
      author: authorId,
      visibility: "PRIVATE",
      targetAudience: { students: true, teachers: true, parents: true },
      grades: [],
      isActive: true,
      publishedAt: new Date(),
    });

    publishNoticeRealtimeEvent({ scope: "SCHOOL", targetAudience: notice.targetAudience });
    // Students and teachers (the notice is for both) ring through
    // pushNoticePublished; guardians through publishNoticeToParents.
    await Promise.all([
      publishNoticeToParents(notice._id),
      pushNoticePublished(notice, { excludeIds: [authorId] }),
    ]);
    return notice;
  } catch (error) {
    console.error("[magazine] opening announcement failed:", error.message);
    return null;
  }
}

/**
 * Creating a magazine is visible to the whole school. Its writing state is
 * stated plainly so students are never led to submit to a closed issue.
 */
export function announceMagazineIssueCreated({ issue, schoolId, authorId }) {
  const magazineTitle = issue?.title || "School magazine";
  return announceMagazineNotice({
    issue,
    schoolId,
    authorId,
    title: `New magazine: ${magazineTitle}`,
    content: "Students cannot write for it yet. You will hear when they can.",
  });
}

/**
 * Notice delivery is deliberately best-effort: the saved issue remains open
 * if an email or push provider is unavailable.
 */
export function announceMagazineWritingOpen({ issue, schoolId, authorId }) {
  const magazineTitle = issue?.title || "School magazine";
  return announceMagazineNotice({
    issue,
    schoolId,
    authorId,
    title: `Writing is open: ${magazineTitle}`,
    content: "Students can now write for it. Choose this magazine when you send your writing.",
  });
}

/**
 * A magazine issue was published: the whole school (students, teachers,
 * parents) hears it is out, in the bell and on their devices.
 */
export function announceMagazinePublished({ issue, schoolId, authorId }) {
  const magazineTitle = issue?.title || "School magazine";
  return announceMagazineNotice({
    issue,
    schoolId,
    authorId,
    title: `New magazine is out: ${magazineTitle}`,
    content: "Open it to read what your school wrote.",
  });
}

/**
 * Show or hide a magazine notice in everyone's notice list. No new push is
 * sent. A notice the school deleted itself is left deleted.
 */
export async function setMagazineNoticeActive(noticeId, active) {
  if (!noticeId) return;
  try {
    const notice = await Notice.findOneAndUpdate(
      { _id: noticeId, isDeleted: { $ne: true } },
      { $set: { isActive: Boolean(active) } },
      { new: true }
    )
      .select("scope targetAudience")
      .lean();
    if (notice) publishNoticeRealtimeEvent({ scope: notice.scope, targetAudience: notice.targetAudience });
  } catch (error) {
    console.error("[magazine] notice update failed:", error.message);
  }
}
