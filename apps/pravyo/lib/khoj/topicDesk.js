import mongoose from "mongoose";
import { getEquivalentGradeValues, resolveSchoolGrades } from "@/lib/academics/schoolGrades";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { checkTopic, isOpenTopic, RESEARCH_PATH } from "@/lib/khoj/topicRules";
import { notifyAdminsOfTopic } from "@/lib/notifications/adminNotifications";
import { notifyOrganizer } from "@/lib/notifications/organizerInbox";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import { publicWriting } from "@/lib/public/publicWritings";
import { nepalDay } from "@/lib/shared/nepalTime";
import { assertActiveOrganizer } from "@/lib/talent/organizerReviews";
import { classTeacherGrades, writingGradeFilter } from "@/lib/writing/freeWritingDesk";
import { deskState } from "@/lib/writing/readers";
import { getTeacherMagazineSchool } from "@/lib/writing/teacherMagazineDesk";
import KhojTopic from "@/models/KhojTopic";
import MediaAsset from "@/models/MediaAsset";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolConfig from "@/models/SchoolConfig";
import User from "@/models/User";

/** Giving research topics: a school, a class teacher (own grades), an organisation, Praavyo. */
const ORGANIZER_HREF = "/organizer/research";
const idOf = (value) => String(value?._id || value || "");

/** What this account gives topics as, and which topics it manages. */
async function deskOf(session) {
  const { id, role, name } = session.user;
  if (role === "SUPER_ADMIN") return { giver: "PRAAVYO", giverName: "Praavyo", school: null, mine: { giver: { $in: ["PRAAVYO", "ORGANIZER"] } } };
  if (role === "ORGANIZER") {
    assertActiveOrganizer(session);
    const account = await User.findById(id).select("organizationName name").lean();
    return { giver: "ORGANIZER", giverName: account?.organizationName || account?.name || name || "", school: null, mine: { giver: "ORGANIZER", givenBy: id } };
  }
  const school = role === "TEACHER" ? await getTeacherMagazineSchool(session) : id;
  const [account, config, own] = await Promise.all([
    User.findById(school).select("schoolName schoolConfig").lean(),
    role === "SCHOOL_ADMIN" ? SchoolConfig.findOne({ school }).select("grades gradesCustomized").lean() : null,
    role === "TEACHER" ? classTeacherGrades(id, school) : null,
  ]);
  if (own && !own.length) throw new APIError("Only class teachers give topics", 403, "NOT_CLASS_TEACHER");
  return {
    giver: "SCHOOL",
    giverName: account?.schoolName || "",
    school,
    grades: own || resolveSchoolGrades(account?.schoolConfig, config),
    ownGrades: own,
    mine: { giver: "SCHOOL", school, ...(own && { givenBy: id }) },
  };
}

/** Everything typed, checked; the picture must be this account's own upload. */
async function topicInput(body, desk, session, before = null) {
  const { value, error } = checkTopic(body);
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
  if (desk.grades) {
    if (value.grades.some((grade) => !desk.grades.includes(grade) && !before?.grades.includes(grade))) throw new APIError("Choose the grades again.", 400, "VALIDATION_ERROR");
    if (desk.ownGrades && !value.grades.length) throw new APIError("Choose your grade.", 400, "VALIDATION_ERROR");
  } else value.grades = [];
  if (value.lastDay && value.lastDay !== before?.lastDay && value.lastDay < nepalDay()) throw new APIError("The last day is already over.", 400, "VALIDATION_ERROR");

  const asset = idOf(body.cover?.asset || body.cover?.id);
  let cover = { asset: null, url: "", credit: "" };
  if (asset) {
    const kept = asset === idOf(before?.cover?.asset);
    const own = kept || (mongoose.isValidObjectId(asset) && (await MediaAsset.exists({ _id: asset, purpose: "KHOJ_IMAGE", uploadedBy: session.user.id, status: "READY" })));
    if (!own) throw new APIError("Choose the picture again.", 400, "VALIDATION_ERROR");
    cover = { asset, url: `/api/media/r2/${asset}`, credit: String(body.cover.credit || "").trim().slice(0, 160) };
  }
  return { ...value, cover };
}

