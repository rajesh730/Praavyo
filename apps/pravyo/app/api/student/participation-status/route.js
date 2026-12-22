import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import ParticipationRequest from "@/models/ParticipationRequest";
import "@/models/Event";
import { buildEventPresentationState } from "@/lib/events/eventPresentation";
import { buildStudentLookupForSession } from "@/lib/students/studentIdentity";

export async function GET(req) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    await connectDB();

    const student = await Student.findOne({
      ...buildStudentLookupForSession(session),
    });
    if (!student) {
      return NextResponse.json(
        { success: false, message: "Student not found" },
        { status: 404 }
      );
    }

    // Get all participation requests for this student
    const requests = await ParticipationRequest.find({
      student: student._id,
    })
      .populate(
        "event",
        "title description date eligibleGrades maxParticipants"
      )
      .populate("school", "schoolName")
      .sort({ requestedAt: -1 })
      .lean();

    const presentedRequests = requests.map((request) => ({
      ...request,
      presentation: request.event
        ? buildEventPresentationState(request.event, {
            participationStatus: request.status,
            studentCount: 1,
          })
        : null,
    }));

    return NextResponse.json(
      {
        success: true,
        message: "Participation status fetched",
        data: presentedRequests,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/student/participation-status error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
