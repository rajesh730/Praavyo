import mongoose from "mongoose";
import CasExam from "@pravyo/db/models/cas/CasExam";
import InternalExam from "@pravyo/db/models/cas/InternalExam";
import { recordActivity, actorFrom } from "@pravyo/db/platformTracking";

const WHOLE_YEAR_EXAM = "WHOLE_YEAR";

/**
 * Put a CAS or Internal Exam publish/unpublish into the Super Admin activity
 * feed. Called only after the service call succeeded; never throws.
 *
 * kind: "CAS" | "INTERNAL"; body: the request body the route received.
 */
export async function trackResultPublishing({ kind, publish, actor, body = {}, request }) {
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
    const label = kind === "INTERNAL" ? "internal exam" : "CAS";
    const verb = publish ? "Published" : "Unpublished";
    const what = [examName || "exam", grade].filter(Boolean).join(", ");
    await recordActivity({
      action: `${kind === "INTERNAL" ? "INTERNAL" : "CAS"}_RESULTS_${publish ? "PUBLISHED" : "UNPUBLISHED"}`,
      actor: actorFrom(actor),
      school: actor.school,
      target: {
        type: kind === "INTERNAL" ? "InternalExam" : "CasExam",
        id: mongoose.Types.ObjectId.isValid(examId) ? examId : null,
        name: examName,
      },
      summary: `${verb} ${label} results: ${what}`,
      details: { grade, academicYear: body.academicYear || "" },
      req: request,
    });
  } catch (error) {
    console.error("[tracking] result publishing record failed:", error?.message);
  }
}
