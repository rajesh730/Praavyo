import { APIError } from "@/lib/infrastructure/apiResponse";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { notifyAdminsOfReportedComment } from "@/lib/notifications/adminNotifications";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import { publicWriting } from "@/lib/public/publicWritings";
import { MAX_COMMENTS, READY_SENTENCES, REPORT_REASONS, checkOwnWords, mayUseOwnWords } from "@/lib/writing/kindWords";
import { readerOf, writingFor } from "@/lib/writing/readable";
import { readersNow } from "@/lib/writing/readers";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import WritingComment from "@/models/WritingComment";
import WritingReaction from "@/models/WritingReaction";
import "@/models/Teacher";

const DAY = 24 * 60 * 60 * 1000;
/** A shared piece stands on the Wall again for this long. */
const SHARED_DAYS = 14;

const firstName = (name) => String(name || "").trim().split(/\s+/)[0];
const personOf = (row) => row.student || row.teacher;
const isMine = (row, reader) => String((reader.role === "TEACHER" ? row.teacher : row.student)?._id || (reader.role === "TEACHER" ? row.teacher : row.student) || "") === reader.id;
const PEOPLE = [{ path: "student", select: "name grade isDeleted" }, { path: "teacher", select: "name isDeleted" }];
const keyOf = (writing, reader) => `${writing._id}:${reader.role}:${reader.id}`;
const ownField = (reader) => (reader.role === "TEACHER" ? { teacher: reader.id } : { student: reader.id });

/** One row for each person who is still on Praavyo. */
function stillHere(rows) {
  const seen = new Set();
  return rows.filter((row) => {
    const person = personOf(row);
    if (!person || person.isDeleted || seen.has(String(person._id))) return false;
    seen.add(String(person._id));
    return true;
  });
}

/** Who likes it and how many, the same for every reader: { liked, names, likes }. */
function likesFor(rows, reader) {
  const people = stillHere(rows);
  const others = people.filter((row) => !isMine(row, reader));
  return { liked: people.length > others.length, names: others.slice(0, 2).map((row) => firstName(personOf(row).name)), likes: people.length };
}

/** The likes of every piece on the Wall, asked for once. */
export async function likesOfMany(writings, reader) {
  const rows = await WritingReaction.find({ writing: { $in: writings.map(({ _id }) => _id) }, likedAt: { $ne: null } }).sort({ likedAt: -1 }).populate(PEOPLE).lean();
  const byWriting = Map.groupBy ? Map.groupBy(rows, ({ writing }) => String(writing)) : rows.reduce((map, row) => map.set(String(row.writing), [...(map.get(String(row.writing)) || []), row]), new Map());
  return new Map(writings.map((writing) => [String(writing._id), likesFor(byWriting.get(String(writing._id)) || [], reader)]));
}

/** What classmates shared on this school's Wall: writing id → { by, at }, and the pieces that are not from this school. */
export async function sharedOnWall(school, ownIds = []) {
  const rows = await WritingReaction.find({ sharedIn: school, sharedAt: { $gt: new Date(Date.now() - SHARED_DAYS * DAY) } }).sort({ sharedAt: -1 }).limit(60).populate(PEOPLE).lean();
  const shares = new Map();
  for (const row of rows) {
    const person = personOf(row);
    if (person && !person.isDeleted && !shares.has(String(row.writing))) shares.set(String(row.writing), { by: person.name, at: row.sharedAt });
  }
  const own = new Set(ownIds.map(String));
  const wanted = [...shares.keys()].filter((id) => !own.has(id));
  const fromOthers = wanted.length
    ? await SchoolMagazineArticle.find({ $and: [await publicWriting(), { _id: { $in: wanted } }] }).populate("authorStudent", "name grade").populate("school", "schoolName").lean()
    : [];
  return { shares, fromOthers: fromOthers.filter((row) => String(row.school?._id || "") !== String(school)) };
}

