"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async event-operation loading. */

import { readJson } from "@/lib/client/readJson";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { CalendarDays as FaCalendarAlt, CircleCheck as FaCheckCircle, Circle as FaCircle, Clock as FaClock, UserCheck as FaUserCheck } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import EventFilterBar from "@/components/events/EventFilterBar";
import EventListCard from "@/components/events/EventListCard";
import AppDate from "@/components/common/AppDate";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { getEventPublicStatus, getEventStage, getStageClasses } from "@/lib/events/eventUiStatus";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";

function label(value) {
  return String(value || "").replaceAll("_", " ");
}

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
function statusKey(event) {
  const workflow = String(event.eventWorkflowStatus || "").toUpperCase();
  const lifecycle = String(event.lifecycleStatus || "ACTIVE").toUpperCase();
  if (
    event.resultsPublished ||
    ["RESULTS_PUBLISHED", "COMPLETED"].includes(workflow) ||
    ["COMPLETED", "ARCHIVED"].includes(lifecycle)
  ) {
    return "completed";
  }
  if (["ROUND_ACTIVE", "RESULTS_DRAFT"].includes(workflow)) return "live";
  // Not started yet: its date (or registration) is still ahead.
  return getEventPublicStatus(event).key === "registration-open" ? "registration-open" : "live";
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
  const [showFilters, setShowFilters] = useRememberedState("teacher-events:show-filters", true);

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

  const tabs = [
    { key: "MINE", label: "Managed by Me", icon: FaUserCheck, count: counts.MINE },
    { key: "live", label: "Live", icon: FaCircle, count: counts.live },
    { key: "registration-open", label: "Upcoming", icon: FaClock, count: counts["registration-open"] },
    { key: "completed", label: "Completed", icon: FaCheckCircle, count: counts.completed },
    { key: "ALL", label: "All Events", icon: FaCalendarAlt, count: counts.ALL },
  ];

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" title="Events unavailable" message={error} />}

      <section className="card overflow-hidden">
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
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters((value) => !value)}
          onClear={() => {
            setSearch("");
            setTypeFilter("");
            setGradeFilter("");
          }}
        />

        <div className="p-4">
          {loading ? (
            <LoadingState title="Loading assigned events" message="Checking the events your school gave you to run." />
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              icon={FaCalendarAlt}
              title={events.length === 0 ? "No events yet" : "No events match these filters"}
              description={
                events.length === 0
                  ? "When your school picks you to manage an event, it appears here with a Manage Event button."
                  : "Try another tab or clear the filters to see more events."
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredEvents.map((event) => {
                const stage = getEventStage(event);
                const rounds = roundsByEvent[event._id] || [];
                const activeRound = getActiveRound(rounds);
                const gradeSummary = gradeRangeText(event.eligibleGrades) || "All grades";
                return (
                  <EventListCard key={event._id}>
                    <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-6">
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="min-w-0 break-words text-base">{event.title}</h3>
                          <span className={`badge shrink-0 ${getStageClasses(stage.tone)}`}>{stage.label}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted">
                          <AppDate value={event.date} fallback="No date set" />, {gradeSummary}
                          {event.eventScope === "PLATFORM" && ", with other schools"}
                        </p>
                        {event.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-ink">{event.description}</p>
                        )}
                        <p className="mt-2 text-sm text-ink">
                          <strong>{event.studentCount || event.studentCapacityCount || 0}</strong> students joined
                        </p>
                        {event.canManage && (activeRound ? (
                          <div className="mt-2 rounded-control bg-surface-2 p-3 text-sm">
                            <p className="font-semibold text-ink">
                              Round {activeRound.roundNumber}: {activeRound.title}, {label(activeRound.status).toLowerCase()}
                            </p>
                            <p className="mt-0.5 text-muted">{nextRoundAction(activeRound)}</p>
                          </div>
                        ) : (
                          <p className="mt-1 text-sm text-muted">No rounds created yet.</p>
                        ))}
                        <p className="mt-1 text-sm text-muted">Next: {stage.nextAction}</p>
                      </div>

                      <div className="flex lg:w-48 lg:flex-col">
                        {event.canManage ? (
                          <Link href={`/school/events/${event._id}/manage`} className="btn btn-primary max-lg:w-full">
                            Manage event
                          </Link>
                        ) : (
                          <p className="text-sm text-muted">Your school runs this event.</p>
                        )}
                      </div>
                    </div>
                  </EventListCard>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
