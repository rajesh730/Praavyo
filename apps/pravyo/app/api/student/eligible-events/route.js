import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Event from "@/models/Event";
import Student from "@/models/Student";
import ParticipationRequest from "@/models/ParticipationRequest";
import { buildEventPresentationState } from "@/lib/events/eventPresentation";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";
import { getEquivalentGradeValues } from "@/lib/academics/schoolGrades";

/**
 * GET /api/student/eligible-events
 * Returns events visible to the student based on their grade eligibility
 * Includes capacity metrics, deadline info, and participation status
 */
export async function GET(req) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    // Only students can access this endpoint
    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json(
        { success: false, message: "Unauthorized - Students only" },
        { status: 401 }
      );
    }

    await connectDB();

    // Get student's grade from Student model
    const student = await Student.findOne({
      _id: session.user.id,
      isDeleted: { $ne: true },
      status: "ACTIVE",
    }).select("grade school");

    if (!student) {
      return NextResponse.json(
        { success: false, message: "Student record not found" },
        { status: 404 }
      );
    }

    const studentGradeValues = getEquivalentGradeValues(student.grade);
    // Student dashboard discovery lists all events owned by the student's school.
    // Grade eligibility is returned as state so the UI can block registration without hiding the event.
    const events = await Event.find({
      status: "APPROVED",
      lifecycleStatus: "ACTIVE",
      eventScope: "SCHOOL",
      school: student.school,
    })
      .populate("participants.school", "schoolName _id")
      .populate("participants.students", "_id")
      .sort({ date: 1 })
      .lean();
    const activeRequests = await ParticipationRequest.find({
      event: { $in: events.map((event) => event._id) },
      status: { $in: ["PENDING", "APPROVED", "ENROLLED"] },
    })
      .select("event school teamName student")
      .lean();
    const requestsByEvent = groupRequestsByEvent(activeRequests);

    // Show all accessible events. Grade eligibility is exposed per event.
    const eligibleEvents = events
      .map((event) => {
        const eventRequests = requestsByEvent.get(String(event._id)) || [];
        const capacityUnitCount = getCapacityUnitCount(event, eventRequests);
        const gradeEligible =
          !Array.isArray(event.eligibleGrades) ||
          event.eligibleGrades.length === 0 ||
          event.eligibleGrades.some((grade) =>
            studentGradeValues.includes(String(grade || "").trim())
          );

        // Check deadline
        const now = new Date();
        const deadlinePassed =
          event.registrationDeadline &&
          new Date(event.registrationDeadline) < now;

        // Calculate enrolled capacity units. Team events count teams, not members.
        const totalEnrolled = capacityUnitCount;

        // Check if globally full
        const isGloballyFull =
          event.maxParticipants && totalEnrolled >= event.maxParticipants;

        // Calculate per-school capacity breakdown
        const schoolCapacity = buildSchoolCapacity(event, eventRequests)
          .map((p) => {
            const enrolled = p.enrolled || 0;
            const maxPerSchool = event.maxParticipantsPerSchool;
            const percentage = maxPerSchool
              ? Math.round((enrolled / maxPerSchool) * 100)
              : 0;

            return {
              schoolId: p.schoolId,
              schoolName: p.schoolName || "Unknown School",
              enrolled,
              maxCapacity: maxPerSchool,
              percentage,
              status:
                enrolled >= (maxPerSchool || 0)
                  ? "full"
                  : enrolled >= (maxPerSchool || 0) * 0.8
                  ? "near-capacity"
                  : "available",
            };
          })
          .sort((a, b) => {
            // Sort: full → near-capacity → available
            const order = { full: 0, "near-capacity": 1, available: 2 };
            return order[a.status] - order[b.status];
          });

        // Calculate global enrollment percentage
        const globalPercentage = event.maxParticipants
          ? Math.round((totalEnrolled / event.maxParticipants) * 100)
          : 0;

        // Get ineligibility reason if not eligible
        let ineligibilityReason = null;
        if (!gradeEligible) {
          ineligibilityReason = `This event is for ${event.eligibleGrades.join(", ")}.`;
        } else if (deadlinePassed) {
          ineligibilityReason = "Registration deadline has passed";
        } else if (isGloballyFull) {
          ineligibilityReason = "Event is full globally";
        }

        return {
          _id: event._id,
          title: event.title,
          description: event.description,
          date: event.date,
          eligibleGrades: event.eligibleGrades || [],

          // Capacity Metrics
          maxParticipants: event.maxParticipants,
          totalEnrolled,
          enrollmentPercentage: event.maxParticipants ? globalPercentage : 0,
          enrollmentStatus: isGloballyFull
            ? "full"
            : globalPercentage >= 80
            ? "near-capacity"
            : "available",

          maxParticipantsPerSchool: event.maxParticipantsPerSchool,
          schoolCapacity,

          // Deadline Info
          registrationDeadline: event.registrationDeadline,
          deadlinePassed,

          // Eligibility Status
          isEligible: gradeEligible,
          isGradeEligible: gradeEligible,
          ineligibilityReason,

          // For display purposes
          createdAt: event.createdAt,
          updatedAt: event.updatedAt,
        };
      })
      .filter((e) => e !== null); // Remove ineligible events

    // Fetch student's participation requests for these events
    const eventIds = eligibleEvents.map((e) => e._id);
    const participationRequests = await ParticipationRequest.find({
      student: session.user.id,
      event: { $in: eventIds },
    })
      .select("event status requestedAt approvedAt rejectionReason")
      .lean();

    // Create a map for quick lookup
    const requestMap = {};
    participationRequests.forEach((req) => {
      requestMap[req.event.toString()] = req;
    });

    // Add participation status to events
    const eventsWithStatus = eligibleEvents.map((event) => {
      const request = requestMap[event._id.toString()];
      const presentation = buildEventPresentationState(event, {
        participationStatus: request?.status || null,
        studentCount: request ? 1 : 0,
      });
      if (request) {
        return {
          ...event,
          studentRequest: {
            status: request.status, // PENDING | APPROVED | ENROLLED | REJECTED
            requestId: request._id,
            requestedAt: request.requestedAt,
            approvedAt: request.approvedAt,
            rejectionReason: request.rejectionReason || null,
          },
          presentation,
        };
      }
      return {
        ...event,
        presentation,
      };
    });

    return NextResponse.json(
      {
        success: true,
        message: "Eligible events fetched successfully",
        data: eventsWithStatus,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/student/eligible-events error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Internal server error",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

function groupRequestsByEvent(requests = []) {
  const grouped = new Map();
  requests.forEach((request) => {
    const eventId = String(request.event || "");
    if (!eventId) return;
    grouped.set(eventId, [...(grouped.get(eventId) || []), request]);
  });
  return grouped;
}

function buildTeamKey(request) {
  return `${String(request.school?._id || request.school || "")}::${String(
    request.teamName || ""
  )
    .trim()
    .toLowerCase() || "default-team"}`;
}

function getCapacityUnitCount(event, requests = []) {
  return isTeamEventLike(event) ? new Set(requests.map(buildTeamKey)).size : requests.length;
}

function buildSchoolCapacity(event, requests = []) {
  const grouped = new Map();
  requests.forEach((request) => {
    const schoolId = String(request.school?._id || request.school || "");
    if (!schoolId) return;
    if (!grouped.has(schoolId)) {
      const participantSchool = (event.participants || []).find(
        (participant) => String(participant.school?._id || participant.school || "") === schoolId
      );
      grouped.set(schoolId, {
        schoolId,
        schoolName:
          participantSchool?.school?.schoolName ||
          request.school?.schoolName ||
          "Unknown School",
        requests: [],
      });
    }
    grouped.get(schoolId).requests.push(request);
  });

  return Array.from(grouped.values()).map((entry) => ({
    schoolId: entry.schoolId,
    schoolName: entry.schoolName,
    enrolled: getCapacityUnitCount(event, entry.requests),
  }));
}
