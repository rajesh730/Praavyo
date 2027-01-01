"use client";

import { Bell } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import NoticeFeed from "@/components/notices/NoticeFeed";
import PageHeader from "@/components/ui/PageHeader";
import useNotificationInbox from "@/lib/client/useNotificationInbox";

/** Every notice of the student: the school's, their events' and Praavyo's. */
export default function StudentNoticeBoard({ inMySchool = false }) {
  const { loading, error, notifications } = useNotificationInbox({
    listUrl: "/api/student/notifications",
    readUrl: "/api/student/notifications/read",
    limit: 100,
    realtimeChannel: "student-notifications",
    markVisibleOnLoad: true,
  });

  if (loading) return <LoadingState title="Loading notices" message="One moment." />;
  if (error) return <AlertBanner type="error" title="Unable to load notices" message={error} />;

  return (
    <div>
      {/* A tab of My School already shows this name. */}
      {inMySchool ? <h1 className="sr-only">Notices</h1> : <PageHeader title="Notices" />}
      {notifications.length === 0
        ? <EmptyState icon={Bell} title="No notices yet" description="New notices appear here." />
        : <NoticeFeed notices={notifications} ownPage="/student/notices" />}
    </div>
  );
}
