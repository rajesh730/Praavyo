import { isAfterEndOfDay } from "./eventDates.js";

export const EVENT_WORKFLOW_STATUSES = [
  "DRAFT",
  "OPEN_FOR_REGISTRATION",
  "REGISTRATION_CLOSED",
  "ROUND_ACTIVE",
  "RESULTS_DRAFT",
  "RESULTS_PUBLISHED",
  "COMPLETED",
  "ARCHIVED",
  "CANCELLED",
];

export function normalizeEventWorkflowStatus(value) {
  return EVENT_WORKFLOW_STATUSES.includes(value) ? value : "DRAFT";
}

/** Registration closes at the first real closing condition. */
export function getRegistrationCloseReason(event, now = new Date()) {
  if (!event) return "NOT_FOUND";
  const lifecycleStatus = String(event.lifecycleStatus || "ACTIVE").toUpperCase();
  if (["ARCHIVED", "CANCELLED", "COMPLETED"].includes(lifecycleStatus)) {
    return lifecycleStatus;
  }
  if (event.registrationDeadline && isAfterEndOfDay(event.registrationDeadline, now)) {
    return "DEADLINE";
  }
  if (event.date && isAfterEndOfDay(event.date, now)) return "EVENT_DATE";
  if (event.registrationClosedAt) return "ORGANIZER";
  if (event.resultsPublished) return "RESULTS";
  if (["ROUND_ACTIVE", "RESULTS_DRAFT", "RESULTS_PUBLISHED"].includes(
    normalizeEventWorkflowStatus(event.eventWorkflowStatus)
  )) {
    return "EVENT_STARTED";
  }
  return "";
}

export function canReopenRegistration(event, now = new Date()) {
  const source = typeof event?.toObject === "function" ? event.toObject() : event;
  const withoutManualClose = source
    ? {
        ...source,
        registrationClosedAt: null,
      }
    : event;
  return (
    event?.status === "APPROVED" &&
    event?.registrationClosedReason === "ORGANIZER" &&
    getRegistrationCloseReason(withoutManualClose, now) === ""
  );
}

export function getRegistrationWorkflowStatus(event, now = new Date()) {
  if (!event || event.status !== "APPROVED") return "DRAFT";
  if (getRegistrationCloseReason(event, now)) return "REGISTRATION_CLOSED";
  return "OPEN_FOR_REGISTRATION";
}

export function canAcceptRegistrations(event, now = new Date()) {
  const storedStatus = normalizeEventWorkflowStatus(event?.eventWorkflowStatus);
  const workflowStatus =
    event?.status === "APPROVED" &&
    ["DRAFT", "OPEN_FOR_REGISTRATION", "REGISTRATION_CLOSED"].includes(storedStatus)
      ? getRegistrationWorkflowStatus(event, now)
      : storedStatus || getRegistrationWorkflowStatus(event, now);
  return ["OPEN_FOR_REGISTRATION"].includes(workflowStatus);
}

export function getEventWorkflowStatus(event, now = new Date()) {
  const storedStatus = normalizeEventWorkflowStatus(event?.eventWorkflowStatus);
  if (
    ["DRAFT", "OPEN_FOR_REGISTRATION", "REGISTRATION_CLOSED"].includes(
      storedStatus
    )
  ) {
    const registrationStatus = getRegistrationWorkflowStatus(event, now);
    // Once the registration deadline passes, the event automatically leaves
    // registration and enters the live/rounds phase — even before Round 1 is
    // created — so the student view, tabs, and gates stop showing "Registration".
    return registrationStatus;
  }
  return storedStatus;
}

// True once the event has left registration and entered the live/rounds phase:
// either explicitly started by the organizer (stored status) or automatically
// after the registration deadline passes.
export function isEventLive(event, now = new Date()) {
  const storedStatus = normalizeEventWorkflowStatus(event?.eventWorkflowStatus);
  if (
    ["REGISTRATION_CLOSED", "ROUND_ACTIVE", "RESULTS_DRAFT", "RESULTS_PUBLISHED", "COMPLETED"].includes(
      storedStatus
    )
  ) {
    return true;
  }
  return getRegistrationWorkflowStatus(event, now) === "REGISTRATION_CLOSED";
}

// Single gate for creating/managing rounds. Rounds can only exist once the event
// is live, which is what keeps "rounds running" from ever coexisting with
// "registration open".
export function canCreateRounds(event, now = new Date()) {
  const lifecycleStatus = String(event?.lifecycleStatus || "ACTIVE").toUpperCase();
  if (["ARCHIVED", "CANCELLED", "COMPLETED"].includes(lifecycleStatus)) {
    return false;
  }
  if (event?.resultsPublished) return false;
  return isEventLive(event, now);
}

