"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { CalendarDays, ChevronRight } from "lucide-react";
import DateTile from "@/components/common/DateTile";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import PageHeader from "@/components/ui/PageHeader";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import { inOrder, isOver } from "@/lib/public/eventOrder";
import ListTabs from "@pravyo/ui/listTabs";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import useShowMore from "@pravyo/ui/showMore";

const FEW = 8;
const KINDS = [["live", "Live"], ["registration-open", "Open to join"], ["completed", "Finished"]];

/** One public event in a list: its day, its title, where it stands and who holds it. */
export function EventRow({ event }) {
  return (
    <li>
      <Link href={`/events/${event.id}`} className="list-row">
        {event.date
          ? <DateTile value={event.date} tone={isOver(event) ? "muted" : "brand"} />
          : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong"><CalendarDays aria-hidden /></span>}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">
            <span className="break-words">{event.title}</span>
            <span className={`badge badge-${event.status.tone}`}>{event.status.label}</span>
          </span>
          {event.organizerName && <span className="mt-0.5 block text-sm text-muted">{event.organizerName}</span>}
        </span>
        <ChevronRight aria-hidden />
      </Link>
    </li>
  );
}

/** Every public event, each once. It follows the changes while it is open. */
export default function PublicEventsHub({ initialData }) {
  const [events, setEvents] = useState(initialData.events);
  const [kind, setKind] = useRememberedState("events-hub:view", "ALL");
  const [query, setQuery] = useRememberedState("events-hub:query", "");

  const load = useCallback(async () => {
    const response = await fetch("/api/public/events-hub", { cache: "no-store" }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (response?.ok && Array.isArray(data?.events)) setEvents(data.events);
  }, []);
  useRealtimeChannel(["events", "public-feed", "work-indicators"], load);

  const term = query.trim().toLowerCase();
  const matching = inOrder(events).filter((event) =>
    (kind === "ALL" || event.status.key === kind) && (!term || `${event.title} ${event.organizerName}`.toLowerCase().includes(term)));
  const [shown, more] = useShowMore(matching);
  const tabs = [{ key: "ALL", label: "All", count: events.length }, ...KINDS.map(([key, label]) => ({ key, label, count: events.filter(({ status }) => status.key === key).length }))];

  return (
    <>
      <PageHeader title="Events" />
      {events.length === 0 ? <EmptyState icon={CalendarDays} title="No events yet" /> : (
        <>
          {events.length > FEW && <ListSearch label="Search events" search={query} onSearch={setQuery} onClear={() => setQuery("")} />}
          <ListTabs label="Which events" tabs={tabs} active={kind} onChange={setKind} />
          {matching.length === 0
            ? <EmptyState title="Nothing found" action={<button type="button" onClick={() => { setQuery(""); setKind("ALL"); }} className="btn btn-secondary">Show all events</button>} />
            : <ul className="list m-0 list-none divide-y divide-line p-0">{shown.map((event) => <EventRow key={event.id} event={event} />)}</ul>}
          {more}
        </>
      )}
    </>
  );
}
