"use client";

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import Link from "next/link";
import { Bell as FaBell, Circle as FaCircle, Globe as FaGlobe, CircleX as FaTimesCircle, Trophy as FaTrophy, UserPlus as FaUserPlus } from "lucide-react";
import EventFilterBar from "@/components/events/EventFilterBar";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import AppDate from "@/components/common/AppDate";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";
import {
  formatEventWorkflowStatus,
  getRegistrationCloseReason,
  getEventWorkflowStatus,
  isRegistrationOpen,
} from "@pravyo/core/eventWorkflow";

function formatType(value) {
  return String(value || "EVENT").replaceAll("_", " ");
}

function formatGradeSummary(grades = []) {
  const visible = grades.filter(Boolean);
  if (visible.length === 0) return "All grades";
  if (visible.length <= 2) return visible.join(", ");
  return `${visible.length} grades`;
}

// The per-school invitation drives the school-side state of a platform event.
// A missing invitation behaves like a fresh, actionable one.
function getInvitationStatus(event) {
  return String(event.schoolInvitationStatus || "PENDING").toUpperCase();
}

function getSchoolRegistrationCount(event) {
  return Number(event.myParticipation?.studentCount || 0) || 0;
}

function getUnitLabel(event) {
  return isTeamEventLike(event) ? "Teams" : "Students";
}

