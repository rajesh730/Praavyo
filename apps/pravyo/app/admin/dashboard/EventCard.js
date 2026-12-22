"use client";

import Link from "next/link";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";
import {
  formatEventWorkflowStatus,
  getEventNextActionLabel,
  getEventWorkflowStatus,
} from "@pravyo/core/eventWorkflow";
import { getEventDeletionPolicy } from "@/lib/events/eventDeletion";
import AppDate from "@/components/common/AppDate";
import EventListCard from "@/components/events/EventListCard";

function getEventUnitLabel(event) {
  return isTeamEventLike(event) ? "Teams" : "Students";
}

function getRegisteredCount(event) {
  return Number(event.studentCapacityCount ?? event.studentCount ?? 0) || 0;
}

function getSchoolCount(event) {
  return Number(event.schoolCount ?? event.participants?.length ?? 0) || 0;
}

function formatGradeSummary(grades = []) {
  const visibleGrades = grades.filter(Boolean);
  if (visibleGrades.length === 0) return "All grades";
  if (visibleGrades.length <= 2) return visibleGrades.join(", ");
  return `${visibleGrades.length} grades`;
}

export default function EventCard({
  event,
  onCancel,
  onPermanentDelete,
  isDeleting,
  onEdit,
  onUpdateStatus,
  actionMode = "manage",
}) {
  const isTeamEvent = isTeamEventLike(event);
  const eventState = String(event.lifecycleStatus || "ACTIVE").toUpperCase();
  const isCancelledState = eventState === "CANCELLED";
  const isOrganizerPending = event.status === "PENDING" && event.ownerType === "ORGANIZER";
  // Archived and cancelled are both terminal: managed the same way (restore /
  // permanently delete), and never editable.
  const isArchivedMode =
    actionMode === "archived" || eventState === "ARCHIVED" || isCancelledState;
  const policy = getEventDeletionPolicy(event);
  const isFinished =
    event.resultsPublished || eventState === "ARCHIVED";
  const registered = getRegisteredCount(event);
  const workflowStatus = getEventWorkflowStatus(event);
  const nextAction = getEventNextActionLabel(event);
  const gradeSummary = formatGradeSummary(event.eligibleGrades || []);
  const gradeTitle =
    event.eligibleGrades?.length > 0 ? event.eligibleGrades.join(", ") : "All grades";

  const steps = [
    {
      label: "Registration",
      active: ["OPEN_FOR_REGISTRATION", "REGISTRATION_CLOSED"].includes(
        workflowStatus
      ),
      complete: !["DRAFT", "OPEN_FOR_REGISTRATION"].includes(workflowStatus),
    },
    {
      label: "Review",
      active: Number(event.pendingEntryCount || 0) > 0,
      complete: Number(event.pendingEntryCount || 0) === 0,
    },
    {
      label: "Rounds",
      active: workflowStatus === "ROUND_ACTIVE",
      complete: ["RESULTS_DRAFT", "RESULTS_PUBLISHED", "COMPLETED"].includes(
        workflowStatus
      ),
    },
    {
      label: "Results",
      active: workflowStatus === "RESULTS_DRAFT",
      complete: workflowStatus === "RESULTS_PUBLISHED" || isFinished,
    },
    {
      label: "Completed",
      active: workflowStatus === "COMPLETED",
      complete: isFinished,
    },
  ];

  const exportToCSV = () => {
    if (!event.participants || event.participants.length === 0) return;

    const headers =
      "School Name,Contact Person,Phone,Expected Students,Joined Date,Notes";
    const rows = event.participants.map((participant) => {
      const schoolName = participant.school?.schoolName || "Unknown";
      const joinDate = new Date(participant.joinedAt).toLocaleDateString();
      return `"${schoolName}","${participant.contactPerson || ""}","${
        participant.contactPhone || ""
      }","${participant.expectedStudents || 0}","${joinDate}","${
        participant.notes || ""
      }"`;
    });

    const csvContent =
      "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute(
      "download",
      `${event.title.replace(/[^a-z0-9]/gi, "_")}_participants.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <EventListCard accent="purple">
      <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-6">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-w-0 break-words text-base">{event.title}</h3>
            {isOrganizerPending ? (
              <span className="badge badge-warning shrink-0">Waiting for review</span>
            ) : isCancelledState ? (
              <span className="badge badge-danger shrink-0">Cancelled</span>
            ) : eventState === "ARCHIVED" ? (
              <span className="badge badge-neutral shrink-0">Archived</span>
            ) : (
              <span className={`badge shrink-0 ${isFinished ? "badge-success" : "badge-brand"}`}>
                {formatEventWorkflowStatus(workflowStatus)}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">
            <AppDate value={event.date} fallback="No date" />, {isTeamEvent ? "teams" : "one by one"},{" "}
            <span title={gradeTitle}>{gradeSummary}</span>
          </p>
          <p className="mt-1 line-clamp-2 text-sm text-ink">{event.description}</p>
          <p className="mt-2 text-sm text-ink">
            <strong>{registered}</strong> {getEventUnitLabel(event).toLowerCase()} from <strong>{getSchoolCount(event)}</strong>{" "}
            {getSchoolCount(event) === 1 ? "school" : "schools"}. {event.approvedEntryCount ?? 0} approved,{" "}
            {event.pendingEntryCount ?? 0} waiting.
          </p>
          {!isArchivedMode && !isOrganizerPending && (
            <>
              <ol className="steps mt-3" aria-label="Progress">
              {steps.map((step) => (
                <li key={step.label} className={step.active ? "is-now" : step.complete ? "is-done" : ""} aria-current={step.active ? "step" : undefined}>
                  <span className="max-sm:sr-only">{step.label}</span>
                </li>
              ))}
            </ol>
              <p className="mt-1 text-sm text-muted">Next: {nextAction}</p>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2 lg:w-52 lg:flex-col">
          {isOrganizerPending ? (
            <Link href="/admin/dashboard?tab=approvals" className="btn btn-primary max-lg:w-full">
              Review
            </Link>
          ) : isArchivedMode ? (
            <button type="button" onClick={() => onUpdateStatus?.(event._id, "ACTIVE")} className="btn btn-primary max-lg:w-full">
              Restore event
            </button>
          ) : (
            <>
              <Link href={`/admin/events/${event._id}/manage?tab=registrations`} className="btn btn-primary max-lg:w-full">
                Manage event
              </Link>
              {actionMode !== "completed" && (
                <button type="button" onClick={() => onEdit?.(event)} className="btn btn-secondary max-lg:flex-1">
                  Edit
                </button>
              )}
              <Link href={`/admin/events/${event._id}/manage?tab=notices`} className="btn btn-secondary max-lg:flex-1">
                Notices
              </Link>
            </>
          )}
          {event.participants?.length > 0 && (
            <button type="button" onClick={exportToCSV} className="btn btn-secondary max-lg:flex-1">
              Export
            </button>
          )}
          {isArchivedMode ? (
            policy.canDelete ? (
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => onPermanentDelete?.(event)}
                className="btn btn-soft-danger max-lg:flex-1"
              >
                Delete forever
              </button>
            ) : (
              <span title={policy.deleteBlockedReason} className="self-center text-sm text-muted">
                Kept for records
              </span>
            )
          ) : (
            policy.canCancel && (
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => onCancel?.(event)}
                className="btn btn-soft-danger max-lg:flex-1"
              >
                Cancel event
              </button>
            )
          )}
        </div>
      </div>
    </EventListCard>
  );
}
