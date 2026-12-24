"use client";

import NotificationBell from "@/components/notifications/NotificationBell";

/** The organisation's bell: Praavyo's decisions, schools' answers, new students. */
export default function OrganizerNotificationCenter() {
  return (
    <NotificationBell
      listUrl="/api/organizer/notifications"
      readUrl="/api/organizer/notifications/read"
      realtimeChannel="organizer-notifications"
      limit={30}
      toastMessageBuilder={(notification) => notification.title}
    />
  );
}
