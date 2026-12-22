import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { canReopenRegistration, getRegistrationCloseReason, getRegistrationWorkflowStatus } from "@pravyo/core/eventWorkflow";
import { publishEventRealtimeUpdate } from "@/lib/events/eventRealtime";
import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import { sendAccountPush } from "@pravyo/platform/webPush";

export const dynamic = "force-dynamic";

export const PUT = defineRoute(
  { roles: ["ORGANIZER", "SUPER_ADMIN"], errorMessage: "Could not update registration" },
  async ({ request, params, session }) => {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "").toLowerCase();
    if (!["close", "reopen"].includes(action)) {
      throw new APIError("Choose close or reopen registration", 400, "VALIDATION_ERROR");
    }

    const event = await Event.findById(params.id);
    if (!event) throw new APIError("Event not found", 404, "NOT_FOUND");
    if (event.eventScope !== "PLATFORM") {
      throw new APIError("Only platform event registration can be controlled here", 400, "INVALID_EVENT");
    }

    const isOwner = event.ownerType === "ORGANIZER" && String(event.ownerId || event.createdBy) === String(session.user.id);
    if (session.user.role !== "SUPER_ADMIN" && !isOwner) {
      throw new APIError("You cannot control registration for this event", 403, "FORBIDDEN");
    }

    if (action === "close") {
      if (event.status !== "APPROVED") {
        throw new APIError("Approve the event before closing registration", 400, "EVENT_NOT_APPROVED");
      }
      const reason = getRegistrationCloseReason(event);
      if (reason) {
        throw new APIError(
          reason === "EVENT_DATE"
            ? "Registration has already expired because the event date has passed"
            : reason === "DEADLINE"
            ? "Registration has already closed because the deadline has passed"
            : "Registration is already closed",
          409,
          "REGISTRATION_CLOSED"
        );
      }
      event.registrationClosedAt = new Date();
      event.registrationClosedBy = session.user.id;
      event.registrationClosedReason = "ORGANIZER";
      event.eventWorkflowStatus = "REGISTRATION_CLOSED";
    } else {
      if (!canReopenRegistration(event)) {
        throw new APIError(
          "Registration can only be reopened when the organizer closed it early and the event date and deadline have not passed",
          409,
          "REGISTRATION_CANNOT_REOPEN"
        );
      }
      event.registrationClosedAt = null;
      event.registrationClosedBy = null;
      event.registrationClosedReason = "";
      event.eventWorkflowStatus = "OPEN_FOR_REGISTRATION";
    }

    await event.save();

    const schoolIds = await EventSchoolInvitation.find({
      event: event._id,
      status: { $in: ["PENDING", "APPROVED"] },
    }).distinct("school");
    const closed = action === "close";
    if (schoolIds.length > 0) {
      runAfterResponse(() =>
        sendAccountPush(
          { role: "SCHOOL_ADMIN", accountIds: schoolIds.map(String) },
          {
            notificationId: `event-registration-${closed ? "closed" : "reopened"}-${String(event._id)}`,
            title: closed ? "Registration closed" : "Registration reopened",
            body: closed
              ? `${event.title}: no new students or teams can be added.`
              : `${event.title}: your school can add participants again while registration is open.`,
            href: "/school/dashboard?tab=platform-events",
          }
        )
      );
    }

    publishEventRealtimeUpdate("event-registration-updated", { event });
    return successResponse(200, closed ? "Registration closed" : "Registration reopened", {
      event,
      registrationStatus: getRegistrationWorkflowStatus(event),
    });
  }
);
