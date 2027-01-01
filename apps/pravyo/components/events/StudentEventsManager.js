"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import Link from "next/link";
import { CalendarDays, LogOut, Target } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import useShowMore from "@pravyo/ui/showMore";
import { askConfirm } from "@pravyo/ui/dialogs";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import EventFilterBar from "@/components/events/EventFilterBar";
import EventCard from "@/components/events/EventCard";
import EventHost from "@/components/events/EventHost";
import { HOSTS, groupByHost } from "@/lib/events/eventHost";
import { eventBadge } from "@/lib/events/eventBadge";
import { useDashboardLink } from "@/components/dashboard/DashboardLinkProvider";
import {
  isCompletedEvent,
  isTerminalEvent,
  matchesEventFacets,
} from "@/lib/events/eventListTaxonomy";

/** Three places, and every event is in exactly one: still to join, mine, or over without me. */
export function eventPlace(event) {
  if (event.participationStatus) return "MINE";
  return isCompletedEvent(event) || isTerminalEvent(event) ? "FINISHED" : "OPEN";
}
const PLACES = [["OPEN", "Events"], ["MINE", "My events"], ["FINISHED", "Finished"]];

const hostOrder = ({ host }) => HOSTS.findIndex(([kind]) => kind === host?.kind);
/** Each kind of organiser together. My own and finished ones: the newest first. */
const inOrder = (events, place) =>
  [...events].sort((a, b) => hostOrder(a) - hostOrder(b) || (place === "OPEN" ? 1 : -1) * (new Date(a.date || 0) - new Date(b.date || 0)));

function getStudentStatus(event) {
  if (event.participationStatus) return event.participationStatus;
  if (event.isGradeEligible === false) return "NOT_ELIGIBLE";
  if (event.canRequest) return "CAN_ENROLL";
  return "SCHOOL_MANAGED";
}

const STUDENT_STATUS = {
  PENDING: { label: "Waiting", tone: "warning" },
  APPROVED: { label: "You joined", tone: "success" },
  ENROLLED: { label: "You joined", tone: "success" },
  REJECTED: { label: "Declined", tone: "neutral" },
  NOT_ELIGIBLE: { label: "Not for your grade", tone: "neutral" },
  CAN_ENROLL: { label: "Open to join", tone: "brand" },
  SCHOOL_MANAGED: { label: "Your school registers you", tone: "neutral" },
};

/** One event for a student: where they stand, and the one thing to do. */
export function StudentEventCard({ event, openingCertificate = false, onJoin, onWithdraw, onCertificate }) {
  const over = isCompletedEvent(event) || isTerminalEvent(event);
  const finished = over && !isTerminalEvent(event);
  const joined = Boolean(event.participationStatus);
  const canJoin = event.canRequest && !joined && !over;
  const href = `/student/events/${event._id}${finished ? "?tab=results" : ""}`;
  return (
    <EventCard
      event={event}
      href={href}
      by={<EventHost host={event.host} />}
      status={over ? eventBadge(event) : STUDENT_STATUS[getStudentStatus(event)] || eventBadge(event)}
      details={[over && joined && "You joined"]}
      action={
        canJoin ? (
          <button type="button" onClick={onJoin} className="btn btn-primary">Join event</button>
        ) : (
          <>
            <Link href={href} className="btn btn-secondary">{finished ? "See results" : "Open event"}</Link>
            {finished && joined && (
              <button type="button" onClick={onCertificate} disabled={openingCertificate} className="btn btn-secondary">
                {openingCertificate ? "Opening…" : "My certificate"}
              </button>
            )}
          </>
        )
      }
      options={[event.canWithdraw && !over && { label: "Withdraw", icon: LogOut, onSelect: onWithdraw, danger: true }]}
    >
      {canJoin && event.description && <p className="line-clamp-2">{event.description}</p>}
      {event.fits && !joined && !over && (
        <p className="flex items-center gap-1.5 font-medium text-ink"><Target aria-hidden size={16} className="shrink-0 text-brand" /> Goes with your direction: {event.fits}</p>
      )}
    </EventCard>
  );
}

export default function StudentEventsManager({ independent = false, ownSchool = false }) {
  const { getIndicator, markSurfaceSeen } = useWorkIndicators({ enabled: !independent });
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useRememberedState("student-events:place", "");
  const [search, setSearch] = useRememberedState("student-events:search", "");
  const [typeFilter, setTypeFilter] = useRememberedState("student-events:type", "");
  const [gradeFilter, setGradeFilter] = useRememberedState("student-events:grade", "");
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
      setEvents((Array.isArray(data.events) ? data.events : []).filter((event) => !ownSchool || event.eventScope === "SCHOOL"));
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
  }, [ownSchool]);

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

  const countOf = useMemo(() => Object.fromEntries(PLACES.map(([key]) => [key, events.filter((event) => eventPlace(event) === key).length])), [events]);
  // The first place that holds something, until the student chooses one.
  const place = activeFilter || PLACES.find(([key]) => countOf[key])?.[0] || "OPEN";

  const filteredEvents = useMemo(
    () => inOrder(events.filter((event) => eventPlace(event) === place && matchesEventFacets(event, { search, type: typeFilter, grade: gradeFilter })), place),
    [events, gradeFilter, place, search, typeFilter]
  );

  const [shown, more] = useShowMore(filteredEvents);

  // "My events" carries the red dot of a new result.
  const filterTabs = PLACES.map(([key, label]) => ({ key, label, count: countOf[key], surface: key === "MINE" ? "student.eventResults" : undefined }));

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
            {requirement.code === "EMAIL_NOT_CONFIRMED" ? "Confirm email" : "Confirm grade"}
          </Link>
        </div>
      )}

      <EventFilterBar
        tabs={filterTabs}
        activeFilter={place}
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
          icon={CalendarDays}
          title={events.length > 0 ? "No events match" : independent ? "No open events right now" : "No events yet"}
          description={events.length > 0 ? "Try another tab or clear the search." : independent ? "Events you can join by yourself will appear here." : "Events from your school will appear here."}
        />
      ) : (
        <>
          {groupByHost(shown).map(({ kind, title, events: rows }) => (
            <section key={kind} aria-label={title || "Events"} className="space-y-3">
              {title && <h2 className="pt-1">{title}</h2>}
              {rows.map((event) => (
                <StudentEventCard
                  key={event._id}
                  event={event}
                  openingCertificate={certificateLoadingId === event._id}
                  onJoin={() => enroll(event)}
                  onWithdraw={() => withdraw(event)}
                  onCertificate={() => openStudentCertificate(event)}
                />
              ))}
            </section>
          ))}
          {more}
        </>
      )}
    </div>
  );
}
