import { isMeaningfulValue } from "@/lib/parents/guardianRoster";
import crypto from "crypto";
import mongoose from "mongoose";
import Student from "@/models/Student";
import User from "@/models/User";
import AcademicYear from "@/models/AcademicYear";
import Achievement from "@/models/Achievement";
import Event from "@/models/Event";
import MediaAsset from "@/models/MediaAsset";
import ParticipationRequest from "@/models/ParticipationRequest";
import PushSubscription from "@/models/PushSubscription";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import RoundParticipant from "@/models/RoundParticipant";
import RoundSubmission from "@/models/RoundSubmission";
import UserNotification from "@/models/UserNotification";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import WritingComment from "@/models/WritingComment";
import WritingReaction from "@/models/WritingReaction";
import Recommendation from "@pravyo/db/models/Recommendation";
import StudentConnectCode from "@pravyo/db/models/StudentConnectCode";
import StudentConnection from "@pravyo/db/models/StudentConnection";
import { recordActivity } from "@pravyo/db/platformTracking";
import { applyRateLimit, checkRateLimit, recordRateLimitHit } from "@pravyo/auth/rateLimit";
import {
  CONNECT_CODE_ALPHABET,
  CONNECT_CODE_DAYS,
  CONNECT_CODE_LENGTH,
  formatConnectCode,
  normalizeConnectCode,
} from "@pravyo/core/independentStudents";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { hashSecret } from "@/lib/auth/passwordRecovery";
import { ACTIVE_PARTICIPATION_REQUEST_STATUSES } from "@/lib/events/participationPresentation";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { checkStudentPlacement } from "@/lib/students/studentPlacement";
import { ensureActiveAcademicYear, makeEnrollmentEntry } from "@/lib/students/studentEnrollment";
import { generateUniqueStudentUsername } from "@/lib/students/studentIdentity";

/**
 * Connecting an independent student's account to their school.
 * Design: docs/product/independent-student-accounts.md, section 4.
 *
 * The student hands over a one-time code; that is their agreement. Each
 * connection is one transaction: everything happens, or nothing does.
 */

const HOUR = 60 * 60 * 1000;
const WRONG_CODES_AN_HOUR = 20;
const NOT_VALID = "This code is not valid. Ask the student for a new one.";

const idOf = (value) => String(value?._id || value || "");
const text = (value) => String(value ?? "").trim();

// ---------------------------------------------------------------- the code

export async function connectCodeStatus(studentId) {
  const row = await StudentConnectCode.findOne({ student: studentId, expiresAt: { $gt: new Date() } }).select("expiresAt").lean();
  return { expiresAt: row?.expiresAt || null };
}

/** A new code. Shown once: only its hash is stored, and the old one stops working. */
export async function issueConnectCode(studentId) {
  const limit = await applyRateLimit({ key: `connect-code-issue:${studentId}`, windowMs: HOUR, max: 10 });
  if (!limit.ok) throw new APIError("Too many codes made. Try again in an hour.", 429, "RATE_LIMITED");
  const code = Array.from({ length: CONNECT_CODE_LENGTH }, () => CONNECT_CODE_ALPHABET[crypto.randomInt(CONNECT_CODE_ALPHABET.length)]).join("");
  const expiresAt = new Date(Date.now() + CONNECT_CODE_DAYS * 24 * HOUR);
  await StudentConnectCode.findOneAndUpdate(
    { student: studentId },
    { $set: { codeHash: hashSecret(code), expiresAt } },
    { upsert: true }
  );
  return { code: formatConnectCode(code), expiresAt };
}

export async function cancelConnectCode(studentId) {
  await StudentConnectCode.deleteOne({ student: studentId });
}

/**
 * The independent student who gave this code. Only wrong codes count towards
 * the limit, so a school connecting a whole class is never slowed down.
 */
export async function studentForConnectCode({ code, schoolId }) {
  const window = { key: `connect-code-wrong:${schoolId}`, windowMs: HOUR };
  const allowed = await checkRateLimit({ ...window, max: WRONG_CODES_AN_HOUR });
  if (!allowed.ok) throw new APIError("Too many wrong codes. Try again in an hour.", 429, "RATE_LIMITED");

  const clean = normalizeConnectCode(code);
  const row = clean
    ? await StudentConnectCode.findOne({ codeHash: hashSecret(clean), expiresAt: { $gt: new Date() } }).lean()
    : null;
  const student = row && (await Student.findOne({ _id: row.student, status: "INDEPENDENT", isDeleted: { $ne: true } }).lean());
  if (!student) {
    await recordRateLimitHit(window);
    throw new APIError(NOT_VALID, 404, "CODE_NOT_VALID");
  }
  return { student, codeId: row._id };
}

