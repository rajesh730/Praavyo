"use client";
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/preserve-manual-memoization -- legacy event data loading intentionally synchronizes server data into local UI state. */

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import Link from "next/link";
import { Ban, CalendarDays, Lock, Plus, SquarePen, Trash2, Undo2 } from "lucide-react";
import { useSession } from "next-auth/react";
import EventEditorForm from "./EventEditorForm";
import EmptyState from "@/components/shared/EmptyState";
import Modal from "@/components/shared/Modal";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import useShowMore from "@pravyo/ui/showMore";
import { entriesText, eventBadge } from "@/lib/events/eventBadge";
import {
  getEventNextActionLabel,
  getEventWorkflowStatus,
} from "@pravyo/core/eventWorkflow";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { getEventDeletionPolicy } from "@/lib/events/eventDeletion";
import EventFilterBar from "@/components/events/EventFilterBar";
import EventCard from "@/components/events/EventCard";
import {
  isCompletedEvent,
  isLiveEvent,
  isRegistrationOpenEvent,
  isTerminalEvent,
  matchesEventFacets,
  matchesEventListFilter,
} from "@/lib/events/eventListTaxonomy";

// Sub-tabs that carry a "new activity" red dot map to a seen-surface; clicking
// the tab clears that surface until something new lands.
const TAB_SEEN_SURFACE = {
  REGISTRATION: "school.eventRegistrations",
};

function getRegisteredCount(event) {
  return Number(event.enrolled ?? event.studentCapacityCount ?? event.studentCount ?? 0) || 0;
}

function getCapacityTotal(event) {
  return Number(event.capacity ?? event.maxParticipants ?? 0) || 0;
}

// An organisation's event waiting for (or sent back by) Praavyo has no schools
// yet, so there is nothing to manage.
const reviewOf = (event, isOrganizer) =>
  isOrganizer && ["PENDING", "REJECTED"].includes(event.status) && !isTerminalEvent(event) ? event.status : "";

/** What its owner can do with an event besides opening it, at this stage. */
export function ownedEventOptions(event, { isOrganizer, onEdit, onRegistration, onCancel, onRestore, onDelete }) {
  const policy = getEventDeletionPolicy(event);
  const terminal = isTerminalEvent(event);
  const review = reviewOf(event, isOrganizer);
  const runsJoining = isOrganizer && !review && !terminal;
  return [
    !terminal && !review && !event.resultsPublished && { label: "Edit", icon: SquarePen, onSelect: onEdit },
    runsJoining && event.registrationStatus !== "REGISTRATION_CLOSED" && ["DRAFT", "OPEN_FOR_REGISTRATION"].includes(getEventWorkflowStatus(event)) &&
      { label: "Stop joining", icon: Lock, onSelect: () => onRegistration("close") },
    runsJoining && event.canReopenRegistration && { label: "Open joining again", icon: Undo2, onSelect: () => onRegistration("reopen") },
    policy.canCancel && { label: "Cancel event", icon: Ban, onSelect: onCancel, danger: true },
    terminal && { label: "Restore", icon: Undo2, onSelect: onRestore },
    policy.canDelete && { label: "Delete forever", icon: Trash2, onSelect: onDelete, danger: true },
  ];
}

