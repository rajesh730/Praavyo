"use client";

import { useSession } from "next-auth/react";
import NotificationBell from "@/components/notifications/NotificationBell";

export default function StudentNotificationCenter() {
  const independent = Boolean(useSession().data?.user?.independent);
  return (
    <NotificationBell
      listUrl="/api/student/notifications"
      readUrl="/api/student/notifications/read"
      realtimeChannel="student-notifications"
      limit={15}
      title="Notifications"
      subtitle={independent ? "Notices, events & your activity" : "School updates, events & your activity"}
      viewAllHref="/student/notices"
      viewAllLabel="See all notifications"
      toastMessageBuilder={(notification) =>
        notification.noticeType === "ACHIEVEMENT"
          ? `🎉 ${notification.title}`
          : notification.noticeType === "MAGAZINE"
          ? `Magazine update: ${notification.title}`
          : notification.noticeType === "EVENT"
          ? independent ? notification.title : `New event notice: ${notification.title}`
          : independent || notification.noticeType === "DESK"
          ? notification.title
          : `New school notice: ${notification.title}`
      }
    />
  );
}