/** What the school sees before deciding: enough to recognise the student, no contact details. */
export async function previewConnection({ student, schoolId }) {
  const sameName = new RegExp(`^${student.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  const matches = await Student.find({ school: schoolId, status: "ACTIVE", isDeleted: { $ne: true }, name: sameName })
    .select("name grade section rollNumber")
    .limit(5)
    .lean();
  return {
    student: {
      name: student.name,
      grade: student.grade,
      platformStudentId: student.platformStudentId,
      claimedSchoolName: student.claimedSchool?.name || "",
    },
    matches: matches.map(({ _id, name, grade, section, rollNumber }) => ({ id: idOf(_id), name, grade, section: section || "", rollNumber: rollNumber || "" })),
  };
}

// ---------------------------------------------------------------- connecting

/** Use the code up inside the transaction, so it can never connect twice. */
async function spendCode(codeId, session) {
  const spent = await StudentConnectCode.deleteOne({ _id: codeId, expiresAt: { $gt: new Date() } }, { session });
  if (spent.deletedCount !== 1) throw new APIError(NOT_VALID, 404, "CODE_NOT_VALID");
}

async function inTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    // The callback may run again after a write conflict, so it reads afresh.
    await session.withTransaction(async () => { result = await work(session); });
    return result;
  } catch (error) {
    if (error?.code === 11000) {
      throw new APIError("Another student already uses one of these numbers. Check them and try again.", 409, "CONFLICT");
    }
    if (error?.name === "ValidationError") {
      throw new APIError(Object.values(error.errors || {})[0]?.message || "Check the details and try again.", 400, "VALIDATION_ERROR");
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

const OFFICIAL_FIELDS = [
  "firstName", "middleName", "lastName", "name", "phone", "grade", "section", "rollNumber", "registrationNumber", "iemisNumber",
  "username", "school", "status", "claimedSchool", "gradeYearStart", "enrollments", "dateOfBirth", "gender", "address",
  "bloodGroup", "guardianRelationship", "parentName", "parentContactNumber", "parentEmail", "parentAlternativeContact",
];
const ACCOUNT_FIELDS = ["email", "password", "recoveryEmail", "recoveryEmailVerifiedAt", "phone", "photoUrl", "photoRequest", "publicProfile", "authVersion"];
const pick = (row, fields) => Object.fromEntries(fields.map((field) => [field, row[field] ?? null]));

/** Case 1: not in the school's list. The same record joins it; nothing is copied. */
export async function connectAsNewStudent({ student, codeId, schoolId, schoolName, details, duplicateConfirmed, actor }) {
  const { value: placement, error } = await checkStudentPlacement({ schoolId, details, duplicateConfirmed });
  if (error) return { error };

  const academicYear = await ensureActiveAcademicYear(schoolId);
  const username = await generateUniqueStudentUsername(Student, {
    firstName: details.firstName,
    grade: placement.grade,
    rollNumber: placement.rollNumber,
    school: schoolId,
  });

  await inTransaction(async (session) => {
    await spendCode(codeId, session);
    const row = await Student.findOne({ _id: student._id, status: "INDEPENDENT" }).session(session);
    if (!row) throw new APIError(NOT_VALID, 404, "CODE_NOT_VALID");
    const before = pick(row.toObject(), OFFICIAL_FIELDS);

    const firstName = text(details.firstName);
    const lastName = text(details.lastName);
    row.set({
      ...placement,
      firstName,
      // The school writes the full name in one box: a middle name is part of `lastName`.
      middleName: "",
      lastName,
      name: `${firstName} ${lastName}`,
      username,
      school: schoolId,
      status: "ACTIVE",
      statusChangedAt: new Date(),
      statusChangedBy: actor.id,
      statusReason: "Connected with the student's code",
      claimedSchool: { name: "", school: null },
      gradeYearStart: null,
    });
    // Optional details the school filled in; what it left empty (or as
    // "To be added") stays, so the parent's phone is not lost.
    for (const field of ["phone", "gender", "address", "bloodGroup", "guardianRelationship", "parentName", "parentContactNumber", "parentEmail", "parentAlternativeContact", "dateOfBirth"]) {
      if (isMeaningfulValue(text(details[field]))) row.set(field, details[field]);
    }
    row.enrollments.push(makeEnrollmentEntry({ school: schoolId, schoolName, ...placement, academicYear }));
    await row.save({ session });

    // Their devices now also ring for the school's own notices.
    await PushSubscription.updateMany({ accountRole: "STUDENT", account: row._id }, { $set: { school: schoolId } }, { session });
    if (academicYear?._id) {
      await AcademicYear.updateOne({ _id: academicYear._id }, { $inc: { "summary.admitted": 1 } }, { session });
    }
    await StudentConnection.create([{ kind: "JOINED", school: schoolId, student: row._id, connectedBy: actor.id, before: { student: before } }], { session });
  });

  await announce({ studentId: student._id, name: `${text(details.firstName)} ${text(details.lastName)}`, schoolId, schoolName, actor });
  return { value: { studentId: idOf(student._id), iemisNumber: placement.iemisNumber } };
}

/**
 * What the student wrote about themselves goes with them, where the school's
 * record has nothing. Who can see it stays as it is there, with one exception:
 * a student who closed their profile is not opened by Praavyo's own default.
 */
export function wordsToKeep(own = {}, kept = {}) {
  const empty = (value) => !value || !value.length;
  const closed = kept?.openByDefault && own?.visibility !== "PRAAVYO" && own?.visibility !== "PUBLIC";
  return {
    ...Object.fromEntries(
      ["headline", "bio", "dreams", "lookingFor", "after10", "after12", "best"]
        .filter((field) => empty(kept?.[field]) && !empty(own?.[field]))
        .map((field) => [`publicProfile.${field}`, own[field]])
    ),
    ...(closed && { "publicProfile.visibility": "PRIVATE", "publicProfile.openByDefault": false, ...(own?.chosenAt && { "publicProfile.chosenAt": own.chosenAt }) }),
  };
}

/** Case 2: the school already has a record. It stays, and the student's own things move into it. */
export async function mergeIntoSchoolRecord({ student, codeId, schoolId, schoolName, keptId, actor }) {
  if (!mongoose.isValidObjectId(keptId)) throw new APIError("Choose the student from your list.", 400, "VALIDATION_ERROR");

  const outcome = await inTransaction(async (session) => {
    await spendCode(codeId, session);
    const [from, kept] = [
      await Student.findOne({ _id: student._id, status: "INDEPENDENT" }).select("+cv").session(session).lean(),
      await Student.findOne({ _id: keptId, school: schoolId, status: "ACTIVE", isDeleted: { $ne: true } }).select("+cv").session(session).lean(),
    ];
    if (!from) throw new APIError(NOT_VALID, 404, "CODE_NOT_VALID");
    if (!kept) throw new APIError("This student is not in your current student list.", 404, "NOT_FOUND");
    // A second account would replace the first one's email and password.
    if (await StudentConnection.exists({ student: kept._id }).session(session)) {
      throw new APIError(`${kept.name} is already connected to a Praavyo account. Contact Praavyo support if that is wrong.`, 409, "ALREADY_CONNECTED");
    }

    const { leftEvents, clashEvents } = await eventsInBoth({ from: from._id, kept: kept._id, session });
    const moved = await moveRecords({ from: from._id, to: kept._id, leftEvents, session });

    // The email is unique, so it leaves the old record first.
    const now = new Date();
    await Student.updateOne(
      { _id: from._id },
      {
        $set: { status: "MERGED", mergedInto: kept._id, mergedAt: now, statusChangedAt: now, statusChangedBy: actor.id, recoveryEmail: "", recoveryEmailVerifiedAt: null },
        $unset: { email: 1 },
        $inc: { authVersion: 1 },
      },
      { session }
    );
    await Student.updateOne(
      { _id: kept._id },
      {
        $set: {
          email: from.email,
          password: from.password,
          ...(from.recoveryEmail && from.recoveryEmailVerifiedAt
            ? { recoveryEmail: from.recoveryEmail, recoveryEmailVerifiedAt: from.recoveryEmailVerifiedAt }
            : {}),
          ...(!kept.phone && from.phone ? { phone: from.phone } : {}),
          ...(!kept.photoUrl && from.photoUrl ? { photoUrl: from.photoUrl } : {}),
          ...wordsToKeep(from.publicProfile, kept.publicProfile),
          ...(!kept.cv && from.cv ? { cv: from.cv } : {}),
          ...(!kept.profileId && from.profileId ? { profileId: from.profileId } : {}),
          ...(!kept.photoRequest && from.photoRequest ? { photoRequest: from.photoRequest } : {}),
        },
        // Anyone signed in with the old school password is signed out.
        $inc: { authVersion: 1 },
      },
      { session }
    );
    await StudentConnection.create(
      [{
        kind: "MERGED",
        school: schoolId,
        student: kept._id,
        mergedStudent: from._id,
        connectedBy: actor.id,
        before: { student: pick(kept, ACCOUNT_FIELDS), mergedStudent: pick(from, ACCOUNT_FIELDS) },
        moved,
        clashEvents,
      }],
      { session }
    );
    return { name: kept.name, iemisNumber: kept.iemisNumber || "", clashEvents };
  });

  await announce({ studentId: keptId, name: outcome.name, schoolId, schoolName, actor, clashEvents: outcome.clashEvents });
  return { value: { studentId: idOf(keptId), name: outcome.name, iemisNumber: outcome.iemisNumber, sharedEvents: outcome.clashEvents.length } };
}

/**
 * Events the two records share. `leftEvents` keep the student's own entry on
 * the old record, because an event holds one entry for each student.
 * `clashEvents` are those where both entries count: Super Admin decides.
 */
async function eventsInBoth({ from, kept, session }) {
  const own = await ParticipationRequest.find({ student: from }).select("event status").session(session).lean();
  if (!own.length) return { leftEvents: [], clashEvents: [] };
  const theirs = await ParticipationRequest.find({ student: kept, event: { $in: own.map((row) => row.event) } })
    .select("event status school")
    .session(session)
    .lean();
  const active = (row) => ACTIVE_PARTICIPATION_REQUEST_STATUSES.includes(row.status);
  const ownActive = new Set(own.filter(active).map((row) => idOf(row.event)));
  const blocking = theirs.filter((row) => active(row) || !row.school);
  return {
    leftEvents: [...new Set(blocking.map((row) => idOf(row.event)))],
    clashEvents: [...new Set(theirs.filter((row) => active(row) && ownActive.has(idOf(row.event))).map((row) => idOf(row.event)))],
  };
}

/** Re-point everything the student made or earned, and list what moved. */
async function moveRecords({ from, to, leftEvents, session }) {
  const notLeft = leftEvents.length ? { event: { $nin: leftEvents } } : {};
  const steps = [
    [PortfolioEntry, "student"],
    [Recommendation, "student"],
    [WritingReaction, "student"],
    [WritingComment, "student"],
    [SchoolMagazineArticle, "authorStudent"],
    // Every certificate moves, also from a shared event: both stay.
    [Achievement, "student"],
    [ParticipationRequest, "student", notLeft],
    [RoundParticipant, "student", notLeft],
    [RoundSubmission, "student", notLeft],
    [UserNotification, "recipientStudent"],
    [MediaAsset, "ownerStudent"],
  ];
  const moved = {};
  for (const [Model, field, extra = {}] of steps) {
    const rows = await Model.find({ [field]: from, ...extra }).select("_id").session(session).lean();
    if (!rows.length) continue;
    const ids = rows.map((row) => row._id);
    await Model.updateMany({ _id: { $in: ids } }, { $set: { [field]: to } }, { session });
    moved[Model.modelName] = ids;
  }
  return moved;
}

/** Tell the student and the Super Admin feed. Never undoes the connection. */
async function announce({ studentId, name, schoolId, schoolName, actor, clashEvents = [] }) {
  try {
    const [alert] = await UserNotification.create([{
      targetRole: "STUDENT",
      recipientStudent: studentId,
      school: schoolId,
      category: "TRANSFER",
      title: `${schoolName || "Your school"} connected your account`,
      message: "You can now see your school's notices, events and results. Your certificates and portfolio are still yours.",
      href: "/student/school-wall",
    }]);
    await pushUserNotifications([alert]);
  } catch (error) {
    console.error("[schoolConnection] student alert failed:", error.message);
  }
  const target = { type: "Student", id: studentId, name };
  const school = { id: schoolId, name: schoolName };
  await recordActivity({ action: "STUDENT_CONNECTED", actor, school, target, summary: `${schoolName || "A school"} connected ${name}'s own account` });
  if (clashEvents.length) {
    const events = await Event.find({ _id: { $in: clashEvents } }).select("title").lean();
    await recordActivity({
      action: "STUDENT_CONNECT_CLASH",
      actor,
      school,
      target,
      summary: `${name} was entered twice, alone and by ${schoolName || "the school"}: ${events.map((event) => event.title).join(", ")}. Check which entry should stay.`,
      details: { events: clashEvents },
    });
  }
}

export async function schoolNameOf(schoolId) {
  const school = await User.findById(schoolId).select("schoolName name").lean();
  return school?.schoolName || school?.name || "";
}
