"use client";

import {
  useParentApp,
  useParentResource,
} from "@/components/parent/ParentAppContext";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import ParentEmptyState from "@/components/parent/ParentEmptyState";
import DateTile from "@/components/common/DateTile";
import { formatParentDate } from "@/lib/parents/parentFormat";
import Glyph from "@/components/ui/Glyph";
import useShowMore from "@pravyo/ui/showMore";

/**
 * The Parent Notice Centre (§11), in three sections:
 *   🔴 Action Required · 🟡 Unread · 🟢 Read
 *
 * Rendering this list does NOT mark anything read. The server records delivery
 * only; `openedAt` is written when the parent opens a notice's detail page.
 * Nothing on this screen should ever call the respond endpoint.
 */
export default function ParentNoticesPage() {
  const { t, selectedChildId, preferences, simpleMode } = useParentApp();
  const { loading, error, data, reload } = useParentResource(
    "/api/parent/notices?limit=50"
  );

  if (!selectedChildId) return null;

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-card bg-surface-2" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <ParentEmptyState
        emoji="⚠️"
        tone="neutral"
        title={error || t("common.somethingWrong")}
        action={
          <button
            type="button"
            onClick={reload}
            className="btn btn-primary"
          >
            {t("common.retry")}
          </button>
        }
      />
    );
  }

  const { sections } = data;
  const total =
    sections.actionRequired.length +
    sections.unread.length +
    sections.read.length;

  return (
    <div className="space-y-4">
      <h1 className="font-semibold text-ink">
        {t("notices.title")}
      </h1>

      {total === 0 ? (
        <ParentEmptyState emoji="✓" title={t("notices.empty")} />
      ) : (
        <>
          <NoticeSection
            title={t("notices.actionRequired")}
            emoji="🔴"
            notices={sections.actionRequired}
            calendar={preferences.calendarPreference}
            t={t}
            simpleMode={simpleMode}
            action
          />
          <NoticeSection
            title={t("notices.unread")}
            emoji="🟡"
            notices={sections.unread}
            calendar={preferences.calendarPreference}
            t={t}
            simpleMode={simpleMode}
          />
          <NoticeSection
            title={t("notices.read")}
            emoji="🟢"
            notices={sections.read}
            calendar={preferences.calendarPreference}
            t={t}
            simpleMode={simpleMode}
            muted
          />
        </>
      )}
    </div>
  );
}

/**
 * One section of the Notice Centre: the date in the parent's calendar, then
 * the words across the rest of the width. The whole row opens the notice.
 */
function NoticeSection({ title, emoji, notices, calendar, t, simpleMode, action = false, muted = false }) {
  const [shown, more] = useShowMore(notices, 20, (count) => t("common.showMore", { count }));
  if (notices.length === 0) return null;

  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 font-semibold text-muted">
        <Glyph emoji={emoji} />
        {title}
        <span className="badge badge-neutral text-xs">
          {notices.length}
        </span>
      </h2>

      <ul className="list m-0 list-none divide-y divide-line overflow-hidden p-0">
        {shown.map((notice) => (
          <li key={notice.id}>
            <Link
              href={`/parent/notices/${notice.id}`}
              className={`relative flex items-center gap-3 p-3.5 transition-colors hover:bg-surface-2 sm:gap-4 sm:p-4 ${
                action ? "bg-danger-soft/40" : muted ? "" : "bg-brand-soft/40"
              }`}
            >
              {!muted && <span className={`absolute inset-y-0 left-0 w-1 ${action ? "bg-danger" : "bg-brand"}`} aria-hidden />}
              {notice.publishedAt && (
                <DateTile value={notice.publishedAt} calendar={calendar} lang={t.locale} tone={action ? "danger" : muted ? "muted" : "brand"} />
              )}
              <span className="min-w-0 flex-1">
                <span className={`break-words font-semibold ${muted ? "text-body" : "text-ink"} ${simpleMode ? "block" : "line-clamp-2"}`}>
                  {notice.title}
                </span>
                {notice.preview && !simpleMode && (
                  <span className="mt-0.5 line-clamp-2 break-words text-sm text-muted">{notice.preview}</span>
                )}
                {notice.actionDeadline && (
                  <span className="mt-1 block text-xs font-semibold text-danger">
                    {t("notices.deadline", { date: formatParentDate(notice.actionDeadline, { locale: t.locale, calendar }) })}
                  </span>
                )}
              </span>
              <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-subtle" />
            </Link>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}
