import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { findPublishedReports } from "@/lib/exams/casPublished";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import Achievement from "@/models/Achievement";
import Feedback from "@/models/Feedback";
import Student from "@/models/Student";
import User from "@/models/User";
import { listOwnCertificates } from "@/lib/portfolio/portfolioCertificates";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

async function ownStudent(session) {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select("name grade school").lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return student;
}

/** The student's own certificate or result, and who issued it. They alone can correct it. */
async function recordOf(student, kind, id) {
  if (kind === "RESULT") {
    const [card] = mongoose.isValidObjectId(id) ? await findPublishedReports(student._id, { reportId: id, limit: 1 }) : [];
    return card && { title: card.snapshot?.examTitle || "Result", school: card.school };
  }
  if (kind === "CERTIFICATE") {
    const found = (await listOwnCertificates({ student: student._id })).find((row) => row.id === String(id));
    if (!found) return null;
    const row = await Achievement.findById(id).select("school").lean();
    return { title: found.title, school: found.issuer === "SCHOOL" ? row?.school || null : null };
  }
  return null;
}

/** What the student reported, with the answer. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load what you reported" }, async ({ session }) => {
  const student = await ownStudent(session);
  const rows = await Feedback.find({ submittedBy: student._id, submitterModel: "Student", type: "MISTAKE" }).sort({ createdAt: -1 }).limit(100).lean();
  return successResponse(200, "Loaded", {
    mistakes: rows.map((row) => ({ id: String(row._id), record: String(row.about?.record || ""), title: row.title, message: row.message, to: row.schoolName || "Praavyo", sentAt: row.createdAt, seen: row.status !== "NEW", answer: row.answer || "", answeredAt: row.answeredAt || null })),
  });
});

/** POST { kind, id, message }: tells the school that issued it, or Praavyo for every other organiser. */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not send it" }, async ({ request, session }) => {
  const body = (await request.json().catch(() => null)) || {};
  const message = String(body.message || "").trim().slice(0, 1000);
  if (message.length < 5) throw new APIError("Write what is wrong, and what is right.", 400, "VALIDATION_ERROR");
  const student = await ownStudent(session);
  const record = await recordOf(student, body.kind, body.id);
  if (!record) throw new APIError("This record is not here any more.", 404, "NOT_FOUND");
  if (await Feedback.exists({ submittedBy: student._id, type: "MISTAKE", "about.record": body.id, answeredAt: null, status: { $ne: "ARCHIVED" } })) {
    throw new APIError("You already reported this. Wait for the answer.", 409, "ALREADY_SENT");
  }
  const school = record.school && await User.findById(record.school).select("schoolName").lean();
  const sent = await Feedback.create({
    submittedBy: student._id,
    submitterModel: "Student",
    submitterRole: "STUDENT",
    submitterName: student.name || "",
    school: school?._id || null,
    schoolName: school?.schoolName || "",
    recipient: school ? "SCHOOL" : "PLATFORM",
    grade: student.grade || "",
    type: "MISTAKE",
    title: record.title.slice(0, 160),
    message,
    about: { kind: body.kind, record: body.id },
  });
  publishWorkIndicatorsUpdate("feedback-created", { feedbackId: String(sent._id), submitterRole: "STUDENT" });
  return successResponse(201, `Sent to ${school?.schoolName || "Praavyo"}`, {});
});
