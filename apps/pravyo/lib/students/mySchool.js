import connectDB from "@/lib/infrastructure/db";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { getEquivalentGradeValues } from "@/lib/academics/schoolGrades";
import { findPublishedReports } from "@/lib/exams/casPublished";
import { researchHome } from "@/lib/khoj/topics";
import { getStudentNotificationPayload } from "@/lib/notifications/studentNotifications";
import { dreamWords } from "@/lib/students/career";
import { buildOwnRecordsLookupForSession, buildStudentLookupForSession } from "@/lib/students/studentIdentity";
import { profileIdOf } from "@/lib/students/profileId";
import { hidePhones } from "@/lib/writing/hidePhones";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import "@/models/Teacher";
import "@/models/User";

const RESULTS_PATH = "/student/learning/cas";
const DAY = 24 * 60 * 60 * 1000;
const NEW_FOR_DAYS = 30;
const MOST_NEW = 6;

/** The student's own card beside the Wall. */
export async function wallCard(session) {
  await connectDB();
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select("name grade photoUrl publicProfile profileId").lean();
  if (!student) return null;
  // The first screen after signing in: from here on friends can find them by ID.
  await profileIdOf(student);
  const profile = student.publicProfile || {};
  return {
    name: student.name || "Student",
    photoUrl: student.photoUrl || "",
    headline: hidePhones(profile.headline) || student.grade || "",
    dreamLabel: dreamWords(student.grade).label,
    dream: hidePhones(profile.dreams?.[0]),
  };
}

/** What the school sent lately: its own notices and results, newest first. */
export function newFromSchool(notices = [], results = [], now = Date.now()) {
  return [
    ...notices
      // The bell also carries Praavyo's posts, other organisers' events and the
      // alert of each result, which stands here by itself.
      .filter((notice) => ["SCHOOL", "EVENT"].includes(notice.noticeType) && !notice.from)
      .map((notice) => ({ kind: notice.noticeType === "EVENT" ? "Event" : "Notice", title: notice.title, date: notice.publishedAt, href: notice.href })),
    ...results.map((card) => ({
      kind: "Result",
      title: card.snapshot?.examTitle || "New result",
      date: card.publishedAt,
      href: `${RESULTS_PATH}/${card._id}`,
    })),
  ]
    .filter(({ date }) => date && now - new Date(date).getTime() < NEW_FOR_DAYS * DAY)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, MOST_NEW);
}

/** What is not finished yet, the student's own turn first. `who`: YOU or SCHOOL. */
export function waitingWork({ writings = [], topics = [] }) {
  const answered = new Set(writings.map(({ topic }) => String(topic || "")));
  const pieces = (wanted) => writings.filter(({ status }) => wanted.includes(status));
  const inSight = (row) => row.showOnSchoolWall || row.isPublished || row.isMagazinePublished || row.isGlobalWallPublished;
  return [
    ...pieces(["REJECTED"]).filter((row) => !inSight(row)).map((row) => ({ who: "YOU", kind: "WRITING", title: row.title, text: "Your school sent it back to change", href: `/student/writing/${row._id}` })),
    ...topics.filter((topic) => topic.open && !answered.has(topic.id)).map((topic) => ({ who: "YOU", kind: "TOPIC", title: topic.title, text: "Research topic from your school", until: topic.lastDay, href: `/student/khoj/research/${topic.id}` })),
    ...pieces(["SUBMITTED", "APPROVED"]).filter((row) => !inSight(row)).map((row) => ({ who: "SCHOOL", kind: "WRITING", title: row.title, text: "Your school is reading it", href: "/student/writing" })),
  ];
}

/** The first tab of My School. One part that cannot load leaves the others standing. */
export async function schoolToday(session) {
  await connectDB();
  const student = await Student.findOne(buildStudentLookupForSession(session)).select("grade school").populate("school", "schoolName name").lean();
  if (!student?.school) throw new APIError("My School opens when a school connects you.", 403, "NO_SCHOOL");
  const school = student.school._id;
  const settled = await Promise.allSettled([
    SchoolShowcaseProfile.findOne({ school }).select("logoUrl").lean(),
    TeacherTeachingAssignment.find({ school, assignmentType: "CLASS_TEACHER", grade: { $in: getEquivalentGradeValues(student.grade) } }).select("teacher").populate("teacher", "name").lean(),
    getStudentNotificationPayload(session, 50),
    findPublishedReports(student._id, { limit: MOST_NEW }),
    researchHome(session),
    SchoolMagazineArticle.find({ authorStudent: student._id, school, isDeleted: { $ne: true }, status: { $ne: "DRAFT" } })
      .select("title status topic showOnSchoolWall isPublished isMagazinePublished isGlobalWallPublished").sort({ updatedAt: -1 }).limit(100).lean(),
  ]);
  const [profile, teachers, bell, results, research, writings] = settled.map((part) => {
    if (part.status === "rejected") console.error("My School: one part did not load", part.reason);
    return part.value;
  });
  // A grade with sections can have several: then no one name is right for everybody.
  const names = [...new Set((teachers || []).map(({ teacher }) => teacher?.name).filter(Boolean))];
  return {
    school: { name: student.school.schoolName || student.school.name || "My school", logoUrl: profile?.logoUrl || "" },
    grade: student.grade || "",
    classTeacher: names.length === 1 ? names[0] : "",
    fresh: newFromSchool(bell?.notifications, results),
    waiting: waitingWork({ writings, topics: research?.school }),
    missing: settled.some(({ status }) => status === "rejected"),
  };
}
