"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { askConfirm } from "@pravyo/ui/dialogs";
import useShowMore from "@pravyo/ui/showMore";
import SendEventForm from "@/app/admin/dashboard/SendEventForm";
import EventCard from "@/app/admin/dashboard/EventCard";
import EventFilterBar from "@/components/events/EventFilterBar";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import {
  isCompletedEvent,
  isLiveEvent,
  isRegistrationOpenEvent,
  isTerminalEvent,
  matchesEventFacets,
  matchesEventListFilter,
} from "@/lib/events/eventListTaxonomy";

const NO_FILTERS = { search: "", type: "", grade: "", visibility: "" };
const newest = (a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0);
const kinds = (values) => [...new Set(values.filter(Boolean))];

/** Praavyo's and organisers' events in Super Admin: the list, the form, and what can be done with each. */
export default function AdminEvents() {
  const say = useNotification();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState("");
  const [tab, setTab] = useState("ALL");
  const [filters, setFilters] = useState(NO_FILTERS);
  const filterBy = (name) => (value) => setFilters((current) => ({ ...current, [name]: value }));

  const load = () => sendJson("GET", "/api/events?summary=1")
    .then((reply) => { setEvents((reply.events || []).filter((event) => (event.eventScope || "PLATFORM") === "PLATFORM").sort(newest)); setError(""); })
    .catch((failure) => setError(failure.message));

  useEffect(() => { load(); }, []);

  /** Asks, does it, and says how it went. `done(reply)`: the words for the result. */
  const change = async (event, question, [method, address, body], patch, done) => {
    if (question && !(await askConfirm(question))) return;
    setBusy(event._id);
    try {
      const reply = await sendJson(method, `/api/events/${event._id}${address}`, body);
      setEvents((current) => (patch ? current.map((row) => (row._id === event._id ? { ...row, ...patch } : row)) : current.filter((row) => row._id !== event._id)));
      say.success(done(reply));
    } catch (failure) {
      say.error(failure.message);
    } finally {
      setBusy("");
    }
  };

  const cancel = (event) => change(event, {
    title: `Cancel ${event.title}?`,
    message: "Every school and student who joined is told, and their entries are withdrawn.",
    confirmLabel: "Cancel event",
    cancelLabel: "Keep event",
  }, ["POST", "/cancel"], { lifecycleStatus: "CANCELLED" }, (reply) => reply.message || "Event cancelled.");

  const remove = (event) => change(event, {
    title: `Delete ${event.title} forever?`,
    message: "Its entries, rounds and notices go too. This cannot be undone.",
    confirmLabel: "Delete forever",
  }, ["DELETE", "/delete"], null, (reply) => reply.message || "Event deleted.");

  const setStatus = (event, lifecycleStatus) => change(event, null, ["PUT", "", { lifecycleStatus }], { lifecycleStatus }, () => `${event.title} is back in the list.`);

  const list = useMemo(() => events || [], [events]);
  const count = (matches) => list.filter(matches).length;
  const tabs = [
    { key: "ALL", label: "All", count: count((event) => !isTerminalEvent(event)) },
    { key: "PENDING_APPROVAL", label: "To review", count: count((event) => matchesEventListFilter(event, "PENDING_APPROVAL")) },
    { key: "LIVE", label: "Running", count: count(isLiveEvent) },
    { key: "REGISTRATION", label: "Open to join", count: count(isRegistrationOpenEvent) },
    { key: "COMPLETED", label: "Finished", count: count((event) => !isTerminalEvent(event) && isCompletedEvent(event)) },
    { key: "ARCHIVED", label: "Cancelled", count: count(isTerminalEvent), outside: true },
  ];
  const [shown, more] = useShowMore(list.filter((event) => matchesEventListFilter(event, tab) && matchesEventFacets(event, filters)));

  const form = (event, close) => <SendEventForm initialData={event} onCancel={close} onEventCreated={() => { load(); close(); }} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Praavyo events</h1>
        {!creating && <button type="button" onClick={() => setCreating(true)} className="btn btn-primary"><Plus aria-hidden /> Create event</button>}
      </div>

      {creating ? form(null, () => setCreating(false)) : (
        <>
          {error && <AlertBanner type="error" title="The events could not be loaded" message={error} />}
          {!events ? !error && <LoadingState title="Loading events" message="" /> : (
            <>
              <EventFilterBar
                tabs={tabs}
                activeFilter={tab}
                onFilterChange={setTab}
                search={filters.search}
                onSearchChange={filterBy("search")}
                typeFilter={filters.type}
                onTypeChange={filterBy("type")}
                typeOptions={kinds(list.map(({ eventType }) => eventType))}
                gradeFilter={filters.grade}
                onGradeChange={filterBy("grade")}
                gradeOptions={kinds(list.flatMap(({ eligibleGrades }) => eligibleGrades || []))}
                visibilityFilter={filters.visibility}
                onVisibilityChange={filterBy("visibility")}
                onClear={() => setFilters(NO_FILTERS)}
              />
              {shown.length === 0 ? <div className="card"><EmptyState icon={CalendarDays} title="No events here" /></div> : (
                <div className="space-y-3">
                  {shown.map((event) => (
                    <EventCard
                      key={event._id}
                      event={event}
                      isDeleting={busy === event._id}
                      onEdit={setEditing}
                      onCancel={cancel}
                      onPermanentDelete={remove}
                      onUpdateStatus={(_, status) => setStatus(event, status)}
                    />
                  ))}
                  {more}
                </div>
              )}
            </>
          )}
        </>
      )}

      {editing && <Modal bare size="lg" title="Edit event" onClose={() => setEditing(null)}>{form(editing, () => setEditing(null))}</Modal>}
    </div>
  );
}
