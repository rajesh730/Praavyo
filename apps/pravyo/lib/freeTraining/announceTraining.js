import { FREE_TRAINING, FREE_TRAINING_PATH, phaseAt, trainingPath } from "@/lib/freeTraining/training";
import { createParentNotificationsForTargets } from "@/lib/notifications/parentNotifications";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import { parentLanguage } from "@/lib/parents/parentI18n";
import Student from "@/models/Student";
import User from "@/models/User";
import Parent from "@pravyo/db/models/Parent";
import ParentStudentLink from "@pravyo/db/models/ParentStudentLink";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";

const NOTICES = {
  SOON: {
    en: { title: "Free UI/UX training: get ready!", message: "Free UI/UX training for every Praavyo student. Registration opens Friday, 1 January at 10:00. Only 30 seats." },
    ne: { title: "निःशुल्क UI/UX तालिम: तयार हुनुहोस्!", message: "Praavyo का सबै विद्यार्थीलाई निःशुल्क UI/UX तालिम। दर्ता शुक्रबार, जनवरी १, बिहान १० बजे खुल्छ। जम्मा ३० सिट।" },
  },
  OPEN: {
    en: { title: "Free UI/UX training: registration is open!", message: "Students up to Grade 12 can take a free seat now. Only 30 seats. Registration ends on Sunday night, 3 January." },
    ne: { title: "निःशुल्क UI/UX तालिम: दर्ता खुल्यो!", message: "कक्षा १२ सम्मका विद्यार्थीले अहिले नै निःशुल्क सिट लिन सक्छन्। जम्मा ३० सिट। दर्ता आइतबार, जनवरी ३ राति बन्द हुन्छ।" },
  },
};

/**
 * "Get ready", then "It's open", in the bell of every student, teacher, school
 * and parent (owner, 2026-12-28). The day decides which. Running it again
 * reaches only whoever was missed. Each one needs the owner's yes.
 */
export async function announceTrainingInApp(now = Date.now()) {
  const phase = phaseAt(now);
  const NOTICE = NOTICES[phase];
  if (!NOTICE) throw new Error("Registration is over: there is nothing to announce.");
  const dedupe = (role, id) => `free-training:${FREE_TRAINING.id}:${phase.toLowerCase()}:${role}:${id}`;
  const [students, memberships, schools, parents] = await Promise.all([
    Student.find({ status: { $in: ["ACTIVE", "INDEPENDENT"] }, isDeleted: { $ne: true } }).select("_id school").lean(),
    TeacherMembership.find({ status: "ACTIVE" }).select("teacher school").lean(),
    User.find({ role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] } }).select("_id").lean(),
    Parent.find({ status: "ACTIVE", accessState: "ACTIVATED", isDeleted: { $ne: true } }).select("_id preferences").lean(),
  ]);
  const row = (targetRole, recipient, id, school) => ({
    targetRole, ...recipient, ...(school && { school }), category: "TRAINING", priority: "INFO", ...NOTICE.en,
    href: FREE_TRAINING_PATH, entityId: FREE_TRAINING.id, dedupeKey: dedupe(targetRole, id), metadata: { kind: "free-training" },
  });
  // A teacher of two schools hears it once.
  const teachers = [...new Map(memberships.map((one) => [String(one.teacher), one])).values()];
  const created = await upsertNotifications([
    ...students.map(({ _id, school }) => row("STUDENT", { recipientStudent: _id }, _id, school)),
    ...teachers.map(({ teacher, school }) => row("TEACHER", { recipientTeacher: teacher }, teacher, school)),
    ...schools.map(({ _id }) => row("SCHOOL_ADMIN", { recipientUser: _id }, _id, _id)),
  ]);

  const current = new Set(students.map(({ _id }) => String(_id)));
  const links = await ParentStudentLink.find({ parent: { $in: parents.map(({ _id }) => _id) }, status: "ACTIVE" }).select("parent student").lean();
  const childOf = new Map(links.filter(({ student }) => current.has(String(student))).map(({ parent, student }) => [String(parent), student]));
  const targets = parents.filter(({ _id }) => childOf.has(String(_id))).map(({ _id, preferences }) => {
    const language = parentLanguage(preferences);
    const { title, message } = NOTICE[language];
    return { parentId: _id, studentId: childOf.get(String(_id)), title, body: message, href: trainingPath(language) };
  });
  const toParents = await createParentNotificationsForTargets({ targets, type: "TRAINING", entityId: FREE_TRAINING.id, dedupeKey: dedupe("PARENT", "all"), metadata: { kind: "free-training" } });
  const count = (role) => created.filter(({ targetRole }) => targetRole === role).length;
  return { students: count("STUDENT"), teachers: count("TEACHER"), schools: count("SCHOOL_ADMIN"), parents: toParents.sent, parentsWithAccess: parents.length };
}