const commentFor = (row, reader) => {
  const person = personOf(row);
  return {
    id: String(row._id),
    name: person.name,
    about: row.teacher ? "Teacher" : person.grade || "",
    text: row.text,
    mine: isMine(row, reader),
    at: row.createdAt,
    shown: row.status === "SHOWN",
  };
};

/** Everything under one piece, for this reader. How many read it goes to the writer alone. */
export async function socialOf(session, id) {
  const reader = await readerOf(session);
  const writing = await writingFor(reader, id);
  const writer = reader.role === "STUDENT" && String(writing.authorStudent?._id) === reader.id;
  if (!writer) {
    await WritingReaction.updateOne({ _id: keyOf(writing, reader) }, { $setOnInsert: { writing: writing._id, ...ownField(reader), openedAt: new Date() } }, { upsert: true });
  }
  const [reactions, rows] = await Promise.all([
    WritingReaction.find({ writing: writing._id }).sort({ likedAt: -1 }).populate(PEOPLE).lean(),
    WritingComment.find({ writing: writing._id, status: { $ne: "REMOVED" } }).sort({ createdAt: 1 }).limit(300).populate(PEOPLE).lean(),
  ]);
  const comments = rows.filter((row) => personOf(row) && !personOf(row).isDeleted);
  const liked = reactions.filter((row) => row.likedAt);
  const everyone = readersNow(writing) === "EVERYONE" || (!writing.school && writing.status === "APPROVED");
  return {
    id: String(writing._id),
    title: writing.title,
    writerName: firstName(writing.authorStudent?.name) || "The writer",
    writer,
    ...likesFor(liked, reader),
    everyone,
    shared: reactions.some((row) => isMine(row, reader) && row.sharedAt),
    canShareOnWall: !writer && reader.role === "STUDENT" && Boolean(reader.school),
    commentsOff: Boolean(writing.commentsOff),
    canComment: !writer && !writing.commentsOff && comments.filter((row) => isMine(row, reader)).length < MAX_COMMENTS,
    ownWords: mayUseOwnWords(reader, writing.school),
    // Own words that others cannot see are told to their sender in one way
    // only, whatever became of them.
    comments: writing.commentsOff && !writer ? [] : comments.filter((row) => row.status === "SHOWN" || (!writer && isMine(row, reader))).map((row) => commentFor(row, reader)),
    ...(writer && {
      waiting: comments.filter(({ status }) => status === "WAITING").map((row) => commentFor(row, reader)),
      readers: stillHere(reactions).length,
    }),
  };
}

async function tellWriter(writing, { key, title, message }) {
  try {
    const student = await Student.findOne({ _id: writing.authorStudent?._id, isDeleted: { $ne: true } }).select("school").lean();
    if (!student) return;
    const created = await upsertNotifications([{
      targetRole: "STUDENT", recipientStudent: student._id, ...(student.school && { school: student.school }), category: "GENERAL", priority: "POSITIVE",
      title, message, href: `/student/writing/${writing._id}/readers`, entityId: String(writing._id), dedupeKey: key, metadata: { kind: "writing-social" },
    }]);
    if (created.length) publishRealtimeEvent("student-notifications", { kind: "writing-social" });
  } catch (error) {
    console.error("[writing social] the writer was not told:", error.message);
  }
}

async function tellChecker(writing, comment) {
  try {
    if (!writing.school) return await notifyAdminsOfReportedComment({ id: comment._id, title: writing.title });
    await upsertNotifications([{
      targetRole: "SCHOOL_ADMIN", recipientUser: writing.school, school: writing.school, category: "MAGAZINE", priority: "ACTION",
      title: "A comment was reported", message: `Under “${writing.title}”. It is hidden until you look at it.`,
      href: "/school/dashboard?tab=magazine", entityId: String(comment._id), dedupeKey: `comment-report:${comment._id}:${comment.reports.length}`, metadata: { kind: "reported-comment" },
    }]);
    publishRealtimeEvent("school-notifications", { kind: "reported-comment" });
  } catch (error) {
    console.error("[writing social] the school was not told:", error.message);
  }
  return undefined;
}

