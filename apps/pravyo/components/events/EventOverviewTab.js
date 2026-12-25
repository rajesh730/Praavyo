"use client";

import AppDate from "@/components/common/AppDate";
import { getRegistrationCloseReason, getEventWorkflowStatus } from "@pravyo/core/eventWorkflow";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";

const teamOf = (request) => `${request.school?._id || request.school || ""}:${String(request.teamName || "").trim().toLowerCase()}`;

/** What the event is about, and how far it is. */
export default function EventOverviewTab({ event, requests, roundsSummary = null, certificatesIssued = 0 }) {
  const waiting = requests.PENDING || [];
  const waitingCount = isTeamEventLike(event) ? new Set(waiting.map(teamOf)).size : waiting.length;
  const workflowStatus = getEventWorkflowStatus(event);
  const started = ["ROUND_ACTIVE", "RESULTS_DRAFT", "RESULTS_PUBLISHED", "COMPLETED"].includes(workflowStatus);
  const published = Boolean(event.resultsPublished) || ["RESULTS_PUBLISHED", "COMPLETED"].includes(workflowStatus);
  const steps = [
    { name: "Joining closed", date: event.registrationDeadline, done: Boolean(getRegistrationCloseReason(event)) || started || published },
    {
      name: "Rounds",
      date: event.date,
      done: workflowStatus === "RESULTS_DRAFT" || published,
      note: roundsSummary?.total > 0 && `${roundsSummary.completed} of ${roundsSummary.total} finished`,
    },
    { name: "Results published", done: published, note: certificatesIssued > 0 && `${certificatesIssued} certificate${certificatesIssued === 1 ? "" : "s"} given` },
  ];

  return (
    <div className="space-y-4">
      {waitingCount > 0 && <p className="text-sm font-medium text-warning">{waitingCount} request{waitingCount === 1 ? "" : "s"} to answer.</p>}
      {event.description && <p className="max-w-3xl whitespace-pre-line text-sm leading-6 text-ink">{event.description}</p>}
      <ul className="m-0 max-w-xl list-none space-y-3 p-0">
        {steps.map(({ name, date, done, note }) => (
          <li key={name} className="flex items-center gap-3 text-sm">
            <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ${done ? "bg-success" : "bg-line-strong"}`} />
            <span className="flex-1 font-semibold text-ink">{name}</span>
            <span className="text-right text-muted">{note || (done ? "Done" : date ? <AppDate value={date} /> : "Not yet")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
