import { randomBytes } from "node:crypto";
import connectDB from "@/lib/infrastructure/db";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { afterRemoval, CAMP, checkWord, LEVELS, levelOf, nepalMoment, POINTS, REASONS, RULE, STUDENT_KHOJ_PATH } from "@/lib/khoj/khoj";
import { PHOTO_POINTS } from "@/lib/points/points";
import { NEPAL_DISTRICTS } from "@/lib/location/nepalLocations";
import { notifyAdminsOfKhojReport, notifyAdminsOfKhojWord } from "@/lib/notifications/adminNotifications";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import KhojCamp from "@/models/KhojCamp";
import KhojMember from "@/models/KhojMember";
import KhojWord from "@/models/KhojWord";
import Student from "@/models/Student";
import "@/models/User";

export const PAGE = 20;
const SHOWN = { camp: CAMP, removedAt: null };
const districtNames = NEPAL_DISTRICTS.map((district) => district.name || district);
const firstNameOf = (student) => (!student || student.isDeleted ? "A student" : student.firstName || String(student.name || "").split(" ")[0] || "A student");

export async function khojStudent(session) {
  return Student.findOne(buildEventStudentLookupForSession(session)).select("_id name firstName grade").lean();
}

async function needStudent(session) {
  const student = await khojStudent(session);
  if (!student) throw new APIError("Khoj is for students who are in school now.", 403, "NOT_ELIGIBLE");
  return student;
}

/** The student's own numbers: counted from the words, so a removed word takes its points with it. */
export async function myKhoj(studentId) {
  const [count, member, latest] = await Promise.all([
    KhojWord.countDocuments({ ...SHOWN, student: studentId }),
    KhojMember.findById(studentId).lean(),
    KhojWord.findOne({ camp: CAMP, student: studentId }).sort({ createdAt: -1 }).select("district").lean(),
  ]);
  const paused = member?.pausedUntil && new Date(member.pausedUntil) > new Date() ? nepalMoment(new Date(member.pausedUntil)) : "";
  return {
    words: count,
    points: count * POINTS,
    level: levelOf(count)?.name || "",
    pausedUntil: paused,
    district: latest?.district || "",
    certificates: (member?.certificates || []).filter(({ words }) => count >= words).map(({ words, code }) => ({ words, code })),
  };
}

/** The feed, newest first. Readers get a first name, grade and district, nothing more. */
export async function khojFeed({ page = 1, studentId = null, mine = false } = {}) {
  const filter = mine ? { ...SHOWN, student: studentId } : SHOWN;
  const [camp, rows, words, students, districts, me] = await Promise.all([
    KhojCamp.findById(CAMP).lean(),
    KhojWord.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE + 1).populate("student", "firstName name grade isDeleted").lean(),
    KhojWord.countDocuments(SHOWN),
    KhojWord.distinct("student", SHOWN),
    KhojWord.distinct("district", SHOWN),
    studentId ? myKhoj(studentId) : null,
  ]);
  const list = rows.slice(0, PAGE);
  const known = await KhojWord.aggregate([{ $match: { ...SHOWN, key: { $in: list.map(({ key }) => key) } } }, { $group: { _id: "$key", count: { $sum: 1 } } }]);
  const knownBy = new Map(known.map(({ _id, count }) => [_id, count]));
  return {
    on: Boolean(camp?.on),
    started: Boolean(camp?.startedAt),
    totals: { words, students: students.length, districts: districts.length },
    me,
    more: rows.length > PAGE,
    list: list.map((row) => ({
      id: row._id,
      word: row.word,
      meaning: row.meaning,
      toldBy: row.toldBy,
      district: row.district,
      name: firstNameOf(row.student),
      grade: row.student?.isDeleted ? "" : row.student?.grade || "",
      at: row.createdAt,
      knownBy: knownBy.get(row.key) || 1,
      isMine: Boolean(studentId) && String(row.student?._id) === String(studentId),
    })),
  };
}

/** For the card on the Wall and the home page: null while the camp is closed. */
export async function khojCard() {
  await connectDB();
  if (!(await KhojCamp.findById(CAMP).lean())?.on) return null;
  const [words, latest] = await Promise.all([KhojWord.countDocuments(SHOWN), KhojWord.findOne(SHOWN).sort({ createdAt: -1 }).select("word").lean()]);
  return { words, latest: latest?.word || "" };
}

