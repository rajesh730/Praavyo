"use client";

import AboutOrganizer from "@/components/organizer/AboutOrganizer";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { getEventStage } from "@/lib/events/eventUiStatus";
import { isAfterEndOfDay } from "@pravyo/core/eventDates";
import { eventTimeText } from "@/lib/events/eventWhen";
import { getEventNextActionLabel } from "@pravyo/core/eventWorkflow";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatDate as formatCalendarDate, formatWeekday } from "@/lib/shared/nepaliDate";

const TONES = { emerald: "badge-success", amber: "badge-warning", rose: "badge-danger" };

/** Top of an event page: what it is, where it stands, and what comes next. */
export default function EventInfoHeader({ event, capacityInfo, showNextStep = true }) {
  const { calendar } = useCalendarPreference();
  const formatDate = (date) => formatCalendarDate(date, calendar);

  const daysLeft = event.registrationDeadline
    ? Math.ceil((new Date(event.registrationDeadline) - new Date()) / (1000 * 60 * 60 * 24))
    : null;
  const closed = event.registrationDeadline ? isAfterEndOfDay(event.registrationDeadline) : false;
  const nextStep = showNextStep ? getEventNextActionLabel(event) : "";
  const stage = getEventStage(event, { capacityInfo });
  const isTeam = String(event.participationFormat || "").toUpperCase() === "TEAM";
  const facts = [
    ["Date", event.date ? formatDate(event.date) : "No date", event.date ? [formatWeekday(event.date, calendar), eventTimeText(event)].filter(Boolean).join(", ") : ""],
    ...(event.location ? [["Place", event.location, ""]] : []),
    [
      "Last day to join",
      event.registrationDeadline ? formatDate(event.registrationDeadline) : "No last day",
      daysLeft === null ? "" : closed ? "Closed" : daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : "Last day today",
    ],
    [
      "Joined",
      `${capacityInfo.filled || 0}${capacityInfo.total ? ` of ${capacityInfo.total}` : ""} ${isTeam ? "team" : "student"}${(capacityInfo.total || capacityInfo.filled) === 1 ? "" : "s"}`,
      capacityInfo.pending > 0 ? `${capacityInfo.pending} waiting` : "",
    ],
    ["Grades", gradeRangeText(event.eligibleGrades) || "Every grade", isTeam ? "In teams" : "One by one"],
  ];

  return (
    <header className="card p-4 text-ink sm:p-5">
      <div>
        <div className="flex items-start gap-3">
          {event.organizerBrand?.logoUrl && (
            <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-control border border-line bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={event.organizerBrand.logoUrl} alt={`${event.organizerBrand.name} logo`} className="h-full w-full object-contain p-1" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <span className={`badge ${event.resultsPublished ? "badge-success" : TONES[stage.tone] || "badge-brand"}`}>{stage.label}</span>
            <h1 className="mt-1 break-words">{event.title}</h1>
            {event.organizerBrand?.name && <p className="text-sm text-muted"><AboutOrganizer id={event.organizerBrand.id} name={event.organizerBrand.name} /></p>}
          </div>
        </div>
        {/* The next step is work for whoever runs the event, not for a student. */}
        {nextStep && <p className="mt-2 text-sm font-medium text-ink">Next: {nextStep}</p>}
        <dl className="m-0 mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-3 md:grid-cols-4">
          {facts.map(([name, value, note]) => (
            <div key={name} className="min-w-0">
              <dt className="text-xs text-muted">{name}</dt>
              <dd className="m-0 line-clamp-2 break-words text-sm font-semibold text-ink" title={value}>{value}</dd>
              {note && <dd className="m-0 text-xs text-muted">{note}</dd>}
            </div>
          ))}
        </dl>
      </div>
    </header>
  );
}
