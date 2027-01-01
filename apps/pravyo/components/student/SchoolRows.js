"use client";

import Link from "next/link";
import { Bell, BookOpenText, CalendarDays, ChevronRight, ClipboardCheck, Feather } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import useAnswer from "@/lib/client/useAnswer";

const ICONS = { Notice: Bell, Event: CalendarDays, Result: ClipboardCheck, EVENT: CalendarDays, TOPIC: BookOpenText, WRITING: Feather };
const WHO = { YOU: ["You", "badge-brand"], SCHOOL: ["School", "badge-warning"] };

/** One thing from the school: a line that opens it. */
export function SchoolRow({ row }) {
  const Icon = ICONS[row.kind] || Bell;
  const [who, tone] = WHO[row.who] || [];
  return (
    <Link href={row.href} className="list-row">
      <Icon aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium leading-snug">{row.title}</span>
        <span className="block text-sm text-muted">
          {row.text || row.kind}
          {row.date && <>&nbsp;· <AppDate value={row.date} /></>}
          {row.until && <>&nbsp;· until <AppDate value={row.until} /></>}
        </span>
      </span>
      {who && <span className={`badge ${tone}`}>{who}</span>}
      <ChevronRight aria-hidden="true" className="shrink-0" />
    </Link>
  );
}

/** Events the student can join alone and has not joined. `ownSchool`: only those of their school. */
export function eventsToJoin(events = [], { ownSchool = false } = {}) {
  return events
    .filter((event) => event.canRequest && !event.participationStatus && ["OPEN", "FILLING"].includes(event.eventStatus) && (!ownSchool || event.eventScope === "SCHOOL"))
    .map((event) => ({ who: "YOU", kind: "EVENT", title: event.title, text: "You can join", until: event.registrationDeadline || "", href: `/student/events/${event._id}` }));
}

export function useEventsToJoin(options) {
  const { answer, loading } = useAnswer("/api/events/hub/available");
  return { rows: eventsToJoin(answer?.events, options), loading };
}
