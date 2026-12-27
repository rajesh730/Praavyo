"use client";

import NotificationBell from "@/components/notifications/NotificationBell";

export default function SchoolNotificationCenter() {
  return (
    <NotificationBell
      listUrl="/api/school/notifications"
      readUrl="/api/school/notifications/read"
      realtimeChannel="school-notifications"
      limit={15}
      title="Notifications"
      subtitle="Notices, inquiries & updates"
      viewAllHref="/school/dashboard?tab=notices&section=received"
      viewAllLabel="See all notifications"
      toastMessageBuilder={(notification) =>
        // SchoolInquiryAlert announces inquiries on every school page.
        notification.noticeType === "INQUIRY"
          ? ""
          : notification.noticeType === "MAGAZINE"
          ? `Magazine update: ${notification.title}`
          : notification.noticeType === "EVENT"
          ? `New event notice: ${notification.title}`
          : notification.noticeType === "DESK"
          ? notification.title
          : `New platform notice: ${notification.title}`
      }
    />
  );
}
