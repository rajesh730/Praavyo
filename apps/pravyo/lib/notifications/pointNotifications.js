import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import KhojWord from "@/models/KhojWord";
import Student from "@/models/Student";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import { ACTIVITIES, givesPoint } from "@/lib/points/points";
import { studentPoints } from "@/lib/points/studentPoints";
import { plural } from "@/lib/shared/plural";

/**
 * "Congratulations, keep going": the student hears of each point for a
 * published piece of writing or a saved old word (owner, 2026-12-28), in the
 * bell and on their devices. Once per piece and per word, for good: hiding,
 * editing or saving it again rings nobody. Best-effort, never throws.
 */
async function congratulate({ activity, studentId, entityId, what }) {
  try {
    const [student, { total }] = await Promise.all([
      Student.findOne({ _id: studentId, isDeleted: { $ne: true } }).select("name firstName school").lean(),
      studentPoints(studentId),
    ]);
    if (!student) return false;
    const { each } = ACTIVITIES.find(({ id }) => id === activity);
    const first = student.firstName || String(student.name || "").trim().split(/\s+/)[0];
    const created = await upsertNotifications([{
      targetRole: "STUDENT", recipientStudent: student._id, ...(student.school && { school: student.school }), category: "GENERAL", priority: "POSITIVE",
      title: `Congratulations${first ? `, ${first}` : ""}! 🎉`,
      message: `${what} You got ${plural(each, "point")} and now have ${total}. Keep going!`,
      href: "/student/journey/points", entityId: String(entityId), dedupeKey: `points:${activity}:${entityId}`, metadata: { kind: "points" },
    }]);
    if (created.length) publishRealtimeEvent("student-notifications", { kind: "points" });
    return created.length > 0;
  } catch (error) {
    console.error("[points] congratulation failed:", error.message);
    return false;
  }
}

/** Reads the piece again, so one hidden meanwhile is not announced. */
export async function congratulateWriting(articleId) {
  const article = await SchoolMagazineArticle.findById(articleId).select("title authorStudent status isPublished isDeleted").lean();
  if (!article?.authorStudent || !givesPoint(article)) return false;
  const title = article.title.length > 80 ? `${article.title.slice(0, 79).trimEnd()}…` : article.title;
  return congratulate({ activity: "writing", studentId: article.authorStudent, entityId: article._id, what: `“${title}” is published.` });
}

export async function congratulateWord(wordId) {
  const row = await KhojWord.findOne({ _id: String(wordId), removedAt: null }).select("word student").lean();
  if (!row) return false;
  return congratulate({ activity: "words", studentId: row.student, entityId: row._id, what: `Your old word “${row.word}” is saved.` });
}
