import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import ParticipationRequest from "@/models/ParticipationRequest";
import { ensureSchoolInvitationForEvent, notifyOrganizerEventUpdate } from "@/lib/events/eventInvitations";
import { isAfterEndOfDay, isBeforeToday } from "@pravyo/core/eventDates";
import { buildInvitationLifecycle, recordLifecycleAudit } from "@/lib/shared/lifecycle";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";
import { publishEventRealtimeUpdate } from "@/lib/events/eventRealtime";
import { removeStudentsFromCompetition } from "@/lib/events/competitionFlow";
import { describeEventForFamilies } from "@/lib/events/eventCatalog";
import { notifyEventRemoval, registeredStudentIds } from "@/lib/notifications/eventRegistrationNotifications";
import { ensureEventNotice } from "@/lib/events/eventNotices";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { getRegistrationLockMessage } from "@pravyo/core/eventWorkflow";

export const dynamic = "force-dynamic";

export async function GET(req, props) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "SCHOOL_ADMIN") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = await props.params;
    await connectDB();

    const invitation = await ensureSchoolInvitationForEvent(
      params.id,
      session.user.id
    );

    if (!invitation) {
      return NextResponse.json(
        { message: "Invitation not found" },
        { status: 404 }
      );
    }

    const invitationObject =
      typeof invitation.toObject === "function" ? invitation.toObject() : invitation;

    return NextResponse.json(
      {
        invitation: {
          ...invitationObject,
          lifecycle: buildInvitationLifecycle(invitationObject),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Fetch School Invitation Error:", error);
    return NextResponse.json(
      { message: "Internal Server Error", error: error.message },
      { status: 500 }
    );
  }
}

// Toggle the per-school "let students register themselves" setting for a
// PLATFORM event. Only an approved school may enable it; disabling keeps any
// existing student self-registrations and simply blocks new ones.
export async function PATCH(req, props) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "SCHOOL_ADMIN") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = await props.params;
    const body = await req.json().catch(() => ({}));
    const enabled = Boolean(body.studentSelfRegistration);

    await connectDB();

    const invitation = await ensureSchoolInvitationForEvent(
      params.id,
      session.user.id
    );

    if (!invitation || invitation.status === "WITHDRAWN") {
      return NextResponse.json(
        { message: "Invitation not found" },
        { status: 404 }
      );
    }

    if (enabled && invitation.status !== "APPROVED") {
      return NextResponse.json(
        {
          message:
            "Approve this event for your school before letting students register themselves.",
        },
        { status: 400 }
      );
    }

    invitation.studentSelfRegistration = enabled;
    await invitation.save();

    const event = await Event.findById(params.id).select(
      "title eventScope lifecycleStatus status"
    );

    publishEventRealtimeUpdate("school-event-invitation-updated", {
      event,
      eventId: params.id,
      schoolId: session.user.id,
      eventScope: event?.eventScope,
      status: invitation.status,
    });

    return NextResponse.json(
      {
        message: enabled
          ? "Students at your school can now register themselves for this event."
          : "Student self-registration turned off. Students already registered stay registered.",
        studentSelfRegistration: invitation.studentSelfRegistration,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Toggle Student Self-Registration Error:", error);
    return NextResponse.json(
      { message: "Internal Server Error", error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(req, props) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "SCHOOL_ADMIN") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = await props.params;
    const body = await req.json();
    const action = String(body.action || "").toLowerCase();

    if (!["approve", "disapprove", "decline"].includes(action)) {
      return NextResponse.json(
        { message: "Action must be approve or disapprove" },
        { status: 400 }
      );
    }

    await connectDB();

    const invitation = await ensureSchoolInvitationForEvent(
      params.id,
      session.user.id
    );

    if (!invitation || invitation.status === "WITHDRAWN") {
      return NextResponse.json(
        { message: "Invitation not found" },
        { status: 404 }
      );
    }

    const event = await Event.findById(params.id).select(
      "title description date startTime endTime location registrationDeadline registrationClosedAt registrationClosedReason eligibleGrades eventScope eventWorkflowStatus resultsPublished lifecycleStatus status ownerType ownerId createdBy"
    );
    if (!event) {
      return NextResponse.json({ message: "Event not found" }, { status: 404 });
    }

    const isEventPassed = isBeforeToday(event.date);
    const isRegistrationClosed = event.registrationDeadline
      ? isAfterEndOfDay(event.registrationDeadline)
      : false;

    const registrationLockMessage = getRegistrationLockMessage(event, "join");
    if (action === "approve" && (isEventPassed || isRegistrationClosed || registrationLockMessage)) {
      return NextResponse.json(
        {
          message: registrationLockMessage ||
            "This event can no longer be approved because the event date or registration deadline has passed.",
        },
        { status: 400 }
      );
    }

    let withdrawnCount = 0;
    let withdrawnStudents = [];
    if (action !== "approve") {
      const activeParticipationCount = await ParticipationRequest.countDocuments({
        event: params.id,
        school: session.user.id,
        status: { $in: ["PENDING", "APPROVED", "ENROLLED"] },
      });

      if (activeParticipationCount > 0 && (isEventPassed || isRegistrationClosed || registrationLockMessage)) {
        return NextResponse.json(
          {
            message:
              "Joining is closed and your students are on the list, so your school can no longer leave this event.",
          },
          { status: 400 }
        );
      }

      if (activeParticipationCount > 0) {
        withdrawnStudents = await registeredStudentIds(params.id, session.user.id);
        const result = await ParticipationRequest.deleteMany({
          event: params.id,
          school: session.user.id,
          status: { $in: ["PENDING", "APPROVED", "ENROLLED", "REJECTED"] },
        });
        withdrawnCount = result.deletedCount || 0;

        await removeStudentsFromCompetition({ eventId: params.id, studentIds: withdrawnStudents });
        await Event.updateOne(
          { _id: params.id },
          { $pull: { participants: { school: session.user.id } } }
        );
      }
    }

    const now = new Date();
    const before = {
      status: invitation.status,
      decisionAt: invitation.decisionAt,
      reason: invitation.reason,
    };
    invitation.status = action === "approve" ? "APPROVED" : "DISAPPROVED";
    invitation.readAt = invitation.readAt || now;
    invitation.decisionAt = now;
    invitation.decisionBy = session.user.id;
    invitation.reason = body.reason || "";

    await invitation.save();
    await recordLifecycleAudit({
      entityType: "EventSchoolInvitation",
      entityId: invitation._id,
      action: invitation.status,
      session,
      reason: invitation.reason,
      before,
      after: {
        status: invitation.status,
        decisionAt: invitation.decisionAt,
        reason: invitation.reason,
      },
    });

    publishWorkIndicatorsUpdate("school-event-invitation-updated", {
      schoolId: String(session.user.id),
      eventId: String(params.id),
      status: invitation.status,
    });

    if (invitation.status === "APPROVED") {
      try {
        await ensureEventNotice({
          event,
          schoolId: session.user.id,
          authorId: session.user.id,
          // Read by families as much as students: say what it is and when.
          title: `New event: ${event.title}`,
          content: describeEventForFamilies(event),
        });
      } catch (noticeError) {
        console.error("Create Platform Event Student Notice Error:", noticeError);
      }
    }

    if (withdrawnStudents.length) {
      runAfterResponse(() =>
        notifyEventRemoval({ event, schoolId: session.user.id, studentIds: withdrawnStudents, schoolLeft: true })
      );
    }

    if (event.ownerType === "ORGANIZER") {
      runAfterResponse(() =>
        notifyOrganizerEventUpdate(event, {
          kind: invitation.status === "APPROVED" ? "SCHOOL_APPROVED" : "SCHOOL_DISAPPROVED",
          schoolName: session.user.schoolName || session.user.name || "A school",
        })
      );
    }

    publishEventRealtimeUpdate("school-event-invitation-updated", {
      event,
      eventId: params.id,
      schoolId: session.user.id,
      eventScope: event.eventScope,
      status: invitation.status,
    });

    const populatedInvitation = await EventSchoolInvitation.findById(
      invitation._id
    )
      .populate({
        path: "event",
        select:
          "title description date eventType visibility registrationDeadline registrationClosedAt registrationClosedReason maxParticipants maxParticipantsPerSchool participationFormat minTeamSize maxTeamSize eligibleGrades eventScope lifecycleStatus status",
      })
      .lean();

    const invitationWithLifecycle = {
      ...populatedInvitation,
      lifecycle: buildInvitationLifecycle(populatedInvitation),
    };

    return NextResponse.json(
      {
        message:
          invitation.status === "APPROVED"
            ? "Event approved for your school"
            : withdrawnCount > 0
            ? `Event disapproved for your school and ${withdrawnCount} team registration${withdrawnCount === 1 ? "" : "s"} withdrawn.`
            : "Event disapproved for your school",
        invitation: invitationWithLifecycle,
        withdrawnCount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update School Invitation Error:", error);
    return NextResponse.json(
      { message: "Internal Server Error", error: error.message },
      { status: 500 }
    );
  }
}
