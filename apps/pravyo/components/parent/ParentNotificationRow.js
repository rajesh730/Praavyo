"use client";

import { Bell, CalendarDays, FileText, Megaphone, MessageCircle, Trophy } from "lucide-react";
import { useParentApp } from "@/components/parent/ParentAppContext";
import { formatRelativeShort } from "@/lib/parents/parentFormat";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import styles from "@/components/parent/ParentDesign.module.css";

const TYPE_ICON = {
  MESSAGE: MessageCircle,
  NOTICE: Megaphone,
  CONSENT: FileText,
  EVENT: CalendarDays,
  ACHIEVEMENT: Trophy,
  RESULT: Trophy,
};

/**
 * One alert, the same in the bell and on the Notifications page. It names the
 * children and school only for a parent with several children. A tap anywhere
 * opens it; a long message is cut only when the page it opens has all of it.
 * `text`: the translated words, when they are shown. `control`: the Translate
 * button, on the line of the date.
 */
export default function ParentNotificationRow({ notification, text, pending, onOpen, control = null }) {
  const { t, childList } = useParentApp();
  const { calendar } = useCalendarPreference();
  const Icon = TYPE_ICON[notification.type] || Bell;
  const { isRead, childNames } = notification;
  const opensPage = Boolean(notification.actionUrl) && notification.actionUrl !== "/parent/notifications";
  const { title, body, lang } = text || { title: notification.title, body: notification.body };

  return (
    <div className={styles.notificationRow} data-highlighted={!isRead ? "true" : "false"} data-pending={pending ? "true" : undefined}>
      <span className={styles.notificationIcon} data-type={notification.type}>
        <Icon aria-hidden="true" />
      </span>
      <div className={styles.notificationCopy}>
        <button type="button" className={styles.notificationOpen} onClick={() => onOpen(notification)} disabled={pending}>
          {childNames.length > 0 && childList.length > 1 ? (
            <span className={styles.notificationContext}>
              {[childNames.join(", "), notification.school?.name].filter(Boolean).join(" • ")}
            </span>
          ) : null}
          <span className={styles.notificationTitle} lang={lang}>{title}</span>
          {body ? <span className={styles.notificationBody} data-short={opensPage ? "true" : undefined} lang={lang}>{body}</span> : null}
        </button>
        <div className={styles.notificationFoot}>
          <span className={styles.notificationTime}>{formatRelativeShort(notification.createdAt, t.locale, calendar)}</span>
          {control}
        </div>
      </div>
      {!isRead ? (
        <span className={styles.notificationUnreadDot}>
          <span className="sr-only">{t("bell.notRead")}</span>
        </span>
      ) : null}
    </div>
  );
}
