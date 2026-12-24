"use client";

import { useRouter } from "next/navigation";
import { Archive as FaArchive, SquarePen as FaEdit } from "lucide-react";
import WhoJoined from "./WhoJoined";
import RoundsTab from "./RoundsTab";
import EventOverviewTab from "./EventOverviewTab";
import EventResultsManager from "@/components/events/EventResultsManager";
import EventNoticeManager from "./EventNoticeManager";
import EventParticipationForm from "./EventParticipationForm";
import StudentEventCertificatesPanel from "./StudentEventCertificatesPanel";

export default function ManagementTabs({
  requests,
  capacityInfo,
  roundsSummary = null,
  certificatesIssued = 0,
  event,
  currentUserRole = "",
  // A student with no school: nobody passes event notices on, so they read them here.
  independentViewer = false,
  canManagePlatformOperations = false,
  activeTab,
  setActiveTab,
  onDataChange,
  onEdit,
  onArchive,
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
  const canControlEventOperations =
    !isPlatformCompetition || canManagePlatformOperations;
  // A school writes every notice, event announcements included, in
  // Dashboard → Notices → School notices. Teachers running the event, the
  // super admin (platform events) and students (read only) keep this tab.
  const schoolManagesNoticesCentrally = currentUserRole === "SCHOOL_ADMIN";
  const eventNoticesHref = "/school/dashboard?tab=notices&section=school";
  const isCompletedEvent =
    event.resultsPublished ||
    ["COMPLETED", "ARCHIVED"].includes(
      String(event.lifecycleStatus || "ACTIVE").toUpperCase()
    );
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
  const completedRounds = roundsSummary
    ? `${roundsSummary.completed}/${roundsSummary.total}`
    : event.resultsPublished
    ? "1/1"
    : "0/1";
  // Only genuinely unique actions live here — navigation between sections is the
  // job of the tab bar above, so we don't duplicate those as buttons.
  const quickActions = [
    !isReadOnly &&
      canControlEventOperations &&
      !isCompletedEvent && { label: "Edit", icon: FaEdit, onClick: onEdit },
    !isReadOnly &&
      canControlEventOperations &&
      !isCompletedEvent && {
        label: "Archive",
        icon: FaArchive,
        onClick: onArchive,
        danger: true,
      },
  ].filter((action) => action && typeof action.onClick === "function");

  return (
    <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px] lg:items-start">
      <div className="card overflow-hidden">
        <div role="tablist" aria-label="Parts of this event" className="scrollbar-hidden flex overflow-x-auto border-b border-line">
          {availableTabs.map((tab) => {
            const isSelected = selectedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={(clicked) => {
                  setActiveTab(tab.id);
                  clicked.currentTarget.scrollIntoView({ inline: "center", block: "nearest" });
                }}
                className={`min-h-12 shrink-0 border-b-[3px] px-4 text-sm ${isSelected ? "border-marigold font-semibold text-ink" : "border-transparent font-medium text-muted hover:text-ink"}`}
              >
                {tab.label}
                {tab.count > 0 && <span className="ml-1.5 text-muted">{tab.count}</span>}
              </button>
            );
          })}
        </div>

        <div className="p-4">
          {selectedTab === "overview" && (
            <EventOverviewTab
              event={event}
              requests={requests}
              setActiveTab={setActiveTab}
            />
          )}

          {selectedTab === "joined" && (
            <WhoJoined eventId={event.id || event._id} entries={allRequests} isOrganizer={currentUserRole === "ORGANIZER"} />
          )}

          {selectedTab === "registrations" && (
            <EventParticipationForm
              event={event}
              isEditing={allRequests.length > 0}
              onSuccess={onDataChange}
            />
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
              eventTitle={event.title}
              readOnly={isReadOnly}
            />
          )}

          {selectedTab === "results" && (
            isReadOnly ? (
              <StudentEventCertificatesPanel eventId={event.id || event._id} />
            ) : (
              <EventResultsManager
                fixedEventId={event.id || event._id}
                // Only the event's operator can edit results. For a platform
                // event a participating school can view their own students'
                // results, so it is read-only for them.
                readOnly={isReadOnly || !canControlEventOperations}
                title="Event Results & Certificates"
                description={
                  canControlEventOperations
                    ? "Review the final placements and school-issued digital certificates."
                    : "View your students' final placements and certificates when they are available."
                }
              />
            )
          )}
        </div>
      </div>

      <aside className="card p-4">
        <dl className="m-0 divide-y divide-line">
          {[
            !independentViewer && isPlatformCompetition && capacityInfo.schoolCount > 0 && ["Schools taking part", capacityInfo.schoolCount],
            [event.participationFormat === "TEAM" ? "Teams joined" : "Students joined", capacityInfo.filled || 0],
            canControlEventOperations && roundsSummary?.total > 0 && ["Rounds finished", completedRounds],
            certificatesIssued > 0 && ["Certificates given", certificatesIssued],
          ].filter(Boolean).map(([name, value]) => (
            <div key={name} className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0">
              <dt className="text-muted">{name}</dt>
              <dd className="m-0 font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        {selectedTab === "notices" && (
          <p className="border-t border-line pt-3 text-sm text-muted">
            {independentViewer
              ? "News from the organiser about this event."
              : <>Published notices show on the public event page and on the school&apos;s event card.</>}
          </p>
        )}
        {quickActions.length > 0 && (
          <div className="mt-2 flex gap-2 border-t border-line pt-3 lg:flex-col">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button key={action.label} type="button" onClick={action.onClick} className={`btn max-lg:flex-1 ${action.danger ? "btn-soft-danger" : "btn-secondary"}`}>
                  <Icon aria-hidden /> {action.label}
                </button>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
}