export function formatEventWorkflowStatus(value) {
  const labels = {
    DRAFT: "Draft",
    OPEN_FOR_REGISTRATION: "Registration Open",
    REGISTRATION_CLOSED: "Registration Closed",
    ROUND_ACTIVE: "Rounds Running",
    RESULTS_DRAFT: "Results Review",
    RESULTS_PUBLISHED: "Results Published",
    COMPLETED: "Completed",
    ARCHIVED: "Archived",
    CANCELLED: "Cancelled",
  };
  return labels[String(value || "DRAFT").toUpperCase()] || "Draft";
}

// Workflow stages that mean the competition has moved past registration — once
// here, the participant list is frozen no matter how long the event runs.
const STARTED_WORKFLOW_STATUSES = [
  "ROUND_ACTIVE",
  "RESULTS_DRAFT",
  "RESULTS_PUBLISHED",
  "COMPLETED",
];

/**
 * Single source of truth for whether participants can still be added/changed.
 * Returns a human-readable reason when registration is locked, or "" when open.
 *
 * Registration is gated on lifecycle + workflow stage + the (optional)
 * registration deadline — deliberately NOT on the event `date`, so a
 * long-running event stays correct: it closes when the deadline passes or the
 * competition starts (whichever comes first), not when the event day arrives.
 */
export function getRegistrationLockMessage(event, action = "change participation", now = new Date()) {
  const lifecycleStatus = String(event?.lifecycleStatus || "ACTIVE").toUpperCase();

  if (lifecycleStatus === "ARCHIVED") {
    return "This event is archived. Registration changes are locked.";
  }
  if (lifecycleStatus === "CANCELLED") {
    return "This event has been cancelled. Registration is closed.";
  }
  if (lifecycleStatus === "COMPLETED") {
    return "This event is completed. Registration changes are locked.";
  }

  if (event?.resultsPublished) {
    return `Cannot ${action}. Results are published, so the participant list is locked.`;
  }

  const resolvedStatus = getEventWorkflowStatus(event, now);

  if (STARTED_WORKFLOW_STATUSES.includes(resolvedStatus)) {
    return `Cannot ${action}. The competition has already started, so the participant list is locked.`;
  }

  const closeReason = getRegistrationCloseReason(event, now);
  if (closeReason === "EVENT_DATE") {
    return `Cannot ${action}. Registration expired because the event date (${new Date(
      event.date
    ).toLocaleDateString()}) has passed.`;
  }

  if (closeReason === "DEADLINE") {
    return `Cannot ${action}. The registration deadline (${new Date(
      event.registrationDeadline
    ).toLocaleDateString()}) has passed.`;
  }

  if (closeReason === "ORGANIZER") {
    return `Cannot ${action}. The organizer has closed registration for this event.`;
  }

  if (closeReason === "EVENT_STARTED") {
    return `Cannot ${action}. The event has started, so the participant list is locked.`;
  }

  if (!canAcceptRegistrations(event)) {
    return `Cannot ${action}. This event is not open for registration.`;
  }

  return "";
}

export function isRegistrationOpen(event, now = new Date()) {
  return getRegistrationLockMessage(event, "change participation", now) === "";
}

export function getEventNextActionLabel(event) {
  const workflowStatus = getEventWorkflowStatus(event);
  if (event?.resultsPublished) return "";
  // Its day is over and nobody closed it.
  if (
    ["OPEN_FOR_REGISTRATION", "REGISTRATION_CLOSED", "ROUND_ACTIVE", "RESULTS_DRAFT"].includes(workflowStatus) &&
    event?.status === "APPROVED" &&
    event?.date &&
    isAfterEndOfDay(event.date)
  ) {
    return "Publish the results, or cancel it if it did not happen";
  }
  const actions = {
    DRAFT: "Publish when setup is complete",
    OPEN_FOR_REGISTRATION: "Review registrations",
    REGISTRATION_CLOSED: "Start or manage rounds",
    ROUND_ACTIVE: "Manage round progress",
    RESULTS_DRAFT: "Review and publish results",
    RESULTS_PUBLISHED: "",
    COMPLETED: "",
    ARCHIVED: "Restore or keep in history",
    CANCELLED: "Cancelled — restore or delete",
  };
  return actions[workflowStatus] ?? "";
}
