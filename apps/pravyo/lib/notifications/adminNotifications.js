import { sendAccountPush } from "@pravyo/platform/webPush";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";

/**
 * Rings every Super Admin when somebody joins Praavyo by themselves, or a
 * student without a school makes writing public (owner, 2026-12-27). An organisation's application is in organizerNotifications.js.
 * Super Admin has no bell: the menu's numbers keep what the device rang about.
 * Never throws, so a registration never fails because of its alert.
 */
export const STUDENTS_SEEN = "admin.independentStudents";

async function ringAdmins(delivery) {
  try {
    publishWorkIndicatorsUpdate("registration");
    await sendAccountPush({ role: "SUPER_ADMIN" }, { ...delivery, schoolId: null });
  } catch (error) {
    console.error("[adminNotifications] alert failed:", error.message);
  }
}

export const notifyAdminsOfSchool = ({ id, schoolName, district }) =>
  ringAdmins({
    notificationId: `school-registered-${id}`,
    title: "New school to approve",
    body: [schoolName, district].filter(Boolean).join(", "),
    href: "/admin/dashboard?tab=approvals",
  });

export const notifyAdminsOfStudent = ({ id, name, grade }) =>
  ringAdmins({
    notificationId: `student-joined-${id}`,
    title: "New student joined",
    body: [name, grade].filter(Boolean).join(", "),
    href: "/admin/independent-students",
  });

/** Each time it is made public: a changed piece has to be read again. */
export const notifyAdminsOfWriting = ({ article, student }) =>
  ringAdmins({
    notificationId: `student-writing-${article._id}-${new Date(article.submittedAt).getTime()}`,
    title: "New student writing to read",
    body: [student.name, article.title].filter(Boolean).join(": "),
    href: `/admin/independent-students/${student._id}`,
  });

/** Praavyo Khoj: a word is public at once, so Praavyo reads each one after it is posted (owner, 2026-12-28). */
export const notifyAdminsOfKhojWord = ({ id, name, grade, word, meaning }) =>
  ringAdmins({
    notificationId: `khoj-${id}`,
    title: `New word: ${word}`,
    body: `${[name, grade].filter(Boolean).join(", ")}: ${meaning}`,
    href: "/admin/khoj",
  });

export const notifyAdminsOfTopic = ({ id, title, name }) =>
  ringAdmins({ notificationId: `khoj-topic-${id}`, title: "Research topic to approve", body: `${name}: ${title}`, href: "/admin/khoj?view=research" });

/** Reported in Connections; the report stands in Feedback. */
export const notifyAdminsOfReportedStudent = ({ id, name }) =>
  ringAdmins({ notificationId: `student-report-${id}`, title: "A student was reported", body: name, href: "/admin/feedback" });

/** Under writing by a student without a school: hidden until Praavyo looks. */
export const notifyAdminsOfReportedComment = ({ id, title }) =>
  ringAdmins({ notificationId: `comment-report-${id}`, title: "A comment was reported", body: `Under “${title}”`, href: "/admin/independent-students" });

/** Between students without a school: hidden until Praavyo looks. */
export const notifyAdminsOfReportedMessage = ({ id }) =>
  ringAdmins({ notificationId: `chat-report-${id}`, title: "A student reported a message", body: "It is hidden until you look at it", href: "/admin/independent-students" });

export const notifyAdminsOfKhojReport = ({ id, word }) =>
  ringAdmins({ notificationId: `khoj-report-${id}`, title: "A student reported a word", body: word, href: "/admin/khoj?view=reported" });
