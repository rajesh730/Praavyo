import mongoose from "mongoose";
import { getEquivalentGradeValues } from "@/lib/academics/schoolGrades";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { isOpenTopic } from "@/lib/khoj/topicRules";
import { publicWriting } from "@/lib/public/publicWritings";
import { nepalDay } from "@/lib/shared/nepalTime";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import { forReaders } from "@/lib/writing/hidePhones";
import { stripWritingMarkup } from "@/lib/writing/writingMarkup";
import KhojTopic from "@/models/KhojTopic";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import User from "@/models/User";

/** Research topics as a student sees them, and the writing added to them. */
const MOST = 60;
const LIVE = { isDeleted: { $ne: true }, status: { $in: ["OPEN", "CLOSED"] } };
const idOf = (value) => String(value?._id || value || "");

export async function researcher(session) {
  const student = await Student.findOne(buildEventStudentLookupForSession(session)).select("_id school name grade").lean();
  if (!student) throw new APIError("Khoj is for students who are in school now.", 403, "NOT_ELIGIBLE");
  return student;
}

/** The writing this student may read: their school's wall, and what is for everyone. */
export async function readableBy(student) {
  const everyone = await publicWriting();
  if (!student.school) return everyone;
  return {
    isDeleted: { $ne: true },
    $or: [{ school: student.school, status: { $in: ["SUBMITTED", "APPROVED"] }, showOnSchoolWall: true, submissionSource: { $ne: "MAGAZINE" } }, everyone],
  };
}

/** The topics given to this student. Those started by students depend on their first piece. */
const givenTo = (student) => {
  const forGrade = { $or: [{ grades: { $size: 0 } }, { grades: { $in: getEquivalentGradeValues(student.grade) } }] };
  const givers = [{ giver: { $in: ["PRAAVYO", "ORGANIZER"] } }];
  if (student.school) givers.push({ giver: "SCHOOL", school: student.school });
  return { ...LIVE, $and: [{ $or: givers }, forGrade] };
};

/** Logos of the schools and organisations behind these topics. */
async function logosOf(topics) {
  const schools = topics.filter(({ giver }) => giver === "SCHOOL").map(({ school }) => school);
  const organisers = topics.filter(({ giver }) => giver === "ORGANIZER").map(({ givenBy }) => givenBy);
  const [profiles, accounts] = await Promise.all([
    schools.length ? SchoolShowcaseProfile.find({ school: { $in: schools } }).select("school logoUrl").lean() : [],
    organisers.length ? User.find({ _id: { $in: organisers } }).select("organizationLogoUrl").lean() : [],
  ]);
  return new Map([...profiles.map((row) => [idOf(row.school), row.logoUrl]), ...accounts.map((row) => [idOf(row), row.organizationLogoUrl])]);
}

const firstLines = (written, most) => stripWritingMarkup(written?.content || "").replace(/\s+/g, " ").trim().slice(0, most);

function forStudent(topic, { logos, counts, today }) {
  const first = topic.giver === "STUDENT" ? forReaders(topic.firstWriting) : null;
  return {
    id: idOf(topic),
    giver: topic.giver,
    giverName: topic.giver === "STUDENT" ? first.authorStudent?.name || "A student" : topic.giver === "PRAAVYO" ? "Praavyo" : topic.giverName,
    giverGrade: first ? first.authorGrade || first.authorStudent?.grade || "" : "",
    logoUrl: logos.get(idOf(topic.giver === "SCHOOL" ? topic.school : topic.givenBy)) || "",
    title: first ? first.title : topic.title,
    question: first ? firstLines(first, 160) : topic.question,
    cover: first ? { url: first.coverImage?.url || "", credit: "" } : { url: topic.cover?.url || "", credit: topic.cover?.credit || "" },
    lastDay: topic.lastDay || "",
    open: isOpenTopic(topic, today),
    added: counts.get(idOf(topic)) || 0,
  };
}

async function countAdded(ids, readable) {
  if (!ids.length) return new Map();
  const rows = await SchoolMagazineArticle.aggregate([{ $match: { $and: [{ topic: { $in: ids } }, readable] } }, { $group: { _id: "$topic", count: { $sum: 1 } } }]);
  return new Map(rows.map(({ _id, count }) => [String(_id), count]));
}

const FIRST = { path: "firstWriting", select: "title content coverImage authorStudent authorGrade", populate: { path: "authorStudent", select: "name grade" } };

/** Student-started topics whose first piece this student can read. */
async function startedByStudents(readable, only = {}) {
  const candidates = await KhojTopic.find({ ...LIVE, ...only, giver: "STUDENT" }).sort({ createdAt: -1 }).limit(only._id ? 1 : 300).select("firstWriting").lean();
  const shown = candidates.length ? await SchoolMagazineArticle.find({ $and: [{ _id: { $in: candidates.map(({ firstWriting }) => firstWriting) } }, readable] }).distinct("_id") : [];
  if (!shown.length) return [];
  return KhojTopic.find({ ...LIVE, giver: "STUDENT", firstWriting: { $in: shown } }).sort({ createdAt: -1 }).limit(MOST).populate(FIRST).lean();
}