async function like({ reader, writing, on }) {
  const set = { likedAt: on ? new Date() : null };
  await WritingReaction.updateOne({ _id: keyOf(writing, reader) }, { $set: set, $setOnInsert: { writing: writing._id, ...ownField(reader), openedAt: new Date() } }, { upsert: true });
  // The first like rings; the next ones wait on the writer's own page.
  if (on) runAfterResponse(() => tellWriter(writing, { key: `writing-like:${writing._id}`, title: `${firstName(reader.name)} likes your writing`, message: `“${writing.title}”` }));
}

async function share({ reader, writing, on }) {
  if (reader.role !== "STUDENT" || !reader.school) throw new APIError("Only students with a school can share on the Wall.", 403, "FORBIDDEN");
  const set = on ? { sharedAt: new Date(), sharedIn: reader.school } : { sharedAt: null, sharedIn: null };
  await WritingReaction.updateOne({ _id: keyOf(writing, reader) }, { $set: set, $setOnInsert: { writing: writing._id, ...ownField(reader), openedAt: new Date() } }, { upsert: true });
}

async function comment({ reader, writing, text, ready }) {
  if (writing.commentsOff) throw new APIError("The writer has turned comments off.", 409, "COMMENTS_OFF");
  let words;
  if (ready) {
    if (!READY_SENTENCES.includes(text)) throw new APIError("Choose a sentence from the list.", 400, "VALIDATION_ERROR");
    words = text;
  } else {
    if (!mayUseOwnWords(reader, writing.school)) throw new APIError("Choose one of the ready sentences.", 403, "READY_ONLY");
    const checked = checkOwnWords(text);
    if (checked.error) throw new APIError(checked.error, 400, "VALIDATION_ERROR");
    words = checked.value;
  }
  const before = await WritingComment.find({ writing: writing._id, ...ownField(reader) }).select("text status").lean();
  if (before.length >= MAX_COMMENTS) throw new APIError("You have said enough here. Thank you!", 409, "ENOUGH");
  if (before.some((row) => row.text === words)) throw new APIError("You have said this already.", 409, "ALREADY_SAID");
  const shown = ready || reader.role === "TEACHER";
  const row = await WritingComment.create({ writing: writing._id, school: writing.school || null, ...ownField(reader), text: words, ready: Boolean(ready), status: shown ? "SHOWN" : "WAITING" });
  runAfterResponse(() => tellWriter(writing, {
    key: `writing-comment:${row._id}`,
    title: `${firstName(reader.name)} wrote to you`,
    // Words that wait are read on the page, where the writer can also refuse them.
    message: shown ? `“${words}” under “${writing.title}”` : `A comment on “${writing.title}” waits for your yes.`,
  }));
}

async function report({ reader, writing, commentId, reason }) {
  if (!REPORT_REASONS.includes(reason)) throw new APIError("Choose what is wrong.", 400, "VALIDATION_ERROR");
  const row = await WritingComment.findOne({ _id: commentId, writing: writing._id, status: { $in: ["SHOWN", "WAITING"] } }).select("+reports");
  if (!row || isMine(row, reader)) throw new APIError("This comment is not here any more.", 404, "NOT_FOUND");
  if (row.status === "WAITING" && String(writing.authorStudent?._id) !== reader.id) throw new APIError("This comment is not here any more.", 404, "NOT_FOUND");
  const by = `${reader.role}:${reader.id}`;
  if (row.keptAt || row.reports.some((one) => one.by === by)) return;
  row.reports.push({ by, reason, at: new Date(), was: row.status });
  row.status = "REPORTED";
  await row.save();
  runAfterResponse(() => tellChecker(writing, row));
}

async function asWriter({ reader, writing }, work) {
  if (reader.role !== "STUDENT" || String(writing.authorStudent?._id) !== reader.id) throw new APIError("Only the writer can do this.", 403, "FORBIDDEN");
  await work();
}