const forDesk = (topic, added = 0) => ({
  id: idOf(topic), giver: topic.giver, giverName: topic.giverName, title: topic.title, question: topic.question, about: topic.about, findOut: topic.findOut,
  links: topic.links, cover: topic.cover?.url ? { id: idOf(topic.cover.asset), asset: idOf(topic.cover.asset), url: topic.cover.url, credit: topic.cover.credit || "" } : null,
  grades: topic.grades, lastDay: topic.lastDay, updatedAt: topic.updatedAt, status: topic.status, over: topic.status === "OPEN" && !isOpenTopic(topic, nepalDay()), returnReason: topic.returnReason, createdAt: topic.createdAt, added,
});

/** The writing for a topic that this account may read: a school its own students' (a teacher those of their grades), the others what is public. */
async function addedFor(desk) {
  if (!desk.school) return publicWriting();
  return {
    school: new mongoose.Types.ObjectId(idOf(desk.school)),
    isDeleted: { $ne: true },
    status: { $ne: "DRAFT" },
    ...(desk.ownGrades && { $and: [await writingGradeFilter(desk.school, desk.ownGrades)] }),
  };
}

export async function listTopics(session) {
  const desk = await deskOf(session);
  const topics = await KhojTopic.find({ ...desk.mine, isDeleted: { $ne: true } }).sort({ createdAt: -1 }).limit(200).lean();
  const counts = topics.length
    ? await SchoolMagazineArticle.aggregate([{ $match: { $and: [{ topic: { $in: topics.map(({ _id }) => _id) } }, await addedFor(desk)] } }, { $group: { _id: "$topic", count: { $sum: 1 } } }])
    : [];
  const added = new Map(counts.map(({ _id, count }) => [idOf(_id), count]));
  const first = { PENDING: 0 };
  return {
    grades: desk.grades || [],
    topics: topics.map((topic) => forDesk(topic, added.get(idOf(topic)) || 0)).sort((a, b) => (session.user.role === "SUPER_ADMIN" ? (first[a.status] ?? 1) - (first[b.status] ?? 1) : 0)),
  };
}

async function loadTopic(desk, id) {
  const topic = mongoose.isValidObjectId(id) ? await KhojTopic.findOne({ ...desk.mine, _id: id, isDeleted: { $ne: true } }) : null;
  if (!topic) throw new APIError("This topic is not here any more.", 404, "NOT_FOUND");
  return topic;
}

/** Who added research to a topic, with the text to read. */
export async function topicResearch(session, id) {
  const desk = await deskOf(session);
  const topic = await loadTopic(desk, id);
  const rows = await SchoolMagazineArticle.find({ $and: [{ topic: topic._id }, await addedFor(desk)] })
    .select("+sentBack").populate("authorStudent", "name grade").populate("school", "schoolName").sort({ submittedAt: -1, _id: -1 }).limit(200).lean();
  return rows.map((row) => {
    // While it is with the student, the school sees what was sent.
    const shown = row.status === "REJECTED" && row.sentBack?.content ? row.sentBack : row;
    return {
      id: idOf(row), title: shown.title, content: shown.content, tags: row.tags || [], coverImage: row.coverImage?.url ? row.coverImage : null, at: row.submittedAt || row.createdAt,
      name: row.authorStudent?.name || "Student", grade: row.authorGrade || row.authorStudent?.grade || "",
      schoolName: desk.school ? "" : row.authorSchoolNameSnapshot || row.school?.schoolName || "",
      state: !desk.school || row.submissionSource === "MAGAZINE" ? "" : deskState(row),
    };
  });
}

/** The school's students of these grades hear of a new topic. */
async function tellStudents(topic) {
  const { default: Student } = await import("@/models/Student");
  const grades = topic.grades.flatMap((grade) => getEquivalentGradeValues(grade));
  const students = await Student.find({ school: topic.school, status: "ACTIVE", isDeleted: { $ne: true }, ...(grades.length && { grade: { $in: grades } }) }).select("_id").lean();
  return upsertNotifications(students.map(({ _id }) => ({
    targetRole: "STUDENT", recipientStudent: _id, school: topic.school, category: "WRITING", priority: "INFO",
    title: "Your school gave a research topic", message: `${topic.title}: ${topic.question}`,
    href: `${RESEARCH_PATH}/${topic._id}`, entityId: idOf(topic), dedupeKey: `khoj-topic:${topic._id}:${_id}`, metadata: { kind: "khoj-topic" },
  })));
}