export async function researchHome(session) {
  const student = await researcher(session);
  const readable = await readableBy(student);
  const [given, started] = await Promise.all([
    KhojTopic.find(givenTo(student)).sort({ createdAt: -1 }).limit(MOST).lean(),
    startedByStudents(readable),
  ]);
  const all = [...given, ...started];
  const [logos, counts] = await Promise.all([logosOf(given), countAdded(all.map(({ _id }) => _id), readable)]);
  const show = (topic) => forStudent(topic, { logos, counts, today: nepalDay() });
  // What can still be answered comes first.
  const openFirst = (rows) => rows.map(show).sort((a, b) => Number(b.open) - Number(a.open));
  return {
    school: openFirst(given.filter(({ giver }) => giver === "SCHOOL")),
    everyone: openFirst(given.filter(({ giver }) => giver !== "SCHOOL")),
    students: started.map(show),
  };
}

/** The topic, if this student may see it. */
async function findTopic(id, student, readable) {
  if (!mongoose.isValidObjectId(id)) return null;
  const given = await KhojTopic.findOne({ ...givenTo(student), _id: id }).lean();
  return given || (await startedByStudents(readable, { _id: id }))[0] || null;
}

const gone = () => new APIError("This topic is not here any more.", 404, "NOT_FOUND");

export async function topicPage(session, id) {
  const student = await researcher(session);
  const readable = await readableBy(student);
  const topic = await findTopic(id, student, readable);
  if (!topic) throw gone();
  const [logos, counts, rows, mine] = await Promise.all([
    logosOf([topic]),
    countAdded([topic._id], readable),
    SchoolMagazineArticle.find({ $and: [{ topic: topic._id }, readable] })
      .select("title content coverImage tags publishedAt submittedAt updatedAt authorGrade authorSchoolNameSnapshot authorStudent school")
      .populate("authorStudent", "name grade").populate("school", "schoolName")
      .sort({ submittedAt: -1, _id: -1 }).limit(100).lean(),
    SchoolMagazineArticle.findOne({ topic: topic._id, authorStudent: student._id, isDeleted: { $ne: true } }).sort({ updatedAt: -1 }).select("title status").lean(),
  ]);
  const first = idOf(topic.firstWriting);
  return {
    topic: { ...forStudent(topic, { logos, counts, today: nepalDay() }), about: topic.about || "", findOut: topic.findOut || [], links: topic.links || [] },
    mine: mine && { id: idOf(mine), title: mine.title, status: mine.status },
    research: rows
      .sort((a, b) => Number(idOf(b) === first) - Number(idOf(a) === first))
      .map(forReaders)
      .map((row) => ({
        id: idOf(row),
        title: row.title,
        content: firstLines(row, 260),
        coverImage: row.coverImage?.url ? { url: row.coverImage.url, altText: row.coverImage.altText || "" } : null,
        tags: row.tags || [],
        publishedAt: row.publishedAt || row.submittedAt || row.updatedAt,
        authorGrade: row.authorGrade || "",
        authorStudent: { name: row.authorStudent?.name || "Student", grade: row.authorStudent?.grade || "" },
        schoolName: row.school && idOf(row.school) !== idOf(student.school) ? row.authorSchoolNameSnapshot || row.school.schoolName || "" : "",
      })),
  };
}

/** For the Write page: the topic a new piece is about, or null. */
export async function topicToWrite(session, id) {
  const student = await researcher(session);
  const topic = await findTopic(id, student, await readableBy(student));
  if (!topic || !isOpenTopic(topic, nepalDay())) return null;
  return { id: idOf(topic), title: topic.giver === "STUDENT" ? topic.firstWriting.title : topic.title, question: topic.giver === "STUDENT" ? "" : topic.question };
}

/** The topic id for a new piece. "new": the piece itself starts a topic (see startTopic). */
export async function topicForNewPiece(student, wanted) {
  const value = String(wanted || "");
  if (!value) return null;
  if (value === "new") return new mongoose.Types.ObjectId();
  const topic = await findTopic(value, student, await readableBy(student));
  if (!topic) throw gone();
  if (!isOpenTopic(topic, nepalDay())) throw new APIError("This topic is closed. Save your text, and share it as your own writing.", 409, "CLOSED");
  return topic._id;
}

/** A student's own piece becomes a topic that others can add to. */
export const startTopic = ({ topicId, article, student }) =>
  KhojTopic.create({ _id: topicId, giver: "STUDENT", givenBy: student._id, giverName: student.name || "", school: student.school || null, title: article.title, firstWriting: article._id });

