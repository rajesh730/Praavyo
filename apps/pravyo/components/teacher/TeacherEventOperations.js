"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async event-operation loading. */

import { readJson } from "@/lib/client/readJson";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { CalendarDays } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import EventFilterBar from "@/components/events/EventFilterBar";
import EventCard from "@/components/events/EventCard";
import useShowMore from "@pravyo/ui/showMore";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { entriesText, eventBadge } from "@/lib/events/eventBadge";
import { getEventPublicStatus } from "@/lib/events/eventUiStatus";
import { getEventNextActionLabel } from "@pravyo/core/eventWorkflow";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";

function roundStats(round) {
  const participants = round.participants || [];
  return {
    total: participants.length,
    submitted: participants.filter(
      (participant) =>
        participant.status === "SUBMITTED" ||
        Boolean(participant.submission?.submissionUrl)
    ).length,
    selected: participants.filter((participant) =>
      ["SELECTED", "FINALIST", "WINNER", "RUNNER_UP", "THIRD_PLACE"].includes(
        participant.status
      )
    ).length,
  };
}

function getActiveRound(rounds) {
  return (
    rounds.find((round) =>
      ["OPEN_FOR_SUBMISSION", "IN_PROGRESS", "JUDGING"].includes(round.status)
    ) ||
    rounds.find((round) => round.status !== "COMPLETED") ||
    rounds[rounds.length - 1]
  );
}

function nextRoundAction(round) {
  if (!round) return "Create rounds from the event management workspace.";
  const stats = roundStats(round);
  if (stats.total === 0) return "Generate participants for this round.";
  if (round.mode === "ONLINE_SUBMISSION" && stats.submitted === 0) {
    return "Watch for submissions.";
  }
  if (["OPEN_FOR_SUBMISSION", "IN_PROGRESS", "JUDGING"].includes(round.status)) {
    return "Review submissions or attendance and mark selected students.";
  }
  if (round.status === "SHORTLIST_PUBLISHED") {
    return "Move selected students forward or prepare final results.";
  }
  return "Check notices, participants, and upcoming schedule.";
}

/**
 * Live / Upcoming / Completed for the tabs. Not getEventPublicStatus: that one
 * only calls PLATFORM events with public results "completed", so a school
 * event with published results would sit under Live.
 */
export function statusKey(event) {
  const workflow = String(event.eventWorkflowStatus || "").toUpperCase();
  const lifecycle = String(event.lifecycleStatus || "ACTIVE").toUpperCase();
  if (
    event.resultsPublished ||
    ["RESULTS_PUBLISHED", "COMPLETED"].includes(workflow) ||
    ["COMPLETED", "CANCELLED", "ARCHIVED"].includes(lifecycle)
  ) {
    return "completed";
  }
  if (["ROUND_ACTIVE", "RESULTS_DRAFT"].includes(workflow)) return "live";
  // Not started yet: its date (or registration) is still ahead.
  return getEventPublicStatus(event).key === "registration-open" ? "registration-open" : "live";
}

/** One event for a teacher; the ones their school gave them can be managed. */
export function TeacherEventCard({ event, rounds }) {
  const joined = event.studentCount || event.studentCapacityCount || 0;
  const round = event.canManage && !event.resultsPublished ? getActiveRound(rounds) : null;
  const next = !event.canManage ? "" : round ? nextRoundAction(round) : getEventNextActionLabel(event);
  const href = event.canManage ? `/school/events/${event._id}/manage` : undefined;
  return (
    <EventCard
      event={event}
      href={href}
      status={eventBadge(event)}
      details={[gradeRangeText(event.eligibleGrades), event.eventScope === "PLATFORM" && "with other schools"]}
      action={href && <Link href={href} className="btn btn-primary">Manage event</Link>}
    >
      {joined > 0 && <p>{entriesText(event, joined)} joined</p>}
      {round && <p className="text-ink"><strong>Round {round.roundNumber}</strong> {round.title}</p>}
      {next && <p>Next: {next}</p>}
    </EventCard>
  );
}

