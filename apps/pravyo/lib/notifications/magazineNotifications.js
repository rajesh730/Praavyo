import UserNotification from "@/models/UserNotification";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import { getEquivalentGradeValues } from "@/lib/academics/schoolGrades";

function articleTitle(article) {
  return article?.title ? `"${article.title}"` : "your writing";
}

async function createUserNotification({
  targetRole,
  recipientUser = null,
  recipientStudent = null,
  school,
  title,
  message,
  href,
  article,
  action,
}) {
  if (!targetRole || !school || !title || !message) return null;

  const notification = await UserNotification.create({
    targetRole,
    recipientUser,
    recipientStudent,
    school,
    category: "MAGAZINE",
    title,
    message,
    href,
    metadata: {
      articleId: article?._id ? String(article._id) : "",
      action,
      status: article?.status || "",
    },
  });
  await pushUserNotifications([notification]);
  return notification;
}

/** The school sent the piece back: the student's turn, in the bell and on their devices. */
export async function notifyWritingSentBack({ article, schoolId, comment }) {
  try {
    await createUserNotification({
      targetRole: "STUDENT",
      recipientStudent: article.authorStudent,
      school: schoolId,
      title: "Your school sent your writing back",
      message: `${articleTitle(article)}: ${comment}`,
      href: `/student/writing/${article._id}`,
      article,
      action: "SENT_BACK",
    });
    publishRealtimeEvent("student-notifications", { kind: "writing-sent-back", articleId: String(article._id) });
  } catch (error) {
    console.error("[magazine] sent-back notification failed:", error.message);
  }
}

/** What the school and the class teacher are told about a piece of free writing. */
function freeWritingNews({ article, student, isResubmission, isShared }) {
  const name = student?.name || "A student";
  if (isShared) return { title: "New writing by a student", message: `${name} shared ${articleTitle(article)}.` };
  if (isResubmission) return { title: "A student changed their writing", message: `${name} changed ${articleTitle(article)} and sent it again.` };
  return { title: "New writing to read", message: `${name} sent ${articleTitle(article)} to the school.` };
}

/**
 * `isResubmission`: the school had sent it back. `isShared`: Grades 11 and 12
 * share at once, so there is nothing to approve.
 */
export async function notifySchoolMagazineSubmitted({
  article,
  student,
  schoolId,
  isResubmission = false,
  isShared = false,
}) {
  const isMagazineSubmission = article?.submissionSource === "MAGAZINE";
  const news = freeWritingNews({ article, student, isResubmission, isShared });
  const notification = await createUserNotification({
    targetRole: "SCHOOL_ADMIN",
    recipientUser: schoolId,
    school: schoolId,
    title: isMagazineSubmission ? "New magazine submission" : news.title,
    message: isMagazineSubmission ? `${student?.name || "A student"} sent ${articleTitle(article)} to the school magazine.` : news.message,
    href: "/school/dashboard?tab=magazine",
    article,
    action: "POSTED",
  });

  publishRealtimeEvent("school-notifications", {
    kind: "school-magazine-submission-notification",
    articleId: String(article?._id || ""),
  });
  publishWorkIndicatorsUpdate("school-magazine-submission-notification", {
    schoolId: String(schoolId || ""),
    studentId: String(student?._id || ""),
    articleId: String(article?._id || ""),
  });

  // Magazine submissions and school wall posts are also routed to the
  // student's class teacher(s), who review both on the Publishing Desk. The
  // school remains the final editor.
  if (student?.grade) {
    try {
      const teacherIds = await TeacherTeachingAssignment.find({
        school: schoolId,
        assignmentType: "CLASS_TEACHER",
        grade: { $in: getEquivalentGradeValues(student.grade) },
      }).distinct("teacher");
      // In the class teacher's bell and on their devices.
      await notifyTeachers({
        teacherIds: teacherIds.map(String),
        school: schoolId,
        category: "MAGAZINE",
        title: isMagazineSubmission ? "New magazine submission" : news.title,
        message: isMagazineSubmission ? `${student?.name || "A student"} sent ${articleTitle(article)} for class review.` : news.message,
        href: "/teacher/dashboard?tab=publishing",
        metadata: { articleId: String(article?._id || ""), action: "POSTED" },
      });
    } catch (error) {
      console.error("[magazine] class-teacher submission notification failed:", error.message);
    }
  }

  return notification;
}