const quietly = (work) => runAfterResponse(() => work().catch((error) => console.error("[khoj topics] alert failed:", error.message)));
const askPraavyo = (topic) => quietly(async () => notifyAdminsOfTopic({ id: `${topic._id}-${Date.now()}`, title: topic.title, name: topic.giverName }));

export async function createTopic(session, body) {
  const desk = await deskOf(session);
  const value = await topicInput(body, desk, session);
  const waits = desk.giver === "ORGANIZER";
  const topic = await KhojTopic.create({ ...value, giver: desk.giver, giverName: desk.giverName, givenBy: session.user.id, school: desk.school, status: waits ? "PENDING" : "OPEN" });
  if (waits) askPraavyo(topic);
  if (desk.giver === "SCHOOL") quietly(() => tellStudents(topic));
  return waits ? "Sent to Praavyo. Students see it after Praavyo says yes." : "Students can see the topic now";
}

const tellOrganizer = (topic, title, message) =>
  quietly(() => notifyOrganizer({ organizerId: topic.givenBy, title, message, href: ORGANIZER_HREF, entityId: topic._id }));

export async function changeTopic(session, id, body) {
  const desk = await deskOf(session);
  const topic = await loadTopic(desk, id);
  const action = String(body?.action || "").toUpperCase();
  const praavyo = desk.giver === "PRAAVYO";

  if (action === "APPROVE" || action === "RETURN") {
    if (!praavyo || topic.status !== "PENDING") throw new APIError("This topic is not waiting for Praavyo.", 409, "CONFLICT");
    const reason = String(body.reason || "").trim().slice(0, 500);
    if (action === "RETURN" && !reason) throw new APIError("Write what should change.", 400, "VALIDATION_ERROR");
    // Only the text that was on the screen: the organisation may have changed it meanwhile.
    const updated = await KhojTopic.findOneAndUpdate(
      { _id: topic._id, status: "PENDING", updatedAt: new Date(body.updatedAt || 0) },
      { $set: action === "APPROVE" ? { status: "OPEN", returnReason: "" } : { status: "RETURNED", returnReason: reason } }
    );
    if (!updated) throw new APIError("The organisation changed this topic. Open it again.", 409, "CONFLICT");
    if (action === "APPROVE") tellOrganizer(topic, "Students can see your research topic", topic.title);
    else tellOrganizer(topic, "Praavyo sent your research topic back", `${topic.title}: ${reason}`);
    return action === "APPROVE" ? "Students can see the topic now" : "Sent back to the organisation";
  }
  if (action === "CLOSE" || action === "REOPEN") {
    const from = action === "CLOSE" ? "OPEN" : "CLOSED";
    if (topic.status !== from) throw new APIError("The topic has changed. Open it again.", 409, "CONFLICT");
    topic.status = action === "CLOSE" ? "CLOSED" : "OPEN";
    if (action === "REOPEN" && topic.lastDay && topic.lastDay < nepalDay()) topic.lastDay = "";
    await topic.save();
    return action === "CLOSE" ? "Closed. Everything students wrote stays." : "Students can add research again";
  }
  if (action !== "SAVE") throw new APIError("Unknown action", 400, "BAD_ACTION");
  if (praavyo && topic.giver !== "PRAAVYO") throw new APIError("Only the organisation changes its own topic. Send it back instead.", 403, "FORBIDDEN");
  topic.set(await topicInput(body, desk, session, topic.toObject()));
  // What Praavyo said yes to cannot become something else unseen.
  const waits = topic.giver === "ORGANIZER";
  if (waits) topic.set({ status: "PENDING", returnReason: "" });
  await topic.save();
  if (waits) askPraavyo(topic);
  return waits ? "Sent to Praavyo. Students see it after Praavyo says yes." : "Saved";
}

/** The topic goes away; the students' writing stays theirs. */
export async function deleteTopic(session, id) {
  const desk = await deskOf(session);
  const topic = await loadTopic(desk, id);
  topic.isDeleted = true;
  await topic.save();
  if (topic.giver === "ORGANIZER" && desk.giver === "PRAAVYO") tellOrganizer(topic, "Praavyo removed your research topic", topic.title);
}