export default function TeacherEventOperations() {
  const [events, setEvents] = useState([]);
  const [roundsByEvent, setRoundsByEvent] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useRememberedState("teacher-events:filter", "MINE");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useRememberedState("teacher-events:type", "");
  const [gradeFilter, setGradeFilter] = useRememberedState("teacher-events:grade", "");

  const loadEvents = useCallback(async () => {
    try {
      const res = await fetch("/api/events", { cache: "no-store" });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.message || "Failed to load events");

      // Events the school gave this teacher come first; the rest are listed
      // for information only.
      const loadedEvents = [...(data.events || [])].sort(
        (a, b) => Number(Boolean(b.canManage)) - Number(Boolean(a.canManage))
      );
      setEvents(loadedEvents);

      // Round details are only readable by the teachers managing the event.
      const roundResults = await Promise.all(
        loadedEvents.filter((event) => event.canManage).slice(0, 8).map(async (event) => {
          try {
            const roundRes = await fetch(`/api/events/${event._id}/rounds`, {
              cache: "no-store",
            });
            const roundData = await readJson(roundRes);
            return [
              event._id,
              roundRes.ok && Array.isArray(roundData.rounds)
                ? roundData.rounds
                : [],
            ];
          } catch {
            return [event._id, []];
          }
        })
      );

      setRoundsByEvent(Object.fromEntries(roundResults));
    } catch (loadError) {
      setError(loadError.message);
      setEvents([]);
      setRoundsByEvent({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  // The school can add or remove this teacher from an event at any time; the
  // Manage Event button follows without a reload.
  useRealtimeChannel("events", loadEvents);

  const counts = useMemo(() => ({
    MINE: events.filter((event) => event.canManage).length,
    live: events.filter((event) => statusKey(event) === "live").length,
    "registration-open": events.filter((event) => statusKey(event) === "registration-open").length,
    completed: events.filter((event) => statusKey(event) === "completed").length,
    ALL: events.length,
  }), [events]);
  const typeOptions = useMemo(() => [...new Set(events.map((event) => event.eventType).filter(Boolean))].sort(), [events]);
  const gradeOptions = useMemo(
    () => [...new Set(events.flatMap((event) => event.eligibleGrades || []).filter(Boolean))]
      .sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })),
    [events]
  );

  // With nothing assigned, "Managed by me" would only ever be empty.
  const filter = activeFilter === "MINE" && counts.MINE === 0 && !loading ? "ALL" : activeFilter;
  const needle = search.trim().toLowerCase();
  const filteredEvents = events.filter((event) =>
    (filter === "ALL" || (filter === "MINE" ? event.canManage : statusKey(event) === filter))
    && (!typeFilter || event.eventType === typeFilter)
    && (!gradeFilter || !(event.eligibleGrades?.length) || event.eligibleGrades.includes(gradeFilter))
    && (!needle || [event.title, event.description, event.eventType].some((value) => String(value || "").toLowerCase().includes(needle))));

  const [shown, more] = useShowMore(filteredEvents);

  const tabs = [
    { key: "ALL", label: "All", count: counts.ALL },
    { key: "MINE", label: "I manage", count: counts.MINE },
    { key: "live", label: "Running", count: counts.live },
    { key: "registration-open", label: "Coming up", count: counts["registration-open"] },
    { key: "completed", label: "Finished", count: counts.completed },
  ];

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" title="Events unavailable" message={error} />}

      <EventFilterBar
        tabs={tabs}
        activeFilter={filter}
        onFilterChange={setActiveFilter}
        search={search}
        onSearchChange={setSearch}
        typeFilter={typeFilter}
        onTypeChange={setTypeFilter}
        typeOptions={typeOptions}
        gradeFilter={gradeFilter}
        onGradeChange={setGradeFilter}
        gradeOptions={gradeOptions}
        onClear={() => {
          setSearch("");
          setTypeFilter("");
          setGradeFilter("");
        }}
      />

      {loading ? (
        <LoadingState title="Loading events" message="One moment." />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={events.length === 0 ? "No events yet" : "No events match"}
          description={events.length === 0 ? "When your school picks you to manage an event, it appears here." : "Try another tab or clear the search."}
        />
      ) : (
        <>
          <div className="space-y-3">
            {shown.map((event) => <TeacherEventCard key={event._id} event={event} rounds={roundsByEvent[event._id] || []} />)}
          </div>
          {more}
        </>
      )}
    </div>
  );
}
