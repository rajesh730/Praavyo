import { foldRepeats } from "@/lib/notices/repeatedNotices";

/**
 * A parent's alerts, each one once: the same alert sent twice, or for two
 * children, is one row with every child's name. The others are in `copies`.
 * Each copy of a school notice links to its own page, so a notice is known by
 * its words and its day, as in the list of notices.
 */
export function foldAlerts(alerts = []) {
  return foldRepeats(alerts.map((alert) => ({
    ...alert,
    message: alert.body,
    href: alert.type === "NOTICE" ? "" : alert.actionUrl,
    publishedAt: alert.createdAt,
    isRead: alert.status === "READ",
    needsAnswer: alert.type === "CONSENT",
  }))).map((alert) => ({
    ...alert,
    childNames: [...new Set([alert, ...alert.copies].map((copy) => copy.child?.name).filter(Boolean))],
  }));
}

/** Every copy that opening the row still has to mark as read. */
export const notReadCopies = (alert) => [alert, ...(alert.copies || [])].filter((copy) => copy.status !== "READ");
