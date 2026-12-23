"use client";

import { CalendarDays as FaCalendarAlt, School as FaSchool, Trophy as FaTrophy } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import {
  getRegistrationCloseReason,
  getEventWorkflowStatus,
} from "@pravyo/core/eventWorkflow";

function readable(value) {
  const text = String(value).replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function EventOverviewTab({
  event,
  requests,
}) {
  const isTeamEvent =
    String(event?.participationFormat || "INDIVIDUAL").toUpperCase() === "TEAM";
  const countRequestUnits = (items = []) => {
    if (!isTeamEvent) return items.length;
    return new Set(
      items.map(
        (item) =>
          `${String(item.school?._id || item.school || "")}::${String(
            item.teamName || ""
          )
            .trim()
            .toLowerCase() || "default-team"}`
      )
    ).size;
  };
  const workflowStatus = getEventWorkflowStatus(event);
  const pendingCount = countRequestUnits(requests.PENDING || []);
  const registrationCloseReason = getRegistrationCloseReason(event);
  const registrationClosed = Boolean(registrationCloseReason);
  const timeline = [
    ["Registration Open", event.createdAt || event.date, !["DRAFT"].includes(workflowStatus)],
    ["Registration Closed", event.registrationDeadline, !["DRAFT", "OPEN_FOR_REGISTRATION"].includes(workflowStatus)],
    ["Rounds Running", event.date, ["ROUND_ACTIVE", "RESULTS_DRAFT", "RESULTS_PUBLISHED", "COMPLETED"].includes(workflowStatus)],
    ["Results Review", null, ["RESULTS_DRAFT", "RESULTS_PUBLISHED", "COMPLETED"].includes(workflowStatus)],
    ["Results Published", null, ["RESULTS_PUBLISHED", "COMPLETED"].includes(workflowStatus)],
    ["Completed", null, workflowStatus === "COMPLETED"],
  ];
  const detailItems = [
    ["Organized By", event.school?.schoolName || event.school?.name || event.organizerBrand?.name || "Praavyo", FaSchool],
    ["Event Type", readable(event.eventType || "Competition"), FaTrophy],
    ...(event.createdAt ? [["Created On", <AppDate key="created" value={event.createdAt} />, FaCalendarAlt]] : []),
  ];

  return (
    <div className="space-y-4">
      {event.description && <p className="max-w-3xl whitespace-pre-line text-sm leading-6 text-ink">{event.description}</p>}

      <div>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-4 font-semibold text-ink">Event Details</h3>
            <div className="space-y-4">
              {detailItems.map(([label, value, Icon]) => (
                <div key={label} className="flex gap-3 text-sm">
                  <Icon className="mt-1 shrink-0 text-brand-strong" />
                  <div>
                    <p className="text-muted">{label}</p>
                    <p className="font-semibold text-ink">{value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-line pt-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            <h3 className="mb-4 font-semibold text-ink">Timeline</h3>
            <div className="space-y-4">
              {timeline.map(([label, date, complete]) => (
                <div key={label} className="flex items-start gap-3 text-sm">
                  <span
                    className={`mt-1 h-3 w-3 rounded-full ${
                      complete ? "bg-success" : "bg-line"
                    }`}
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-4">
                      <p className="font-semibold text-ink">{label}</p>
                      <p className="text-xs text-muted">
                        {date ? <AppDate value={date} /> : complete ? "Done" : "Pending"}
                      </p>
                    </div>
                    {label === "Registration Closed" && (
                      <p className="mt-1 text-xs text-muted">
                        {complete
                          ? registrationCloseReason === "EVENT_DATE"
                            ? "Expired after the event date"
                            : "Closed"
                          : registrationClosed
                          ? registrationCloseReason === "EVENT_DATE"
                            ? "Expired after the event date"
                            : "Closed"
                          : "Still accepting entries"}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {pendingCount > 0 && (
        <p className="text-sm font-medium text-warning">
          {pendingCount} request{pendingCount === 1 ? "" : "s"} to answer.
        </p>
      )}
    </div>
  );
}
