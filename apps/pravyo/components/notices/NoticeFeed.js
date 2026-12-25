"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import TranslatableNotice from "@/components/notices/TranslatableNotice";
import { getNotificationTypeLabel } from "@/components/notifications/NotificationUi";
import DatedRow, { DatedRowText } from "@/components/shared/DatedRow";
import useShowMore from "@pravyo/ui/showMore";
import { foldRepeats } from "@/lib/notices/repeatedNotices";

const keyOf = (notice) => `${notice.noticeType}-${notice.id}`;

/** Who or what it is about, without repeating the notice's own words. */
function sourceOf({ noticeType, from, event, title }) {
  const about = event?.title && !String(title).includes(event.title) ? event.title : "";
  return [...new Set([getNotificationTypeLabel(noticeType), from, about])].filter(Boolean).join("\u00a0· ");
}

/** What the link opens, in words. */
function linkWords(href) {
  if (/event/.test(href)) return "Open event";
  if (/magazine/.test(href)) return "Open magazine";
  if (/training/.test(href)) return "Open training";
  if (/inquir/.test(href)) return "Open inquiry";
  return "Open";
}

/**
 * One notice, the same for every user: the date, then its words across the
 * rest of the width, and what it opens under them. Tapping the words shows the
 * whole message, where it can be translated.
 *
 * For whoever writes the notices: `about` replaces the line under the words,
 * `draft` marks one that is not sent, `details` is shown with the whole
 * message, and `menu` is what can be done with it.
 */
export function NoticeRow({ notice, open, onToggle, ownPage, about, draft = false, urgent = false, details = null, menu = null }) {
  const isNew = notice.isNew || !notice.isRead;
  const href = notice.href && notice.href !== "#" && notice.href !== ownPage ? notice.href : "";
  return (
    <DatedRow date={notice.publishedAt} tone={draft ? "muted" : urgent ? "danger" : "brand"} fresh={isNew} menu={menu}>
      <TranslatableNotice title={notice.title} body={notice.message}>
        {(text) => (
          <>
            <DatedRowText title={text.title} text={text.body} lang={text.lang} open={open} onToggle={onToggle} hasMenu={Boolean(menu)} />
            {open && text.control}
            {open && details}
          </>
        )}
      </TranslatableNotice>
      <p className="mt-1 flex min-h-6 flex-wrap items-center justify-between gap-x-3 text-xs text-muted">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 break-words">
          {isNew && <strong className="text-brand">New</strong>}
          {draft && <span className="badge badge-warning">Draft</span>}
          {urgent && <span className="badge badge-danger">Urgent</span>}
          {about ?? sourceOf(notice)}
        </span>
        {href && (
          <Link href={href} className="inline-flex min-h-8 shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-brand-strong hover:underline">
            {linkWords(href)} <ArrowRight aria-hidden />
          </Link>
        )}
      </p>
    </DatedRow>
  );
}

/**
 * The notices a person received, newest first, each one once.
 * `ownPage`: the address of this list, so a row does not link to it.
 * `onOpen(copies)`: the notice was opened, with every copy of it that was sent.
 */
export default function NoticeFeed({ notices, ownPage = "", onOpen }) {
  const [opened, setOpened] = useState(() => new Set());
  const rows = useMemo(() => foldRepeats(notices), [notices]);
  const [shown, more] = useShowMore(rows);

  const toggle = (notice) => {
    const key = keyOf(notice);
    if (!opened.has(key)) onOpen?.([notice, ...notice.copies]);
    setOpened((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };

  return (
    <div>
      <ul className="list m-0 list-none divide-y divide-line p-0">
        {shown.map((notice) => (
          <NoticeRow key={keyOf(notice)} notice={notice} open={opened.has(keyOf(notice))} onToggle={() => toggle(notice)} ownPage={ownPage} />
        ))}
      </ul>
      {more}
    </div>
  );
}
