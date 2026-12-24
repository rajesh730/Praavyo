"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import Link from "next/link";
import { CalendarDays as FaCalendarAlt, CircleCheck as FaCheckCircle, Circle as FaCircle, Trophy as FaTrophy, Users as FaUsers } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import { whenLine } from "@/lib/events/eventWhen";
import AppDate from "@/components/common/AppDate";
import { askConfirm } from "@pravyo/ui/dialogs";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import EventFilterBar from "@/components/events/EventFilterBar";
import EventListCard from "@/components/events/EventListCard";
import { useDashboardLink } from "@/components/dashboard/DashboardLinkProvider";
import {
  isCompletedEvent,
  isLiveEvent,
  isRegistrationOpenEvent,
  isTerminalEvent,
  matchesEventFacets,
  matchesEventListFilter,
} from "@/lib/events/eventListTaxonomy";

// Sub-tabs that carry a "new activity" red dot map to a seen-surface.
const TAB_SEEN_SURFACE = {
  COMPLETED: "student.eventResults",
};

function formatType(value) {
  return String(value || "EVENT").replaceAll("_", " ");
}

function isCancelled(event) {
  return String(event.lifecycleStatus || "ACTIVE").toUpperCase() === "CANCELLED";
}

function getStudentStatus(event) {
  if (event.participationStatus) return event.participationStatus;
  if (event.isGradeEligible === false) return "NOT_ELIGIBLE";
  if (event.canRequest) return "CAN_ENROLL";
  return "SCHOOL_MANAGED";
}

function formatStudentStatus(status) {
  const labels = {
    PENDING: "Pending",
    APPROVED: "Registered",
    ENROLLED: "Enrolled",
    REJECTED: "Declined",
    NOT_ELIGIBLE: "Not for your grade",
    CAN_ENROLL: "Open to join",
    SCHOOL_MANAGED: "Your school registers you",
  };
  return labels[status] || formatType(status);
}

function statusClasses(status) {
  if (["APPROVED", "ENROLLED"].includes(status)) {
    return "bg-success-soft text-success";
  }
  if (status === "PENDING") return "bg-warning-soft text-warning";
  if (status === "REJECTED" || status === "NOT_ELIGIBLE") {
    return "bg-danger-soft text-danger";
  }
  if (status === "CAN_ENROLL") return "bg-brand-soft text-brand-strong";
  return "bg-surface-2 text-muted";
}

