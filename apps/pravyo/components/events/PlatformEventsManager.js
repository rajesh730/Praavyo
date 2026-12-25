"use client";

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import Link from "next/link";
import { Globe, LogOut } from "lucide-react";
import EventCard from "@/components/events/EventCard";
import EventFilterBar from "@/components/events/EventFilterBar";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import AboutOrganizer from "@/components/organizer/AboutOrganizer";
import AppDate from "@/components/common/AppDate";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { entriesText, eventBadge } from "@/lib/events/eventBadge";
import useShowMore from "@pravyo/ui/showMore";
import {
  formatEventWorkflowStatus,
  getEventWorkflowStatus,
  isRegistrationOpen,
} from "@pravyo/core/eventWorkflow";

// The per-school invitation drives the school-side state of a platform event.
// A missing invitation behaves like a fresh, actionable one.
function getInvitationStatus(event) {
  return String(event.schoolInvitationStatus || "PENDING").toUpperCase();
}

function getSchoolRegistrationCount(event) {
  return Number(event.myParticipation?.studentCount || 0) || 0;
}

function isArchivedEvent(event) {
  return String(event.lifecycleStatus || "ACTIVE").toUpperCase() === "ARCHIVED";
}

function isCancelledEvent(event) {
  return String(event.lifecycleStatus || "").toUpperCase() === "CANCELLED";
}

function isCompletedEvent(event) {
  return Boolean(event.resultsPublished);
}

function isLiveEvent(event) {
  return (
    !isArchivedEvent(event) &&
    !isCompletedEvent(event) &&
    ["REGISTRATION_CLOSED", "ROUND_ACTIVE", "RESULTS_DRAFT"].includes(
      getEventWorkflowStatus(event)
    )
  );
}

// "Joinable" means the school can still accept/decline and add students: the
// event is open for registration and has not started. Once it starts or the
// deadline passes, the invitation is no longer actionable.
function isJoinable(event) {
  return (
    !isArchivedEvent(event) &&
    !isCompletedEvent(event) &&
    isRegistrationOpen(event)
  );
}

/** One label for both the school's answer and the event's stage. */
function invitedBadge(event) {
  const status = getInvitationStatus(event);
  if (isCancelledEvent(event) || (status === "APPROVED" && isCompletedEvent(event))) return eventBadge(event);
  if (status === "APPROVED") return { label: "Joined", tone: "success" };
  if (status === "DISAPPROVED") return { label: "Declined", tone: "neutral" };
  if (status === "WITHDRAWN") return { label: "No longer available", tone: "neutral" };
  return isJoinable(event) ? { label: "Invitation", tone: "warning" } : { label: "Missed", tone: "neutral" };
}

/** One event for a school that is invited to it: the answer, then its students. */
export function InvitedEventCard({ event, busy = false, onAnswer, onLeave, onToggleSelf }) {
  const status = getInvitationStatus(event);
  const joined = status === "APPROVED";
  const joinable = isJoinable(event);
  // Schools may join, or join again, only while the event is still open.
  const canAnswer = ["PENDING", "DISAPPROVED"].includes(status) && joinable;
  const ours = getSchoolRegistrationCount(event);
  const schools = Number(event.schoolCount || 0) || 0;
  const total = Number(event.studentCount || 0) || 0;
  const manageHref = `/school/events/${event._id}/manage`;
  const running = joined && !joinable && !isCompletedEvent(event) && !isCancelledEvent(event);
  return (
    <EventCard
      event={event}
      href={joined ? manageHref : undefined}
      logo={event.organizerBrand?.logoUrl}
      by={event.organizerBrand?.name && <AboutOrganizer id={event.organizerBrand.id} name={event.organizerBrand.name} />}
      status={invitedBadge(event)}
      details={[gradeRangeText(event.eligibleGrades) || "All grades"]}
      action={
        joined ? (
          <Link href={joinable ? `${manageHref}?tab=registrations` : manageHref} className={`btn ${joinable ? "btn-primary" : "btn-secondary"}`}>
            {joinable ? "Add students" : event.resultsPublished ? "See results" : "Open event"}
          </Link>
        ) : canAnswer && (
          <>
            <button type="button" disabled={busy} onClick={() => onAnswer("approve")} className="btn btn-primary">
              {busy ? "Saving…" : status === "DISAPPROVED" ? "Join again" : "Join event"}
            </button>
            {status === "PENDING" && (
              <button type="button" disabled={busy} onClick={() => onAnswer("decline")} className="btn btn-secondary">Decline</button>
            )}
          </>
        )
      }
      options={[joined && joinable && { label: "Leave event", icon: LogOut, onSelect: onLeave, disabled: busy, danger: true }]}
      footer={joined && joinable && !isTeamEventLike(event) && (
        <label className="flex min-h-12 cursor-pointer items-center gap-3 border-t border-line px-3.5 py-2 text-sm text-ink sm:px-4">
          <input type="checkbox" checked={Boolean(event.studentSelfRegistration)} disabled={busy} onChange={onToggleSelf} className="h-5 w-5 shrink-0 accent-brand" />
          Students can also join by themselves
        </label>
      )}
    >
      {canAnswer && event.description && <p className="line-clamp-2">{event.description}</p>}
      {event.registrationDeadline && joinable && <p>Join by <AppDate value={event.registrationDeadline} fallback="" /></p>}
      {joined && <p className="text-ink">{entriesText(event, ours)} from your school</p>}
      {(joined || canAnswer) && schools > 0 && <p>{schools} {schools === 1 ? "school" : "schools"} and {entriesText(event, total)} in all</p>}
      {running && <p>Now: {formatEventWorkflowStatus(getEventWorkflowStatus(event)).toLowerCase()}</p>}
    </EventCard>
  );
}

