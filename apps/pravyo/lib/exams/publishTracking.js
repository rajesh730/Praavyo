import mongoose from "mongoose";
import CasExam from "@pravyo/db/models/cas/CasExam";
import InternalExam from "@pravyo/db/models/cas/InternalExam";
import { recordActivity, actorFrom } from "@pravyo/db/platformTracking";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";

const WHOLE_YEAR_EXAM = "WHOLE_YEAR";

/** One line about an exam's results for the Super Admin activity feed. Never throws. */
async function record({ kind, action, words, actor, body, request }) {
  try {
    const examId = String(body.exam || "");
    let examName = examId === WHOLE_YEAR_EXAM ? "Whole year" : "";
    let grade = String(body.grade || "");
    if (!examName && mongoose.Types.ObjectId.isValid(examId)) {
      const Model = kind === "INTERNAL" ? InternalExam : CasExam;
      const exam = await Model.findOne({ _id: examId, school: actor.school }).select("name grade").lean();
      examName = exam?.name || "";
      grade = grade || exam?.grade || "";
    }
    const what = [examName || "exam", grade].filter(Boolean).join(", ");
    await recordActivity({
      action: `${kind === "INTERNAL" ? "INTERNAL" : "CAS"}_${action}`,
      actor: actorFrom(actor),
      school: actor.school,
      target: {
        type: kind === "INTERNAL" ? "InternalExam" : "CasExam",
        id: mongoose.Types.ObjectId.isValid(examId) ? examId : null,
        name: examName,
      },
      summary: `${words(kind === "INTERNAL" ? "internal exam" : "CAS")}: ${what}`,
      details: { grade, ...(body.academicYear ? { academicYear: body.academicYear } : {}) },
      req: request,
    });
  } catch (error) {
    console.error("[tracking] result record failed:", error?.message);
  }
}

/**
 * Put a CAS or Internal Exam publish/unpublish into the Super Admin activity
 * feed. Called only after the service call succeeded; never throws.
 *
 * kind: "CAS" | "INTERNAL"; body: the request body the route received.
 */
export function trackResultPublishing({ kind, publish, actor, body = {}, request }) {
  return record({
    kind, actor, body, request,
    action: publish ? "RESULTS_PUBLISHED" : "RESULTS_UNPUBLISHED",
    words: (label) => `${publish ? "Published" : "Unpublished"} ${label} results`,
  });
}

/**
 * After the school corrected one student's published card: every open mark book
 * and result screen refreshes, and Super Admin sees that a card was corrected.
 * Whose card it was, and why, stays with the school (ResultCorrection).
 */
export function afterCorrection({ kind, actor, saved, request }) {
  publishRealtimeEvent(`cas-assessment:${actor.school}`, { type: "CAS_ASSESSMENT_CHANGED", exam: saved.exam, grade: saved.grade });
  return record({
    kind, actor, request,
    body: { exam: saved.exam, grade: saved.grade },
    action: "RESULT_CORRECTED",
    words: (label) => `Corrected one student's ${label} result`,
  });
}