export async function addWord(session, input, now = Date.now()) {
  const student = await needStudent(session);
  const [camp, member] = await Promise.all([KhojCamp.findById(CAMP).lean(), KhojMember.findById(student._id).lean()]);
  if (!camp?.on) throw new APIError("The camp is closed now.", 409, "CLOSED");
  if (member?.pausedUntil && new Date(member.pausedUntil).getTime() > now) {
    throw new APIError(`You can post again at ${nepalMoment(new Date(member.pausedUntil), now)}. Your saved words and points are safe.`, 403, "PAUSED");
  }
  const { value, error } = checkWord(input, districtNames);
  if (error) throw new APIError(error, 400, "BAD_WORD");
  const _id = `${CAMP}:${student._id}:${value.key}`;
  try {
    await KhojWord.create({ _id, camp: CAMP, student: student._id, ...value });
  } catch (reason) {
    if (reason?.code !== 11000) throw reason;
    const old = await KhojWord.findById(_id).select("removedAt").lean();
    throw new APIError(old?.removedAt ? "This word was removed by Praavyo. Try another one." : "You have saved this word already.", 409, "ALREADY_SAVED");
  }
  const count = await KhojWord.countDocuments({ ...SHOWN, student: student._id });
  return { student, word: { id: _id, ...value }, words: count, reached: LEVELS.find(({ words }) => words === count)?.name || "" };
}

/** Praavyo hears of every single word (owner, 2026-12-28). */
export const alertPraavyo = ({ student, word }) => notifyAdminsOfKhojWord({ id: word.id, name: firstNameOf(student), grade: student.grade, word: word.word, meaning: word.meaning });

/** A student takes back their own word, a spelling mistake for example. It is no removal by Praavyo. */
export async function deleteOwnWord(session, id) {
  const student = await needStudent(session);
  const { deletedCount } = await KhojWord.deleteOne({ _id: String(id), student: student._id, removedAt: null });
  if (!deletedCount) throw new APIError("This word is not here any more.", 404, "NOT_FOUND");
}

export async function reportWord(session, id) {
  const student = await needStudent(session);
  const before = await KhojWord.findOneAndUpdate({ _id: String(id), ...SHOWN, student: { $ne: student._id } }, { $addToSet: { reports: student._id } }).lean();
  if (!before) throw new APIError("This word is not here any more.", 404, "NOT_FOUND");
  return before.reports?.length ? null : { id: before._id, word: before.word };
}
export const alertReport = (word) => notifyAdminsOfKhojReport(word);

// ------------------------------------------------------------- certificates

/** The certificate of a level, once the words are there. Asked for again, it is the same one. */
export async function getCertificate(session, words) {
  const student = await needStudent(session);
  const level = LEVELS.find((one) => one.certificate && one.words === Number(words));
  const count = level ? await KhojWord.countDocuments({ ...SHOWN, student: student._id }) : 0;
  if (!level || count < level.words) throw new APIError("Save more words to get this certificate.", 409, "NOT_YET");
  await KhojMember.updateOne({ _id: student._id }, { $setOnInsert: { removals: 0 } }, { upsert: true });
  await KhojMember.updateOne(
    { _id: student._id, "certificates.words": { $ne: level.words } },
    { $push: { certificates: { words: level.words, code: `KHOJ-${randomBytes(5).toString("hex").toUpperCase()}`, name: student.name, issuedAt: new Date() } } }
  );
  const member = await KhojMember.findById(student._id).lean();
  return { code: member.certificates.find((one) => one.words === level.words).code };
}

/** A certificate by its code, while the words behind it still stand. */
export async function findCertificate(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!/^KHOJ-[0-9A-F]{10}$/.test(code)) return null;
  const member = await KhojMember.findOne({ "certificates.code": code }).lean();
  const certificate = member?.certificates.find((one) => one.code === code);
  if (!certificate || (await KhojWord.countDocuments({ ...SHOWN, student: member._id })) < certificate.words) return null;
  return { code, words: certificate.words, level: levelOf(certificate.words).name, name: certificate.name, issuedAt: certificate.issuedAt };
}

// ------------------------------------------------------------- Praavyo

