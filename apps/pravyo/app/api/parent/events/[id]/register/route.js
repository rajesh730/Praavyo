import connectDB from "@/lib/infrastructure/db";
import Event from "@/models/Event";
import {
  successResponse,
  errorResponse,
  validationError,
  internalServerError,
} from "@/lib/infrastructure/apiResponse";
import { requireParentChild } from "@/lib/parents/parentAccess";
import { notifyOrganizerOfEntries } from "@/lib/notifications/organizerInbox";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { getRegistrationLockMessage } from "@pravyo/core/eventWorkflow";
import { joinedEventIds } from "@/lib/events/eventInvitations";
import { publishEventRealtimeUpdate } from "@/lib/events/eventRealtime";
import { enterSchoolStudent, leaveSchoolEntry } from "@/lib/events/schoolEntry";
import { notifyFamilyEntry, notifyFamilyLeft } from "@/lib/notifications/eventRegistrationNotifications";
import {
  acquireEventCapacityLock,
  EventCapacityBusyError,
  releaseEventCapacityLock,
} from "@/lib/events/eventCapacityLock";

export const dynamic = "force-dynamic";

/**
 * A parent enters their child (§12), or takes them out again.
 *
 * The child goes straight onto the participation list; the school does not
 * approve it, but can take the child off (owner, 2026-12-23). Grade, last day
 * and limits are checked here, because nobody checks them afterwards.
 *
 * Requires `canRegisterEvents`, so a guardian the school has restricted cannot
 * commit the child to anything (§20).
 */
async function changeEntry(request, { params }, change) {
  let lock = null;
  let eventId = "";
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const access = await requireParentChild(body.studentId, "canRegisterEvents");
    if (access.error) return access.error;
    const { student } = access;
    const schoolId = student.school?._id || student.school;

    await connectDB();

    // The school's own events, and those of others it decided to take part in.
    const joined = (await joinedEventIds(schoolId)).map(String);
    const found = await Event.findOne({
      _id: id,
      status: "APPROVED",
      lifecycleStatus: "ACTIVE",
      ...(joined.includes(String(id)) ? {} : { eventScope: "SCHOOL", school: schoolId }),
    }).select("_id").lean();
    if (!found) return errorResponse(404, "Event not found", "NOT_FOUND");

    const taken = await acquireEventCapacityLock(id);
    lock = taken.token;
    eventId = id;
    return await change({ ...access, event: taken.event, schoolId });
  } catch (err) {
    if (err instanceof EventCapacityBusyError) return errorResponse(409, err.message);
    // The unique index on (student, event, school) is the last line of defence
    // against a double tap.
    if (err?.code === 11000) {
      return successResponse(200, "Already registered", { status: "APPROVED", alreadyRegistered: true });
    }
    console.error("/api/parent/events/[id]/register error:", err);
    return internalServerError("Failed to change the registration");
  } finally {
    if (lock) {
      await releaseEventCapacityLock(eventId, lock).catch((error) =>
        console.error("Failed to release event capacity lock:", error)
      );
    }
  }
}

export async function POST(request, props) {
  return changeEntry(request, props, async ({ parent, student, context, event, schoolId }) => {
    const lockMessage = getRegistrationLockMessage(event, "register");
    if (lockMessage) return validationError(lockMessage);

    const result = await enterSchoolStudent({
      event,
      student,
      schoolId,
      contact: { contactPerson: parent.name, contactPhone: parent.phone || "" },
    });
    if (result.status !== 200) return errorResponse(result.status, result.message, result.code);

    if (result.joined) {
      publishEventRealtimeUpdate("participation-updated", { event, schoolId, studentId: student._id });
      runAfterResponse(() => Promise.all([notifyFamilyEntry({ event, student, schoolId, parent }), notifyOrganizerOfEntries({ event })]));
    }
    return successResponse(result.joined ? 201 : 200, result.joined ? "Registered" : "Already registered", {
      status: result.data.status,
      alreadyRegistered: !result.joined,
      child: { id: context.studentId, name: student.name },
    });
  });
}

export async function DELETE(request, props) {
  return changeEntry(request, props, async ({ parent, student, event, schoolId }) => {
    const lockMessage = getRegistrationLockMessage(event, "cancel the registration");
    if (lockMessage) return validationError(lockMessage);
    if (String(event.participationFormat || "").toUpperCase() === "TEAM") {
      return validationError("This is a team event. Please ask the school to change the team.");
    }

    const result = await leaveSchoolEntry({ event, student, schoolId });
    if (result.status !== 200) return errorResponse(result.status, result.message);

    publishEventRealtimeUpdate("participation-withdrawn", { event, schoolId, studentId: student._id });
    runAfterResponse(() => Promise.all([notifyFamilyLeft({ event, student, schoolId, parent }), notifyOrganizerOfEntries({ event, left: true })]));
    return successResponse(200, "Registration cancelled", result.data);
  });
}