/** One event for whoever runs it: how many joined, and what comes next. */
export function OwnedEventCard({ event, isOrganizer = false, manageHref, onEdit, onRegistration, onCancel, onRestore, onDelete }) {
  const terminal = isTerminalEvent(event);
  const review = reviewOf(event, isOrganizer);
  const joined = getRegisteredCount(event);
  const capacity = getCapacityTotal(event);
  const schools = event.schoolCounts || {};
  const next = terminal || review ? "" : getEventNextActionLabel(event);
  const href = review ? undefined : manageHref(event._id, event.resultsPublished || terminal ? "results" : "registrations");
  return (
    <EventCard
      event={event}
      href={href}
      status={review ? { label: review === "PENDING" ? "Waiting for Praavyo" : "Sent back", tone: "warning" } : eventBadge(event)}
      details={[gradeRangeText(event.eligibleGrades) || "All grades"]}
      action={
        review ? (
          <button type="button" onClick={onEdit} className={`btn ${review === "REJECTED" ? "btn-primary" : "btn-secondary"}`}>
            {review === "REJECTED" ? "Correct and send again" : "Edit"}
          </button>
        ) : (
          <Link href={href} className={`btn ${terminal ? "btn-secondary" : "btn-primary"}`}>
            {event.resultsPublished ? "See results" : terminal ? "Open event" : "Manage event"}
          </Link>
        )
      }
      options={ownedEventOptions(event, { isOrganizer, onEdit, onRegistration, onCancel, onRestore, onDelete })}
      optionsNote={terminal ? getEventDeletionPolicy(event).deleteBlockedReason : ""}
    >
      {review === "PENDING" && <p>Schools hear about it once Praavyo approves.</p>}
      {review === "REJECTED" && <p><strong>Praavyo asks:</strong> {event.reviewReason || "Please check the details."}</p>}
      {!review && (joined > 0 || capacity > 0) && (
        <p>{capacity ? `${joined} of ${entriesText(event, capacity)}` : entriesText(event, joined)} joined</p>
      )}
      {!review && isOrganizer && (schools.approved > 0 || schools.pending > 0) && (
        <p>{[`${schools.approved || 0} ${schools.approved === 1 ? "school" : "schools"} taking part`, schools.pending > 0 && `${schools.pending} waiting`].filter(Boolean).join(", ")}</p>
      )}
      {next && <p>Next: {next}</p>}
    </EventCard>
  );
}

// One list for every event owner that runs its own events end to end. A
// talent organiser's list is the school list, plus the schools it reached and
// a stop/reopen registration switch.
const VARIANTS = {
  school: {
    storagePrefix: "school-events",
    scope: "SCHOOL",
    title: "School events",
    manageHref: (id, tab) => `/school/events/${id}/manage?tab=${tab}`,
  },
  organizer: {
    storagePrefix: "organizer-events",
    scope: "PLATFORM",
    title: "My events",
    manageHref: (id, tab) => `/organizer/events/${id}/manage?tab=${tab}`,
  },
};