export async function adminKhoj({ view = "new", page = 1 } = {}) {
  const filter = { new: SHOWN, reported: { ...SHOWN, "reports.0": { $exists: true } }, removed: { camp: CAMP, removedAt: { $ne: null } } }[view] || SHOWN;
  const sort = view === "removed" ? { removedAt: -1 } : { createdAt: -1 };
  const [camp, rows, words, reported, removed, paused] = await Promise.all([
    KhojCamp.findById(CAMP).lean(),
    KhojWord.find(filter).sort(sort).skip((page - 1) * PAGE).limit(PAGE + 1).populate({ path: "student", select: "name grade school", populate: { path: "school", select: "schoolName" } }).lean(),
    KhojWord.countDocuments(SHOWN),
    KhojWord.countDocuments({ ...SHOWN, "reports.0": { $exists: true } }),
    KhojWord.countDocuments({ camp: CAMP, removedAt: { $ne: null } }),
    KhojMember.find({ pausedUntil: { $gt: new Date() } }).lean(),
  ]);
  const names = new Map((await Student.find({ _id: { $in: paused.map(({ _id }) => _id) } }).select("name").lean()).map(({ _id, name }) => [String(_id), name]));
  return {
    on: Boolean(camp?.on),
    started: Boolean(camp?.startedAt),
    counts: { new: words, reported, removed },
    paused: paused.map(({ _id, pausedUntil }) => ({ id: String(_id), name: names.get(String(_id)) || "Student", until: nepalMoment(new Date(pausedUntil)) })),
    more: rows.length > PAGE,
    list: rows.slice(0, PAGE).map((row) => ({
      id: row._id, word: row.word, meaning: row.meaning, toldBy: row.toldBy, district: row.district, at: row.createdAt,
      name: row.student?.name || "Student", grade: row.student?.grade || "", school: row.student?.school?.schoolName || "",
      reports: row.reports?.length || 0, reason: row.removedReason,
    })),
  };
}

/** Starts or stops the camp. True the very first time: then every student is told. */
export async function switchCamp(on) {
  const before = await KhojCamp.findById(CAMP).lean();
  await KhojCamp.updateOne({ _id: CAMP }, { $set: { on: Boolean(on), ...(on && !before?.startedAt && { startedAt: new Date() }) } }, { upsert: true });
  return Boolean(on) && !before?.startedAt;
}

/** The first notice, with the rule in it, to every student with or without a school. */
export async function tellStudents() {
  const students = await Student.find({ status: { $in: ["ACTIVE", "INDEPENDENT"] }, isDeleted: { $ne: true } }).select("_id school").lean();
  return (await upsertNotifications(students.map(({ _id, school }) => ({
    targetRole: "STUDENT", recipientStudent: _id, ...(school && { school }), category: "GENERAL", priority: "INFO",
    title: "Praavyo Khoj has started!",
    message: `Ask your grandparents for an old word and save it for Nepal. Every word gives you ${POINTS} points, and ${PHOTO_POINTS} points open your profile picture. ${RULE}`,
    href: STUDENT_KHOJ_PATH, entityId: CAMP, dedupeKey: `khoj:${CAMP}:started:${_id}`, metadata: { kind: "khoj" },
  })))).length;
}

export async function removeWord(id, reason, now = Date.now()) {
  if (!REASONS.includes(reason)) throw new APIError("Choose a reason.", 400, "BAD_REASON");
  const row = await KhojWord.findOneAndUpdate({ _id: String(id), removedAt: null }, { $set: { removedAt: new Date(now), removedReason: reason } }).lean();
  if (!row) throw new APIError("This word is already removed.", 409, "ALREADY_REMOVED");
  const change = afterRemoval(await KhojMember.findById(row.student).lean(), now);
  await KhojMember.updateOne({ _id: row.student }, { $set: change }, { upsert: true });
  const isPaused = change.pausedUntil && change.pausedUntil.getTime() > now;
  const student = await Student.findById(row.student).select("school").lean();
  await upsertNotifications([{
    targetRole: "STUDENT", recipientStudent: row.student, ...(student?.school && { school: student.school }), category: "GENERAL", priority: "INFO",
    title: `Your word “${row.word}” was removed`,
    message: `${reason}. ${isPaused ? `You can post again at ${nepalMoment(change.pausedUntil, now)}. Your other words and points are safe.` : "You can add another word any time."}`,
    href: STUDENT_KHOJ_PATH, entityId: CAMP, dedupeKey: `khoj:removed:${row._id}:${now}`, metadata: { kind: "khoj" },
  }]);
}

/** Removed by mistake: the word is back, and it no longer counts against the student. */
export async function restoreWord(id) {
  const row = await KhojWord.findOneAndUpdate({ _id: String(id), removedAt: { $ne: null } }, { $set: { removedAt: null, removedReason: "", reports: [] } }).lean();
  if (!row) throw new APIError("This word is not removed.", 409, "NOT_REMOVED");
  await KhojMember.updateOne({ _id: row.student, removals: { $gt: 0 } }, { $inc: { removals: -1 }, $set: { pausedUntil: null } });
}

export const keepWord = (id) => KhojWord.updateOne({ _id: String(id) }, { $set: { reports: [] } });
export const endPause = (id) => KhojMember.updateOne({ _id: String(id) }, { $set: { pausedUntil: null } });