export default function StudentEventsManager({ independent = false }) {
  const { getIndicator, markSurfaceSeen } = useWorkIndicators({ enabled: !independent });
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useRememberedState("student-events:status", "ALL");
  const [search, setSearch] = useRememberedState("student-events:search", "");
  const [typeFilter, setTypeFilter] = useRememberedState("student-events:type", "");
  const [gradeFilter, setGradeFilter] = useRememberedState("student-events:grade", "");
  const [showFilters, setShowFilters] = useRememberedState("student-events:show-filters", true);
  const [feedback, setFeedback] = useState(null);
  // What an independent student must do before joining any event.
  const [requirement, setRequirement] = useState(null);
  const [certificateLoadingId, setCertificateLoadingId] = useState("");
  const openLink = useDashboardLink();

  const loadEvents = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch("/api/events/hub/available", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Student events could not be loaded.");
      }
      setEvents(Array.isArray(data.events) ? data.events : []);
      setRequirement(data.requirement || null);
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Events could not be loaded",
        message: error.message || "Please retry or check the server connection.",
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

  useRealtimeChannel(
    "events",
    useCallback(() => {
      void loadEvents({ silent: true });
    }, [loadEvents])
  );

  const enroll = async (event) => {
    try {
      setFeedback(null);
      const res = await fetch(`/api/events/${event._id}/participate`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || "Enrollment failed.");
      setFeedback({
        type: "success",
        title: "Enrollment complete",
        message: `You are enrolled in ${event.title}.`,
      });
      await loadEvents({ silent: true });
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Enrollment failed",
        message: error.message || "Please retry after checking registration rules.",
      });
    }
  };

  const withdraw = async (event) => {
    if (!(await askConfirm({ title: `Withdraw from ${event.title || "this event"}?`, message: "Your place will be given up.", confirmLabel: "Withdraw", tone: "danger" }))) return;
    try {
      setFeedback(null);
      const res = await fetch(`/api/events/${event._id}/participate`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(data.error || data.message || "Withdrawal failed.");
      setFeedback({
        type: "success",
        title: "Withdrawn",
        message: `You have withdrawn from ${event.title}.`,
      });
      await loadEvents({ silent: true });
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Withdrawal failed",
        message: error.message || "Please retry after checking registration rules.",
      });
    }
  };

  const openStudentCertificate = async (event) => {
    try {
      setCertificateLoadingId(event._id);
      setFeedback(null);
      const res = await fetch(`/api/events/${event._id}/certificates/student`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Certificate could not be loaded.");
      }

      const certificates = Array.isArray(data.certificates) ? data.certificates : [];
      const certificate = certificates.find((item) => item.certificateUrl);
      if (!certificate) {
        throw new Error(
          data.resultState || "No issued certificate is assigned to your account yet."
        );
      }

      // Opens in the dashboard's certificate viewer, not a public tab.
      openLink(certificate.certificateUrl);
    } catch (error) {
      setFeedback({
        type: "warning",
        title: "Certificate unavailable",
        message: error.message || "No certificate is assigned to your account yet.",
      });
    } finally {
      setCertificateLoadingId("");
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

  const metrics = useMemo(() => {
    const activeRecords = events.filter((event) => !isTerminalEvent(event));
    return {
      live: events.filter(isLiveEvent).length,
      registrationOpen: events.filter(isRegistrationOpenEvent).length,
      myEvents: events.filter((event) => Boolean(event.participationStatus)).length,
      completed: events.filter(isCompletedEvent).length,
      activeRecords: activeRecords.length,
    };
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter(
      (event) =>
        matchesEventListFilter(event, activeFilter, {
          isMine: Boolean(event.participationStatus),
        }) &&
        matchesEventFacets(event, {
          search,
          type: typeFilter,
          grade: gradeFilter,
        })
    );
  }, [activeFilter, events, gradeFilter, search, typeFilter]);

  const filterTabs = [
    { key: "LIVE", label: "Live", icon: FaCircle, count: metrics.live },
    { key: "REGISTRATION", label: "Registration Open", icon: FaUsers, count: metrics.registrationOpen },
    { key: "ALL", label: "All Events", icon: FaCalendarAlt, count: metrics.activeRecords },
    { key: "MINE", label: "My Events", icon: FaCheckCircle, count: metrics.myEvents },
    { key: "COMPLETED", label: "Completed", icon: FaTrophy, count: metrics.completed, surface: TAB_SEEN_SURFACE.COMPLETED },
  ];

  return (
    <div className="space-y-4">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
        />
      )}

      {requirement && (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-ink">{requirement.message}</p>
          <Link href={requirement.code === "EMAIL_NOT_CONFIRMED" ? "/student/account?tab=security" : "/student/account?tab=personal"} className="btn btn-secondary">
            {requirement.code === "EMAIL_NOT_CONFIRMED" ? "Confirm email" : requirement.code === "PARENT_PHONE_MISSING" ? "Add phone number" : "Confirm grade"}
          </Link>
        </div>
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
              title="Loading student events"
              message="Preparing registrations, notices, rounds, and results."
            />
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              icon={FaCalendarAlt}
              title={independent ? "No open events right now" : "No student events found"}
              description={independent ? "Events you can join by yourself will appear here." : "Adjust filters or check again after your school publishes an event."}
            />
          ) : (
            <div className="space-y-3">
              {filteredEvents.map((event) => {
                const studentStatus = getStudentStatus(event);
                const finished = isCompletedEvent(event);
                const cancelled = isCancelled(event);
                const canJoin = event.canRequest && !event.participationStatus && !finished && !cancelled;
                const eventHref = `/student/events/${event._id}${finished ? "?tab=results" : ""}`;

                return (
                  <EventListCard
                    key={event._id}
                  >
                    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                      <Link href={eventHref} className="flex min-w-0 flex-1 items-center gap-4">
                        <span className="flex h-16 w-20 shrink-0 items-center justify-center rounded-control bg-brand-soft px-2 text-center text-sm font-semibold text-brand-strong">
                          <AppDate value={event.date} fallback="No date" />{whenLine(event)}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-base font-semibold text-ink [overflow-wrap:anywhere]">{event.title}</span>
                          <span className={`badge mt-1.5 ${cancelled ? "badge-danger" : statusClasses(studentStatus)}`}>
                            {cancelled ? "Cancelled" : finished ? "Completed" : formatStudentStatus(studentStatus)}
                          </span>
                        </span>
                      </Link>
                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        {canJoin ? (
                          <button type="button" onClick={() => enroll(event)} className="btn btn-primary max-sm:flex-1">Join event</button>
                        ) : (
                          <Link href={eventHref} className="btn btn-secondary max-sm:flex-1">{finished ? "See results" : "Open event"}</Link>
                        )}
                        {/* Only for those it concerns: the event page has neither. */}
                        {finished && event.participationStatus && (
                          <button type="button" onClick={() => openStudentCertificate(event)} disabled={certificateLoadingId === event._id} className="btn btn-ghost">
                            {certificateLoadingId === event._id ? "Opening..." : "My certificate"}
                          </button>
                        )}
                        {event.canWithdraw && !finished && !cancelled && (
                          <button type="button" onClick={() => withdraw(event)} className="btn btn-ghost">Withdraw</button>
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