export default function SchoolOwnedEventsManager({
  teachers = [],
  refreshKey = 0,
  onCreate,
  onChanged,
  variant = "school",
  notice = null,
}) {
  const config = VARIANTS[variant] || VARIANTS.school;
  const isOrganizer = variant === "organizer";
  const { data: session } = useSession();
  const { getIndicator, markSurfaceSeen } = useWorkIndicators({ enabled: !isOrganizer });
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useRememberedState(`${config.storagePrefix}:status`, "ALL");
  const [search, setSearch] = useRememberedState(`${config.storagePrefix}:search`, "");
  const [typeFilter, setTypeFilter] = useRememberedState(`${config.storagePrefix}:type`, "");
  const [gradeFilter, setGradeFilter] = useRememberedState(`${config.storagePrefix}:grade`, "");
  const [visibilityFilter, setVisibilityFilter] = useRememberedState(`${config.storagePrefix}:visibility`, "");
  const [editingEvent, setEditingEvent] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [clearTarget, setClearTarget] = useState(null);
  const [clearAllRequested, setClearAllRequested] = useState(false);
  const [registrationTarget, setRegistrationTarget] = useState(null);

  useEffect(() => {
    if (notice) setFeedback(notice);
  }, [notice]);

  const loadEvents = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) {
        setLoading(true);
      }
      if (isOrganizer) {
        const res = await fetch("/api/organizer/events", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Could not load events");
        setEvents(data.data?.events || data.events || []);
        return;
      }

      const res = await fetch("/api/events", { cache: "no-store" });
      if (!res.ok) {
        setEvents([]);
        return;
      }

      const data = await readJson(res);
      const schoolId = session?.user?.schoolId || session?.user?.id;
      const schoolEvents = (data.events || []).filter((event) => {
        const eventSchoolId = event.school?._id || event.school;
        return (
          event.eventScope === "SCHOOL" &&
          eventSchoolId &&
          String(eventSchoolId) === String(schoolId)
        );
      });

      setEvents(schoolEvents);
    } catch (error) {
      console.error("Failed to load events", error);
      setFeedback({
        type: "error",
        title: isOrganizer ? "Events could not be loaded" : "School events could not be loaded",
        message: "Please retry or check the server connection.",
      });
      setEvents([]);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [isOrganizer, session?.user?.id, session?.user?.schoolId]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents, refreshKey]);

  useRealtimeChannel(
    "events",
    useCallback(
      (message) => {
        const payload = message?.payload || {};
        if (payload.eventScope && payload.eventScope !== config.scope) return;
        void loadEvents({ silent: true });
      },
      [config.scope, loadEvents]
    )
  );

  const changeRegistration = async () => {
    if (!registrationTarget) return;
    const { event, action } = registrationTarget;
    const close = action === "close";
    try {
      const res = await fetch(`/api/events/${event._id}/registration`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || "Registration could not be updated");
      setFeedback({
        type: "success",
        title: close ? "Registration closed" : "Registration reopened",
        message: close ? "Schools have been notified." : "Schools can register participants again.",
      });
      await loadEvents();
      onChanged?.();
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Registration update failed",
        message: error.message,
      });
    } finally {
      setRegistrationTarget(null);
    }
  };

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

  const eventMetrics = useMemo(() => {
    const activeRecords = events.filter((event) => !isTerminalEvent(event));
    const live = events.filter(
      (event) => isLiveEvent(event)
    );
    const registrationOpen = events.filter(
      (event) => isRegistrationOpenEvent(event)
    );
    return {
      live: live.length,
      registrationOpen: registrationOpen.length,
      completed: events.filter(
        (event) =>
          !isTerminalEvent(event) && isCompletedEvent(event)
      ).length,
      archived: events.filter((event) => isTerminalEvent(event)).length,
      activeRecords: activeRecords.length,
    };
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter(
      (event) =>
        matchesEventListFilter(event, activeFilter) &&
        matchesEventFacets(event, {
          search,
          type: typeFilter,
          grade: gradeFilter,
          visibility: visibilityFilter,
        })
    );
  }, [activeFilter, events, gradeFilter, search, typeFilter, visibilityFilter]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    try {
      const res = await fetch(`/api/events/${cancelTarget._id}/cancel`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to cancel event");
      }
      setFeedback({
        type: "success",
        title: "Event cancelled",
        message:
          data.message ||
          `${cancelTarget.title} was cancelled and students were notified.`,
      });
      setCancelTarget(null);
      await loadEvents();
      onChanged?.();
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Event was not cancelled",
        message: error.message || "Failed to cancel event.",
      });
      setCancelTarget(null);
    }
  };

  const handleRestore = async (event) => {
    try {
      const res = await fetch(`/api/events/${event._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lifecycleStatus: "ACTIVE",
          eventWorkflowStatus: "OPEN_FOR_REGISTRATION",
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to restore event");
      }

      setFeedback({
        type: "success",
        title: "Event restored",
        message: `${event.title} is back in the active event list.`,
      });
      await loadEvents();
      onChanged?.();
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Event was not restored",
        message: error.message || "Failed to restore event.",
      });
    }
  };

  const permanentlyDeleteEvent = async (event) => {
    const res = await fetch(`/api/events/${event._id}/delete`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || "Failed to permanently delete event");
    }
  };

  const handleClearOne = async () => {
    if (!clearTarget) return;
    try {
      await permanentlyDeleteEvent(clearTarget);
      setFeedback({
        type: "success",
        title: "Event permanently deleted",
        message: `${clearTarget.title} was removed permanently.`,
      });
      setClearTarget(null);
      await loadEvents();
      onChanged?.();
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Event was not deleted",
        message: error.message || "Failed to permanently delete event.",
      });
      setClearTarget(null);
    }
  };

  const archivedEvents = useMemo(
    () => events.filter((event) => isTerminalEvent(event)),
    [events]
  );

  const handleClearAll = async () => {
    try {
      for (const event of archivedEvents) {
        await permanentlyDeleteEvent(event);
      }
      setFeedback({
        type: "success",
        title: "Cancelled events deleted",
        message: `${archivedEvents.length} cancelled event${
          archivedEvents.length === 1 ? "" : "s"
        } permanently deleted.`,
      });
      setClearAllRequested(false);
      await loadEvents();
      onChanged?.();
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Cancelled events were not fully cleared",
        message: error.message || "Failed to delete cancelled events.",
      });
      setClearAllRequested(false);
    }
  };

  const [shown, more] = useShowMore(filteredEvents);

  const filterTabs = [
    { key: "ALL", label: "All", count: eventMetrics.activeRecords },
    { key: "REGISTRATION", label: "Open to join", count: eventMetrics.registrationOpen, surface: isOrganizer ? undefined : TAB_SEEN_SURFACE.REGISTRATION },
    { key: "LIVE", label: "Running", count: eventMetrics.live },
    { key: "COMPLETED", label: "Finished", count: eventMetrics.completed },
    { key: "ARCHIVED", label: "Archived", count: eventMetrics.archived, outside: true },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-semibold text-ink">{config.title}</h1>
        <button type="button" onClick={onCreate} className="btn btn-primary">
          <Plus aria-hidden /> New event
        </button>
      </div>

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
        visibilityFilter={visibilityFilter}
        onVisibilityChange={setVisibilityFilter}
        onClear={() => {
          setSearch("");
          setTypeFilter("");
          setGradeFilter("");
          setVisibilityFilter("");
        }}
        getNotificationCount={(surface) => getIndicator(surface).count}
        onSurfaceSeen={(surface) => void markSurfaceSeen(surface)}
      />

      {activeFilter === "ARCHIVED" && archivedEvents.length > 0 && (
        <button type="button" onClick={() => setClearAllRequested(true)} className="btn btn-soft-danger">
          <Trash2 aria-hidden /> Delete all permanently
        </button>
      )}

      {loading ? (
        <LoadingState title="Loading events" message="One moment." />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={events.length > 0 ? "No events match" : "No events yet"}
          description={events.length > 0 ? "Try another tab or clear the search." : "Create your first event with New event."}
        />
      ) : (
        <>
          <div className="space-y-3">
            {shown.map((event) => (
              <OwnedEventCard
                key={event._id}
                event={event}
                isOrganizer={isOrganizer}
                manageHref={config.manageHref}
                onEdit={() => setEditingEvent(event)}
                onRegistration={(action) => setRegistrationTarget({ event, action })}
                onCancel={() => setCancelTarget(event)}
                onRestore={() => handleRestore(event)}
                onDelete={() => setClearTarget(event)}
              />
            ))}
          </div>
          {more}
        </>
      )}

      {editingEvent && (
        <Modal bare size="lg" title="Edit event" onClose={() => setEditingEvent(null)}>
          <EventEditorForm
            teachers={teachers}
            ownerMode={isOrganizer ? "organizer" : "school"}
            initialData={editingEvent}
            onEventCreated={async () => {
              setEditingEvent(null);
              await loadEvents();
              onChanged?.();
            }}
            onCancel={() => setEditingEvent(null)}
          />
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this event?"
        message={
          cancelTarget
            ? `${cancelTarget.title} will be marked cancelled. Registered students are notified and their registrations are withdrawn. Use this when the event should not go ahead.`
            : ""
        }
        confirmLabel="Cancel event"
        tone="danger"
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
      />
      <ConfirmDialog
        open={Boolean(clearTarget)}
        title="Permanently delete this event?"
        message={
          clearTarget
            ? `${clearTarget.title} and its related registrations, rounds, notices, and certificates will be permanently deleted. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete permanently"
        tone="danger"
        onClose={() => setClearTarget(null)}
        onConfirm={handleClearOne}
      />
      <ConfirmDialog
        open={clearAllRequested}
        title="Delete all cancelled events?"
        message={`${archivedEvents.length} cancelled event${
          archivedEvents.length === 1 ? "" : "s"
        } will be permanently deleted with related registrations, rounds, notices, and certificates. This cannot be undone.`}
        confirmLabel="Delete all permanently"
        tone="danger"
        onClose={() => setClearAllRequested(false)}
        onConfirm={handleClearAll}
      />
      <ConfirmDialog
        open={Boolean(registrationTarget)}
        title={
          registrationTarget?.action === "close"
            ? "Stop registration now?"
            : "Reopen registration?"
        }
        message={
          registrationTarget
            ? registrationTarget.action === "close"
              ? `Schools will not be able to add new students or teams to ${registrationTarget.event.title}.`
              : `Schools will be able to register participants for ${registrationTarget.event.title} again.`
            : ""
        }
        confirmLabel={
          registrationTarget?.action === "close" ? "Stop registration" : "Reopen registration"
        }
        tone={registrationTarget?.action === "close" ? "danger" : "info"}
        onClose={() => setRegistrationTarget(null)}
        onConfirm={changeRegistration}
      />
    </div>
  );
}
