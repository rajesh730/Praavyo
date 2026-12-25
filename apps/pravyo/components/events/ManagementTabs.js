"use client";

import { useRouter } from "next/navigation";
import { getRegistrationLockMessage } from "@pravyo/core/eventWorkflow";
import { isEventOver, runsEvent } from "@/lib/events/eventPage";
import WhoJoined, { JoinedStudents } from "./WhoJoined";
import RoundsTab from "./RoundsTab";
import EventOverviewTab from "./EventOverviewTab";
import EventResultsManager from "@/components/events/EventResultsManager";
import EventNoticeManager from "./EventNoticeManager";
import EventParticipationForm from "./EventParticipationForm";
import StudentEventCertificatesPanel from "./StudentEventCertificatesPanel";

export default function ManagementTabs({
  requests,
  roundsSummary = null,
  certificatesIssued = 0,
  event,
  currentUserRole = "",
  // A student with no school: nobody passes event notices on, so they read them here.
  independentViewer = false,
  activeTab,
  setActiveTab,
  onDataChange,
  // Shown under the first tab only.
  children = null,
}) {
  const router = useRouter();
  // Enrolled participants only — registration enrolls students directly, so the
  // roster is just who is in the event (no pending/approved/rejected review).
  const allRequests = [
    ...(requests.APPROVED || []),
    ...(requests.ENROLLED || []),
  ];
  const isPlatformCompetition = event.eventScope === "PLATFORM";
  // Students open this same dashboard read-only — they can view every tab but
  // edit nothing, and never see the Register Students tab.
  const isReadOnly = currentUserRole === "STUDENT";
  // The platform operator (super admin, or the talent organiser who owns the
  // event) runs it across schools; schools register their own students.
  const isSuperAdminPlatformManager =
    ["SUPER_ADMIN", "ORGANIZER"].includes(currentUserRole) && isPlatformCompetition;
  const canControlEventOperations = !isPlatformCompetition || runsEvent(event, currentUserRole);
  // A school writes every notice, event announcements included, in
  // Dashboard → Notices → School notices. Teachers running the event, the
  // super admin (platform events) and students (read only) keep this tab.
  const schoolManagesNoticesCentrally = currentUserRole === "SCHOOL_ADMIN";
  const eventNoticesHref = "/school/dashboard?tab=notices&section=school";
  const over = isEventOver(event);
  const listClosed = Boolean(getRegistrationLockMessage(event));
  const availableTabs = [
    {
      id: "overview",
      label: "Overview",
      count: null,
    },
    !isSuperAdminPlatformManager && !isReadOnly && {
      id: "registrations",
      label: "Students",
      count: allRequests.length,
    },
    isSuperAdminPlatformManager && {
      id: "joined",
      label: "Who joined",
      count: allRequests.length,
    },
    // A school or student in someone else's event follows its own entries.
    (canControlEventOperations || allRequests.length > 0) && {
      id: "rounds",
      label: "Rounds",
      count: null,
    },
    (canControlEventOperations || independentViewer) && !schoolManagesNoticesCentrally && {
      id: "notices",
      label: "Notices",
      count: null,
    },
    {
      id: "results",
      label: "Results",
      count: null,
    },
  ].filter(Boolean);
  const normalizedTab = activeTab === "manage" ? "registrations" : activeTab;
  const selectedTab = availableTabs.some((tab) => tab.id === normalizedTab)
    ? normalizedTab
    : "overview";

  return (
    <div className="mb-4 space-y-4">
      <div className="min-w-0">
        <div role="tablist" aria-label="Parts of this event" className="tabs mb-3">
          {availableTabs.map((tab) => (
            <button key={tab.id} type="button" role="tab" aria-selected={selectedTab === tab.id} onClick={() => setActiveTab(tab.id)} className="tab">
              {tab.label}
              {tab.count > 0 && <span className="font-medium text-muted">{tab.count}</span>}
            </button>
          ))}
        </div>

        <div className="card p-3.5 sm:p-4">
          {selectedTab === "overview" && (
            <EventOverviewTab
              event={event}
              requests={requests}
              roundsSummary={canControlEventOperations ? roundsSummary : null}
              certificatesIssued={certificatesIssued}
            />
          )}

          {selectedTab === "joined" && (
            <WhoJoined eventId={event.id || event._id} entries={allRequests} isOrganizer={currentUserRole === "ORGANIZER"} />
          )}

          {/* Only the school itself can add or take off students, while joining is open. */}
          {selectedTab === "registrations" && (
            currentUserRole === "SCHOOL_ADMIN" && !listClosed ? (
              <EventParticipationForm
                event={event}
                isEditing={allRequests.length > 0}
                onSuccess={onDataChange}
              />
            ) : (
              <JoinedStudents
                entries={allRequests}
                over={over}
                note={over ? "" : listClosed ? "Joining is closed, so this list cannot change." : "Your school adds the students."}
              />
            )
          )}

          {selectedTab === "rounds" && (
            <RoundsTab
              event={event}
              requests={allRequests}
              readOnly={isReadOnly || !canControlEventOperations}
              ownStudentsOnly={!isReadOnly && !canControlEventOperations}
              onAddNotice={() =>
                schoolManagesNoticesCentrally
                  ? router.push(eventNoticesHref)
                  : setActiveTab("notices")
              }
              onEventStarted={onDataChange}
              onCompetitionClosed={async () => {
                await onDataChange?.();
                setActiveTab("results");
              }}
            />
          )}

          {selectedTab === "notices" && (
            <EventNoticeManager
              eventId={event.id || event._id}
              readOnly={isReadOnly}
            />
          )}

          {selectedTab === "results" && (
            isReadOnly ? (
              <StudentEventCertificatesPanel eventId={event.id || event._id} />
            ) : (
              <EventResultsManager
                eventId={event.id || event._id}
                // Only the event's operator can edit results. For a platform
                // event a participating school can view their own students'
                // results, so it is read-only for them.
                readOnly={!canControlEventOperations}
              />
            )
          )}
        </div>
      </div>

      {selectedTab === "overview" && children}
    </div>
  );
}