function isArchivedEvent(event) {
  return String(event.lifecycleStatus || "ACTIVE").toUpperCase() === "ARCHIVED";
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

// A single label that blends the school's invitation decision with the
// event stage, so a stale (started) invitation never looks actionable.
function getDisplayStatus(event) {
  if (String(event.lifecycleStatus || "").toUpperCase() === "CANCELLED") {
    return { label: "Cancelled", classes: "bg-danger-soft text-danger" };
  }
  const status = getInvitationStatus(event);
  if (status === "APPROVED") {
    return { label: "Joined", classes: "bg-success-soft text-success" };
  }
  if (status === "DISAPPROVED") {
    return { label: "Declined", classes: "bg-danger-soft text-danger" };
  }
  if (status === "WITHDRAWN") {
    return { label: "Closed", classes: "bg-surface-2 text-muted" };
  }
  if (getRegistrationCloseReason(event) === "EVENT_DATE") {
    return { label: "Registration Expired", classes: "bg-surface-2 text-muted" };
  }
  if (getEventWorkflowStatus(event) === "REGISTRATION_CLOSED") {
    return { label: "Registration Closed", classes: "bg-surface-2 text-muted" };
  }
  // PENDING
  if (isJoinable(event)) {
    return { label: "Invitation", classes: "bg-warning-soft text-warning" };
  }
  return { label: "Missed", classes: "bg-surface-2 text-muted" };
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
  const [showFilters, setShowFilters] = useRememberedState("platform-events:show-filters", true);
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

  const filterTabs = [
    { key: "ALL", label: "All", icon: FaGlobe, count: metrics.total },
    { key: "INVITATIONS", label: "Invitations", icon: FaBell, count: metrics.invitations, surface: TAB_SEEN_SURFACE.INVITATIONS },
    { key: "REGISTRATION", label: "Add students", icon: FaUserPlus, count: metrics.registration },
    { key: "LIVE", label: "Live", icon: FaCircle, count: metrics.live },
    { key: "COMPLETED", label: "Finished", icon: FaTrophy, count: metrics.completed, surface: TAB_SEEN_SURFACE.COMPLETED },
    { key: "DECLINED", label: "Declined", icon: FaTimesCircle, count: metrics.declined },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-semibold text-ink">Platform Events</h1>
        <p className="mt-1 text-sm text-muted">
          Competitions from Praavyo and its organisers. Join one, then add your students.
        </p>
      </div>

      {feedback && (
        <AlertBanner
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
        />
      )}

      <section className="card overflow-hidden">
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
          showFilters={showFilters}
          onToggleFilters={() => setShowFilters((value) => !value)}
          onClear={() => {
            setSearch("");
            setTypeFilter("");
            setGradeFilter("");
          }}
          getNotificationCount={(surface) => getIndicator(surface).count}
          onSurfaceSeen={(surface) => void markSurfaceSeen(surface)}
        />

        <div className="p-4">
          {loading ? (
            <LoadingState
              title="Loading platform events"
              message="Preparing invitations from Praavyo competitions."
            />
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              icon={FaGlobe}
              title="No platform events found"
              description="When Praavyo publishes a competition for your school, it will appear here to join. Adjust filters to see more."
            />
          ) : (
            <div className="space-y-3">
              {filteredEvents.map((event) => {
                const status = getInvitationStatus(event);
                const meta = getDisplayStatus(event);
                const isTeamEvent = isTeamEventLike(event);
                const workflowStatus = getEventWorkflowStatus(event);
                const stageLabel = formatEventWorkflowStatus(workflowStatus);
                const gradeSummary = formatGradeSummary(event.eligibleGrades || []);
                const gradeTitle =
                  event.eligibleGrades?.length > 0
                    ? event.eligibleGrades.join(", ")
                    : "All grades";
                const registered = getSchoolRegistrationCount(event);
                const totalParticipants = Number(event.studentCount || 0) || 0;
                const schoolCount = Number(event.schoolCount || 0) || 0;
                const isBusy = busyId === event._id;
                const isApproved = status === "APPROVED";
                const isWithdrawn = status === "WITHDRAWN";
                const joinable = isJoinable(event);
                // Pending or previously-declined schools may (re)join only while
                // the event is still open. Started events are no longer joinable.
                const canJoin =
                  ["PENDING", "DISAPPROVED"].includes(status) && joinable;
                const registrationClosedForJoin =
                  ["PENDING", "DISAPPROVED"].includes(status) && !joinable;
                const manageHref = `/school/events/${event._id}/manage`;

                const steps = [
                  {
                    label: "Joined",
                    active: status === "PENDING",
                    complete: isApproved,
                  },
                  {
                    label: "Registration",
                    active:
                      isApproved &&
                      ["OPEN_FOR_REGISTRATION", "REGISTRATION_CLOSED"].includes(
                        workflowStatus
                      ),
                    complete:
                      isApproved &&
                      !["DRAFT", "OPEN_FOR_REGISTRATION"].includes(workflowStatus),
                  },
                  {
                    label: "Rounds",
                    active: workflowStatus === "ROUND_ACTIVE",
                    complete: [
                      "RESULTS_DRAFT",
                      "RESULTS_PUBLISHED",
                      "COMPLETED",
                    ].includes(workflowStatus),
                  },
                  {
                    label: "Results",
                    active: workflowStatus === "RESULTS_DRAFT",
                    complete: ["RESULTS_PUBLISHED", "COMPLETED"].includes(
                      workflowStatus
                    ),
                  },
                  {
                    label: "Completed",
                    active: false,
                    complete:
                      event.resultsPublished ||
                      ["ARCHIVED"].includes(
                        String(event.lifecycleStatus || "").toUpperCase()
                      ),
                  },
                ];

                return (
                  <div
                    key={event._id}
                    className="card overflow-hidden transition-colors hover:border-brand-line"
                  >
                    <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-6">
                      <div className="min-w-0">
                        <div className="flex items-start gap-3">
                          {event.organizerBrand?.logoUrl && (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-control border border-line bg-white">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={event.organizerBrand.logoUrl}
                                alt={`${event.organizerBrand.name} logo`}
                                className="h-full w-full object-contain p-1"
                              />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <h3 className="break-words text-base">{event.title}</h3>
                            {event.organizerBrand?.name && (
                              <p className="text-sm text-muted">By {event.organizerBrand.name}</p>
                            )}
                          </div>
                          <span className={`badge shrink-0 ${meta.classes}`}>{meta.label}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted">
                          <AppDate value={event.date} fallback="No date" />, {isTeamEvent ? "teams" : "one by one"},{" "}
                          <span title={gradeTitle}>{gradeSummary}</span>
                        </p>
                        {event.registrationDeadline && (
                          <p className="text-sm text-muted">
                            Join by <AppDate value={event.registrationDeadline} fallback="Not set" />
                          </p>
                        )}
                        <p className="mt-1 line-clamp-2 text-sm text-ink">{event.description}</p>
                        <p className="mt-2 text-sm text-ink">
                          {isApproved && (
                            <><strong>{registered}</strong> {getUnitLabel(event)} from your school. </>
                          )}
                          <strong>{schoolCount}</strong> {schoolCount === 1 ? "school" : "schools"} and{" "}
                          <strong>{totalParticipants}</strong> {getUnitLabel(event).toLowerCase()} in total.
                        </p>
                        {isApproved && (
                          <>
                            <ol className="steps mt-3" aria-label="Progress">
                              {steps.map((step) => (
                                <li key={step.label} className={step.active ? "is-now" : step.complete ? "is-done" : ""} aria-current={step.active ? "step" : undefined}>
                                  <span className="max-sm:sr-only">{step.label}</span>
                                </li>
                              ))}
                            </ol>
                          </>
                        )}
                        <p className="mt-1 text-sm text-muted">Now: {stageLabel}</p>
                      </div>

                      <div className="flex flex-wrap gap-2 lg:w-48 lg:flex-col">
                        {isWithdrawn ? (
                          <span className="self-center text-sm text-muted">No longer available</span>
                        ) : isApproved ? (
                          <>
                            <Link
                              href={joinable ? `${manageHref}?tab=registrations` : manageHref}
                              className="btn btn-primary max-lg:w-full"
                            >
                              {joinable ? "Add students" : event.resultsPublished ? "See results" : "Open event"}
                            </Link>
                            {joinable && (
                              <>
                                <Link href={manageHref} className="btn btn-secondary max-lg:flex-1">
                                  Open event
                                </Link>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setDeclineTarget(event)}
                                  className="btn btn-soft-danger max-lg:flex-1"
                                >
                                  Leave event
                                </button>
                              </>
                            )}
                          </>
                        ) : canJoin ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => decideInvitation(event, "approve")}
                              className="btn btn-primary max-lg:flex-1"
                            >
                              {isBusy ? "Saving..." : status === "DISAPPROVED" ? "Join again" : "Join event"}
                            </button>
                            {status === "PENDING" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => decideInvitation(event, "decline")}
                                className="btn btn-secondary max-lg:flex-1"
                              >
                                Decline
                              </button>
                            )}
                          </>
                        ) : (
                          <span className="self-center text-sm text-muted">
                            {registrationClosedForJoin
                              ? getRegistrationCloseReason(event) === "EVENT_DATE"
                                ? "Registration expired"
                                : "Registration closed"
                              : "View only"}
                          </span>
                        )}
                      </div>
                    </div>
                    {isApproved && joinable && !isTeamEvent && (
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 border-t border-line px-4 py-2 text-sm text-ink">
                        <input
                          type="checkbox"
                          checked={Boolean(event.studentSelfRegistration)}
                          disabled={isBusy}
                          onChange={() => toggleSelfRegistration(event)}
                          className="h-5 w-5 shrink-0 accent-brand"
                        />
                        Students can also join by themselves
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(declineTarget)}
        title="Leave this platform event?"
        message={
          declineTarget
            ? `Your school will leave "${declineTarget.title}". Any students you registered for this event will be withdrawn. You can rejoin later while registration is open.`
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
