"use client";

import { useEffect, useMemo, useState } from "react";
import { useDashboardLink } from "@/components/dashboard/DashboardLinkProvider";
import { useParentApp } from "@/components/parent/ParentAppContext";
import { useParentNotifications } from "@/components/parent/ParentNotificationContext";
import ParentEmptyState from "@/components/parent/ParentEmptyState";
import TranslatableNotice from "@/components/notices/TranslatableNotice";
import ParentNotificationRow from "@/components/parent/ParentNotificationRow";
import useShowMore from "@pravyo/ui/showMore";
import { foldAlerts, notReadCopies } from "@/lib/parents/parentAlerts";

/** Every alert of every child, newest first, each one once. */
export default function ParentNotificationsPage() {
  // Saved notification links can point at the public site (a certificate);
  // this keeps them inside the Parent App.
  const openLink = useDashboardLink();
  const { t } = useParentApp();
  const {
    loading,
    error,
    notifications,
    refresh,
    markSeen,
    markRead,
    markAllRead,
  } = useParentNotifications();
  const [pendingId, setPendingId] = useState("");
  const rows = useMemo(() => foldAlerts(notifications), [notifications]);
  const [shown, more] = useShowMore(rows, 20, (count) => t("common.showMore", { count }));

  useEffect(() => {
    void markSeen();
  }, [markSeen]);

  const openNotification = async (notification) => {
    if (pendingId) return;
    setPendingId(notification.id);
    try {
      await Promise.all(notReadCopies(notification).map((copy) => markRead(copy.id)));
      openLink(notification.actionUrl || "/parent/notifications");
    } catch {
      // Authoritative state is restored by the shared provider. Leave the row
      // in place so the parent can retry instead of navigating on a failed write.
    } finally {
      setPendingId("");
    }
  };

  if (loading && notifications.length === 0) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label={t("common.loading")}>
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-24 animate-pulse rounded-card bg-surface-2" />
        ))}
      </div>
    );
  }

  const hasNotRead = notifications.some(
    (notification) => notification.status !== "READ"
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-semibold text-ink">{t("settings.notifications")}</h1>
        {hasNotRead ? (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="btn btn-ghost shrink-0 font-semibold"
          >
            {t("bell.markAll")}
          </button>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-danger-line bg-danger-soft p-3 text-sm text-danger"
        >
          <span>{t("bell.failed")}</span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="btn btn-ghost font-semibold"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : null}

      {notifications.length === 0 ? (
        <ParentEmptyState emoji="🔔" title={t("home.allCaughtUp")} />
      ) : (
        <>
          <ul className="list m-0 list-none divide-y divide-line overflow-hidden p-0">
            {shown.map((notification) => (
              <li key={notification.id}>
                <TranslatableNotice title={notification.title} body={notification.body}>
                  {(text) => (
                    <ParentNotificationRow
                      notification={notification}
                      text={text}
                      control={text.control}
                      pending={pendingId === notification.id}
                      onOpen={(row) => void openNotification(row)}
                    />
                  )}
                </TranslatableNotice>
              </li>
            ))}
          </ul>
          {more}
        </>
      )}
    </div>
  );
}

