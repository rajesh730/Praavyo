import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import dbConnect from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import ParticipationRequest from "@/models/ParticipationRequest";
import "@/models/Event";
import { buildEventPresentationState } from "@/lib/events/eventPresentation";
import { buildStudentLookupForSession } from "@/lib/students/studentIdentity";

/**
 * GET /api/events/hub/my-requests
 * Returns student's all participation requests organized by status
 * Includes event details for each request
 */
export async function GET(req) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await dbConnect();

    // Student sessions use the Student document id, with fallbacks for legacy data.
    const student = await Student.findOne({
      ...buildStudentLookupForSession(session),
    });

    if (!student) {
      return NextResponse.json(
        { message: "Student profile not found" },
        { status: 404 }
      );
    }

    // Get all requests for this student
    const requests = await ParticipationRequest.find({
      student: student._id,
    })
      .populate({
        path: "event",
        select:
          "title description date registrationDeadline maxParticipants participants createdBy lifecycleStatus resultsPublished",
        populate: {
          path: "createdBy",
          select: "name email",
        },
      })
      .sort({ requestedAt: -1 })
      .lean();

    // Organize by status
    const organized = {
      PENDING: [],
      APPROVED: [],
      ENROLLED: [],
      REJECTED: [],
      WITHDRAWN: [],
    };

    requests.forEach((request) => {
      if (!request.event) return;
      const eventPresentation = buildEventPresentationState(request.event, {
        participationStatus: request.status,
        studentCount: 1,
      });
      organized[request.status].push({
        id: request._id,
        eventId: request.event._id,
        eventTitle: request.event.title,
        eventDate: request.event.date,
        eventStatus: getEventStatus(request.event),
        status: request.status,
        requestedAt: request.requestedAt,
        approvedAt: request.approvedAt,
        rejectionReason: request.rejectionReason,
        rejectedAt: request.rejectedAt,
        notes: request.notes,
        event: request.event,
        presentation: eventPresentation,
      });
    });

    return NextResponse.json(
      {
        PENDING: organized.PENDING,
        APPROVED: organized.APPROVED,
        ENROLLED: organized.ENROLLED,
        REJECTED: organized.REJECTED,
        WITHDRAWN: organized.WITHDRAWN,
        total: requests.length,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching my requests:", error);
    return NextResponse.json(
      { message: "Internal server error", error: error.message },
      { status: 500 }
    );
  }
}

function getEventStatus(event) {
  const lifecycleStatus = String(event.lifecycleStatus || "").toUpperCase();
  if (["COMPLETED", "ARCHIVED", "CANCELLED"].includes(lifecycleStatus)) {
    return lifecycleStatus;
  }

  const now = new Date();
  const filled = getStudentEnrollmentCount(event);

  if (event.date < now) {
    return "ENDED";
  }

  if (event.registrationDeadline && event.registrationDeadline < now) {
    return "CLOSED";
  }

  if (
    event.maxParticipants &&
    filled >= event.maxParticipants
  ) {
    return "FULL";
  }

  return "OPEN";
}

function getStudentEnrollmentCount(event) {
  return (event.participants || []).reduce(
    (total, participant) => total + (participant.students?.length || 0),
    0
  );
}