const answer = (context, status) => asWriter(context, async () => {
  const { matchedCount } = await WritingComment.updateOne({ _id: context.commentId, writing: context.writing._id, status: status === "SHOWN" ? "WAITING" : { $in: ["WAITING", "SHOWN"] } }, { $set: { status } });
  if (!matchedCount) throw new APIError("This comment is not here any more.", 404, "NOT_FOUND");
});

const ACTIONS = {
  LIKE: (context) => like({ ...context, on: true }),
  UNLIKE: (context) => like({ ...context, on: false }),
  SHARE: (context) => share({ ...context, on: true }),
  UNSHARE: (context) => share({ ...context, on: false }),
  COMMENT: comment,
  REPORT: report,
  ALLOW: (context) => answer(context, "SHOWN"),
  REFUSE: (context) => answer(context, "REFUSED"),
  TAKE_BACK: ({ reader, writing, commentId }) => WritingComment.deleteOne({ _id: commentId, writing: writing._id, ...ownField(reader), status: { $ne: "REPORTED" } }),
  COMMENTS_ON: (context) => asWriter(context, () => SchoolMagazineArticle.updateOne({ _id: context.writing._id }, { $unset: { commentsOff: 1 } }, { timestamps: false })),
  COMMENTS_OFF: (context) => asWriter(context, () => SchoolMagazineArticle.updateOne({ _id: context.writing._id }, { $set: { commentsOff: true } }, { timestamps: false })),
};
const NOT_BY_WRITER = ["LIKE", "SHARE", "COMMENT"];

export async function actOn(session, id, body) {
  const act = Object.hasOwn(ACTIONS, body?.action) ? ACTIONS[body.action] : null;
  if (!act) throw new APIError("Choose what to do.", 400, "VALIDATION_ERROR");
  if (body.commentId && !/^[a-f0-9]{24}$/i.test(String(body.commentId))) throw new APIError("This comment is not here any more.", 404, "NOT_FOUND");
  const reader = await readerOf(session);
  const writing = await writingFor(reader, id);
  const isWriter = reader.role === "STUDENT" && String(writing.authorStudent?._id) === reader.id;
  if (isWriter && NOT_BY_WRITER.includes(body.action)) throw new APIError("This is your own writing.", 409, "OWN_WRITING");
  await act({ reader, writing, text: String(body.text ?? ""), ready: body.ready === true, commentId: String(body.commentId || ""), reason: String(body.reason || "") });
}

// ------------------------------------------- the school, or Praavyo, looks

/** A school sees its own students' writing; Praavyo, writing without a school. */
const checkedBy = ({ user }) => ({ school: user.role === "SUPER_ADMIN" ? null : user.schoolId || user.id, status: "REPORTED" });

export async function reportedComments(session) {
  const rows = await WritingComment.find(checkedBy(session)).select("+reports").sort({ updatedAt: -1 }).limit(100).populate(PEOPLE).populate("writing", "title").lean();
  return rows.map((row) => ({
    id: String(row._id),
    text: row.text,
    name: personOf(row)?.name || "Someone who left",
    about: row.teacher ? "Teacher" : row.student?.grade || "",
    title: row.writing?.title || "",
    reason: row.reports.at(-1)?.reason || "",
  }));
}

export async function decideReported(session, id, action) {
  if (!["KEEP", "REMOVE"].includes(action) || !/^[a-f0-9]{24}$/i.test(String(id))) throw new APIError("Choose what to do.", 400, "VALIDATION_ERROR");
  const row = await WritingComment.findOne({ _id: id, ...checkedBy(session) }).select("+reports");
  if (!row) throw new APIError("Someone has already looked at this.", 409, "ALREADY_DONE");
  // Kept: back to where it was, so own words still need the writer's yes.
  row.status = action === "REMOVE" ? "REMOVED" : row.reports.at(-1)?.was || "WAITING";
  if (action === "KEEP") row.keptAt = new Date();
  await row.save();
}
