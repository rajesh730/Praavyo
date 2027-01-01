import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Feedback from "@/models/Feedback";
import Student from "@/models/Student";
import { tellStudent } from "@/lib/portfolio/portfolioVerification";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";

export async function PATCH(request, props) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;
    if (!session || !["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(session.user.role)) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const params = await props.params;
    const body = await request.json();
    const answer = String(body.answer || "").trim().slice(0, 1000);
    const status = answer ? "REVIEWED" : String(body.status || "").toUpperCase();
    if (!["NEW", "REVIEWED", "ARCHIVED"].includes(status)) {
      return NextResponse.json({ message: "Invalid status" }, { status: 400 });
    }

    const update = { status, ...(answer && { answer, answeredAt: new Date() }) };
    if (status === "REVIEWED") {
      update.reviewedAt = new Date();
      update.reviewedBy = session.user.id;
    }

    // A school may only update feedback its own students, parents and teachers sent it.
    const filter =
      session.user.role === "SCHOOL_ADMIN"
        ? { _id: params.id, school: session.user.id, submitterRole: { $in: ["STUDENT", "PARENT", "TEACHER"] } }
        : { _id: params.id };
    // Only a student reads an answer in their account.
    if (answer) filter.submitterRole = "STUDENT";
    const feedback = await Feedback.findOneAndUpdate(filter, update, {
      new: true,
    }).lean();

    if (!feedback) {
      return NextResponse.json({ message: "Feedback not found" }, { status: 404 });
    }

    if (answer) {
      const mistake = feedback.type === "MISTAKE";
      const from = session.user.role === "SUPER_ADMIN" ? "Praavyo" : feedback.schoolName || "Your school";
      const student = await Student.findById(feedback.submittedBy).select("school").lean();
      await tellStudent(student, { title: `${from} answered you`, message: answer.slice(0, 300), href: mistake ? "/student/journey/mistakes" : "/student/feedback" });
    }

    publishWorkIndicatorsUpdate("feedback-updated", {
      feedbackId: String(feedback._id),
      status: feedback.status,
    });

    return NextResponse.json({ message: "Feedback updated" });
  } catch (error) {
    console.error("PATCH /api/feedback/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to update feedback" },
      { status: 500 }
    );
  }
}
