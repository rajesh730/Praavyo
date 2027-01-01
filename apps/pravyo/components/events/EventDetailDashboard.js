"use client";
/* eslint-disable react-hooks/set-state-in-effect -- effects synchronize route params and async event data into the dashboard. */

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import EventInfoHeader from "./EventInfoHeader";
import ManagementTabs from "./ManagementTabs";
import EventManagersPanel from "./EventManagersPanel";
import StudentEventStanding from "./StudentEventStanding";
import EventEditorForm from "./EventEditorForm";
import Modal from "@/components/shared/Modal";
import { canChangeEvent, isEventOver } from "@/lib/events/eventPage";
import { useSession } from "next-auth/react";
import { ArrowLeft as FaArrowLeft } from "lucide-react";
import LoadingState from "@/components/ui/LoadingState";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import AlertBanner from "@/components/ui/AlertBanner";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import DashboardLayout from "@/components/layout/DashboardLayout";

/** One event's page, inside the same app shell as every other screen. */
export default function EventDetailDashboard() {
  return (
    <DashboardLayout>
      <EventDetail />
    </DashboardLayout>
  );
}

function EventDetail() {
  const params = useParams();
  const searchParams = useSearchParams();
  const eventId = params.id;
  const { data: session } = useSession();

  const [eventData, setEventData] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || "overview"
  );
  const [loadError, setLoadError] = useState("");
  const [loadForbidden, setLoadForbidden] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    if (requestedTab) {
      setActiveTab(requestedTab);
    }
  }, [searchParams]);

  // Also runs whenever something changes on the server: what is on the screen
  // stays there meanwhile, so nobody loses their place or their ticks.
  const fetchEventData = useCallback(async () => {
    try {
      setLoadError("");
      const res = await fetch(`/api/events/${eventId}/manage`);
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setEventData(data);
      } else {
        setEventData(null);
        setLoadForbidden(res.status === 403);
        setLoadError(data.message || "Failed to load event data.");
      }
    } catch (error) {
      setLoadError(error.message || "Failed to load event data.");
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchEventData();
  }, [fetchEventData]);

  useEffect(() => {
    const loadTeachers = async () => {
      try {
        const res = await fetch("/api/teachers?limit=200&status=ACTIVE", { cache: "no-store" });
        if (!res.ok) {
          setTeachers([]);
          return;
        }
        const data = await readJson(res);
        setTeachers(Array.isArray(data.teachers) ? data.teachers : []);
      } catch (error) {
        console.error("Failed to load teachers", error);
        setTeachers([]);
      }
    };

    if (session?.user?.role === "SCHOOL_ADMIN") {
      void loadTeachers();
    }
  }, [session?.user?.role]);

  useRealtimeChannel(
    ["events", eventId ? `event-${eventId}` : null].filter(Boolean),
    useCallback(() => {
      void fetchEventData();
    }, [fetchEventData])
  );

  if (loading && !eventData) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingState
          title="Loading event details"
          message="Preparing overview, participants, results, and certificates."
        />
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="">
        <div className="card mx-auto max-w-2xl p-4 sm:p-5 text-center">
          <h1 className="font-semibold text-ink">Event could not load</h1>
          <p className="mt-2 text-muted">
            {loadForbidden && session?.user?.role === "TEACHER"
              ? // A teacher the school has just taken off this event.
                "You are not managing this event any more. Ask your school office if this is a mistake."
              : loadError || "Event not found or you do not have access."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {session?.user?.role === "TEACHER" && (
              <Link href="/teacher/dashboard?tab=events" className="btn btn-secondary font-semibold">
                Back to my events
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                fetchEventData();
              }}
              className="btn btn-primary"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { event, requests, capacityInfo, roundsSummary, certificatesIssued } = eventData;
  const role = session?.user?.role;
  const independentViewer = Boolean(session?.user?.independent);
  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      const res = await fetch(`/api/events/${archiveTarget._id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to archive event.");
      }
      setFeedback({
        type: "success",
        title: "Event archived",
        message: `${archiveTarget.title} moved to event history.`,
      });
      setArchiveTarget(null);
      await fetchEventData();
    } catch (error) {
      setFeedback({
        type: "error",
        title: "Event was not archived",
        message: error.message || "Please retry after checking the connection.",
      });
      setArchiveTarget(null);
    }
  };
  const backHref =
    session?.user?.role === "SUPER_ADMIN"
      ? "/admin/dashboard?tab=events"
      : session?.user?.role === "STUDENT"
      ? "/student/events"
      : session?.user?.role === "TEACHER"
      ? "/teacher/dashboard?tab=events"
      : session?.user?.role === "ORGANIZER"
      ? "/organizer/events"
      : "/school/dashboard?tab=school-events";
  const backLabel =
    session?.user?.role === "SUPER_ADMIN"
      ? "Back to Dashboard"
      : "Back to Dashboard";

  return (
    <div>
        <div className="mb-4 max-lg:hidden">
          <Link
            href={backHref}
            className="btn btn-secondary inline-flex items-center gap-2 font-semibold transition-colors"
          >
            <FaArrowLeft />
            {session?.user?.role === "SUPER_ADMIN" ? backLabel : "Back to Events"}
          </Link>
        </div>
      {/* Header */}
      <EventInfoHeader
        event={event}
        // A student with no school is not told how many schools join.
        capacityInfo={independentViewer ? { ...capacityInfo, schoolCount: 0 } : capacityInfo}
        showNextStep={role !== "STUDENT"}
        tellHost={role === "STUDENT"}
        canChange={canChangeEvent(event, role)}
        onEdit={() => setEditingEvent(event)}
        onArchive={() => setArchiveTarget(event)}
      />

      {role === "STUDENT" && <StudentEventStanding eventId={event._id} onChange={fetchEventData} />}

      {/* Main Content */}
      <div className="mt-4">
        {feedback && (
          <div className="mb-5">
            <AlertBanner
              type={feedback.type}
              title={feedback.title}
              message={feedback.message}
            />
          </div>
        )}
        {/* Management Tabs */}
        <ManagementTabs
          requests={requests}
          roundsSummary={roundsSummary}
          certificatesIssued={certificatesIssued}
          event={event}
          currentUserRole={role}
          independentViewer={independentViewer}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onDataChange={fetchEventData}
        >
          {event.eventScope === "SCHOOL" && (
            <EventManagersPanel
              // Remount when the saved list changes (another admin, realtime).
              key={(event.assignedMentors || []).map((teacher) => String(teacher?._id || teacher)).join(",")}
              event={event}
              teachers={teachers}
              canEdit={role === "SCHOOL_ADMIN" && !isEventOver(event)}
            />
          )}
        </ManagementTabs>
      </div>
      {editingEvent && (
        <Modal bare size="lg" title="Edit event" onClose={() => setEditingEvent(null)}>
          <EventEditorForm
            teachers={teachers}
            ownerMode={
              session?.user?.role === "SUPER_ADMIN" || event.eventScope === "PLATFORM"
                ? "platform"
                : "school"
            }
            showFeaturedOnLanding={session?.user?.role === "SUPER_ADMIN"}
            initialData={editingEvent}
            onEventCreated={async () => {
              setEditingEvent(null);
              await fetchEventData();
            }}
            onCancel={() => setEditingEvent(null)}
          />
        </Modal>
      )}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive this event?"
        message={
          archiveTarget
            ? `${archiveTarget.title} will move to event history. You can restore it later from archived events.`
            : ""
        }
        confirmLabel="Archive event"
        tone="danger"
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
      />
    </div>
  );
}
