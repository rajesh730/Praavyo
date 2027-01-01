"use client";

import { useCallback, useEffect } from "react";
import StudentEventsManager from "@/components/events/StudentEventsManager";
import StudentPrograms from "@/components/programs/StudentPrograms";
import MyTrainings from "@/components/trainings/MyTrainings";
import PageHeader from "@/components/ui/PageHeader";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";

/** `ownSchool`: the Events tab of My School, with only what their school organises. */
export default function StudentEventWorkspace({ independent = false, ownSchool = false }) {
  const { loadIndicators } = useWorkIndicators({ enabled: !independent });
  const markEventNotificationsRead = useCallback(async () => {
    // School notices: a student without a school has none.
    if (independent) return;
    try {
      const res = await fetch("/api/student/notifications?limit=100", {
        cache: "no-store",
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok || !Array.isArray(payload.notifications)) return;

      const unreadEventNotifications = payload.notifications.filter(
        (notification) =>
          notification.noticeType === "EVENT" && !notification.isRead
      );

      if (unreadEventNotifications.length === 0) {
        await loadIndicators({ silent: true });
        return;
      }

      await fetch("/api/student/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notifications: unreadEventNotifications.map((notification) => ({
            id: notification.id,
            noticeType: notification.noticeType,
            storageType: notification.storageType,
          })),
        }),
      }).catch(() => {});
      await loadIndicators({ silent: true });
    } catch (_error) {
      await loadIndicators({ silent: true });
    }
  }, [independent, loadIndicators]);

  useEffect(() => {
    void markEventNotificationsRead();
  }, [markEventNotificationsRead]);

  useRealtimeChannel(
    "student-notifications",
    useCallback(() => {
      void markEventNotificationsRead();
    }, [markEventNotificationsRead])
  );

  return (
    <div className="space-y-4 text-ink">
        {ownSchool ? <h1 className="sr-only">School events</h1> : <PageHeader title="Events" />}

        {!ownSchool && <MyTrainings />}

        {!independent && <StudentPrograms />}

        <StudentEventsManager independent={independent} ownSchool={ownSchool} />
    </div>
  );
}