function isOpenInvitation(event) {
  return getInvitationStatus(event) === "PENDING" && isJoinable(event);
}

// Each sub-tab that carries a "new activity" red dot maps to a seen-surface;
// clicking the tab clears that surface.
const TAB_SEEN_SURFACE = {
  INVITATIONS: "school.eventInvitations",
  COMPLETED: "school.eventResults",
};

export default function PlatformEventsManager() {
  const { markSurfaceSeen, getIndicator } = useWorkIndicators();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useRememberedState("platform-events:status", "ALL");
  const [search, setSearch] = useRememberedState("platform-events:search", "");
  const [typeFilter, setTypeFilter] = useRememberedState("platform-events:type", "");
  const [gradeFilter, setGradeFilter] = useRememberedState("platform-events:grade", "");
  const [feedback, setFeedback] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [declineTarget, setDeclineTarget] = useState(null);

  const loadEvents = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch("/api/events", { cache: "no-store" });
      if (!res.ok) {
        setEvents([]);
        return;
      }
      const data = await readJson(res);
      const platformEvents = (data.events || []).filter(
        (event) => event.eventScope === "PLATFORM"
      );
      setEvents(platformEvents);
    } catch (error) {
      console.error("Failed to load platform events", error);
      setFeedback({
        type: "error",
        title: "Platform events could not be loaded",
        message: "Please retry or check the server connection.",
      });
      setEvents([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial data load synchronizes this screen with the API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadEvents();
  }, [loadEvents]);

  // Clear the "new invitations" badge once the school opens this surface.
  useEffect(() => {
    void markSurfaceSeen("school.platformEvents");
  }, [markSurfaceSeen]);

  useRealtimeChannel(
    "events",
    useCallback(
      (message) => {
        const payload = message?.payload || {};
        if (payload.eventScope && payload.eventScope !== "PLATFORM") return;
        void loadEvents({ silent: true });
      },
      [loadEvents]
    )
  );

  const decideInvitation = useCallback(
    async (event, action) => {
      try {
        setBusyId(event._id);
        setFeedback(null);
        const res = await fetch(`/api/events/${event._id}/school-invitation`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || "Could not update this event.");
        }
        setFeedback({
          type: "success",
          title: action === "approve" ? "Event joined" : "Event left",
          message: data.message || "Your school decision was saved.",
        });
        await loadEvents({ silent: true });
      } catch (error) {
        setFeedback({
          type: "error",
          title: "Action failed",
          message: error.message || "Please retry.",
        });
      } finally {
        setBusyId("");
      }
    },
    [loadEvents]
  );

  const toggleSelfRegistration = useCallback(
    async (event) => {
      try {
        setBusyId(event._id);
        setFeedback(null);
        const next = !event.studentSelfRegistration;
        const res = await fetch(`/api/events/${event._id}/school-invitation`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentSelfRegistration: next }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || "Could not update this setting.");
        }
        setFeedback({
          type: "success",
          title: next
            ? "Student registration enabled"
            : "Student registration disabled",
          message: data.message || "Your setting was saved.",
        });
        await loadEvents({ silent: true });
      } catch (error) {
        setFeedback({
          type: "error",
          title: "Action failed",
          message: error.message || "Please retry.",
        });
      } finally {
        setBusyId("");
      }
    },
    [loadEvents]
  );

  const eventTypes = useMemo(
    () => Array.from(new Set(events.map((event) => event.eventType).filter(Boolean))),
    [events]
  );

  const gradeOptions = useMemo(
    () =>
      Array.from(
        new Set(events.flatMap((event) => event.eligibleGrades || []).filter(Boolean))
      ),
    [events]
  );

  // A platform event matches a stage bucket as follows. INVITATIONS are only
  // the open, still-joinable ones; ALL excludes archived (like School Events).
  const matchesBucket = useCallback((event, key) => {
    const joined = getInvitationStatus(event) === "APPROVED";
    switch (key) {
      case "ALL":
        return !isArchivedEvent(event);
      case "INVITATIONS":
        return isOpenInvitation(event);
      case "REGISTRATION":
        return joined && isJoinable(event);
      case "LIVE":
        return isLiveEvent(event);
      case "COMPLETED":
        return isCompletedEvent(event) && !isArchivedEvent(event);
      case "DECLINED":
        return ["DISAPPROVED", "WITHDRAWN"].includes(
          getInvitationStatus(event)
        );
      default:
        return true;
    }
  }, []);

  const metrics = useMemo(() => {
    const count = (key) => events.filter((event) => matchesBucket(event, key)).length;
    return {
      total: count("ALL"),
      invitations: count("INVITATIONS"),
      registration: count("REGISTRATION"),
      live: count("LIVE"),
      completed: count("COMPLETED"),
      declined: count("DECLINED"),
    };
  }, [events, matchesBucket]);

  const filteredEvents = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return events.filter((event) => {
      const matchesFilter = matchesBucket(event, activeFilter);
      const matchesSearch =
        !needle ||
        String(event.title || "").toLowerCase().includes(needle) ||
        String(event.description || "").toLowerCase().includes(needle);
      const matchesType = !typeFilter || event.eventType === typeFilter;
      const matchesGrade =
        !gradeFilter || (event.eligibleGrades || []).includes(gradeFilter);
      return matchesFilter && matchesSearch && matchesType && matchesGrade;
    });
  }, [activeFilter, events, gradeFilter, matchesBucket, search, typeFilter]);

  const [shown, more] = useShowMore(filteredEvents);

  const filterTabs = [
    { key: "ALL", label: "All", count: metrics.total },
    { key: "INVITATIONS", label: "Invitations", count: metrics.invitations, surface: TAB_SEEN_SURFACE.INVITATIONS },
    { key: "REGISTRATION", label: "Add students", count: metrics.registration },
    { key: "LIVE", label: "Running", count: metrics.live },
    { key: "COMPLETED", label: "Finished", count: metrics.completed, surface: TAB_SEEN_SURFACE.COMPLETED },
    { key: "DECLINED", label: "Declined", count: metrics.declined },
  ];

  return (
    <div className="space-y-4">
      <h1 className="font-semibold text-ink">Praavyo events</h1>

      {feedback && (
        <AlertBanner
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
        />
      )}

      <EventFilterBar
        tabs={filterTabs}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        search={search}
        onSearchChange={setSearch}
        typeFilter={typeFilter}
        onTypeChange={setTypeFilter}
        typeOptions={eventTypes}
        gradeFilter={gradeFilter}
        onGradeChange={setGradeFilter}
        gradeOptions={gradeOptions}
        onClear={() => {
          setSearch("");
          setTypeFilter("");
          setGradeFilter("");
        }}
        getNotificationCount={(surface) => getIndicator(surface).count}
        onSurfaceSeen={(surface) => void markSurfaceSeen(surface)}
      />

      {loading ? (
        <LoadingState title="Loading events" message="One moment." />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={Globe}
          title={events.length > 0 ? "No events match" : "No events yet"}
          description={events.length > 0 ? "Try another tab or clear the search." : "Events from Praavyo and organisations appear here."}
        />
      ) : (
        <>
          <div className="space-y-3">
            {shown.map((event) => (
              <InvitedEventCard
                key={event._id}
                event={event}
                busy={busyId === event._id}
                onAnswer={(answer) => decideInvitation(event, answer)}
                onLeave={() => setDeclineTarget(event)}
                onToggleSelf={() => toggleSelfRegistration(event)}
              />
            ))}
          </div>
          {more}
        </>
      )}

      <ConfirmDialog
        open={Boolean(declineTarget)}
        title="Leave this event?"
        message={
          declineTarget
            ? `Your school will leave "${declineTarget.title}". Your students are taken off the list and told.`
            : ""
        }
        confirmLabel="Leave event"
        tone="danger"
        onClose={() => setDeclineTarget(null)}
        onConfirm={() => {
          const target = declineTarget;
          setDeclineTarget(null);
          if (target) void decideInvitation(target, "decline");
        }}
      />
    </div>
  );
}
