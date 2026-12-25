"use client";

import { useState } from "react";
import { ArrowLeft, Lock, Megaphone, Pencil, Plus, Send, Unlock } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import useShowMore from "@pravyo/ui/showMore";
import AppDate from "@/components/common/AppDate";
import EventCard from "@/components/events/EventCard";
import AudiencePicker, { audienceFields, audiencePayload, audienceProblem } from "@/components/location/AudiencePicker";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import TalentPicker from "@/components/talent/TalentPicker";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import LoadingState from "@/components/ui/LoadingState";
import { buildGradeLabels } from "@/lib/academics/schoolGrades";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import useTalentCatalog from "@/lib/client/useTalentCatalog";
import { describeAudience } from "@/lib/location/nepalLocations";
import { plural } from "@/lib/shared/plural";

const ADDRESS = "/api/organizer/opportunities";
const EMPTY_FORM = { title: "", opportunityType: "TALENT_REQUEST", category: "", talent: "", description: "", registrationDeadline: "", eventDate: "", eligibleGrades: [], ...audienceFields(null) };
const KINDS = [["TALENT_REQUEST", "Looking for talent"], ["AUDITION", "Audition"], ["SCHOLARSHIP", "Scholarship"], ["WORKSHOP", "Workshop"], ["OTHER", "Something else"]];
const dayOf = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");
const Optional = () => <span className="font-normal text-muted">(optional)</span>;

function stateOf({ status, registrationStatus }) {
  if (status === "PENDING") return { label: "Waiting for Praavyo", tone: "warning" };
  if (status === "REJECTED") return { label: "Sent back", tone: "danger" };
  if (registrationStatus === "EXPIRED") return { label: "Date passed", tone: "neutral" };
  if (registrationStatus === "CLOSED") return { label: "Closed", tone: "neutral" };
  return { label: "Open for schools", tone: "success" };
}

/** One offer: what it is, how many said yes, and the one thing that can be done now. */
export function OpportunityCard({ row, busy = false, onEdit, onClose, onReopen }) {
  const { ACCEPTED: confirmed = 0, PENDING_STUDENT: waiting = 0 } = row.registrationCounts || {};
  const [text, Icon, act, look = "btn-secondary"] =
    row.status === "REJECTED" ? ["Correct and send again", Pencil, onEdit, "btn-primary"]
      : row.status === "PENDING" ? ["Edit", Pencil, onEdit]
        : row.registrationStatus === "EXPIRED" ? []
          : row.status === "CLOSED" ? ["Open again", Unlock, onReopen]
            : ["Close", Lock, onClose];
  return (
    <EventCard
      event={{ title: row.title, date: row.eventDate }}
      status={stateOf(row)}
      details={[row.talent, describeAudience(row.targeting || {})]}
      action={text && <button type="button" disabled={busy} onClick={act} className={`btn ${look}`}><Icon aria-hidden /> {text}</button>}
    >
      {row.status === "REJECTED" && <p className="text-ink"><strong>Praavyo asks:</strong> {row.reviewReason || "Please check the details."}</p>}
      {(confirmed > 0 || waiting > 0) && <p className="font-semibold text-ink">{[confirmed > 0 && `${plural(confirmed, "student")} confirmed`, waiting > 0 && `${waiting} waiting`].filter(Boolean).join("\u00a0· ")}</p>}
      <p className="line-clamp-2">{row.description}</p>
      {row.registrationDeadline && <p className="text-muted">Last day to register: <AppDate value={row.registrationDeadline} /></p>}
    </EventCard>
  );
}

function OpportunityForm({ initial, onCancel, onSent }) {
  const { calendar } = useCalendarPreference();
  const { categories, add } = useTalentCatalog();
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  async function save(event) {
    event.preventDefault();
    const problem = audienceProblem(form);
    if (problem) return setError(problem);
    setSaving(true);
    setError("");
    try {
      const { id, title, opportunityType, category, talent, description, registrationDeadline, eventDate, eligibleGrades } = form;
      await sendJson("POST", ADDRESS, { ...(id && { id }), title, opportunityType, category, talent, description, registrationDeadline, eventDate, eligibleGrades, targeting: audiencePayload(form) });
      onSent();
    } catch (failure) {
      setError(failure.message);
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={onCancel} className="btn btn-ghost -ml-3"><ArrowLeft aria-hidden /> Opportunities</button>
      <form onSubmit={save} className="card grid gap-5 p-4 sm:grid-cols-2 sm:p-5">
        <h2 className="sm:col-span-2">{form.id ? "Correct the opportunity" : "New opportunity"}</h2>
        <div className="sm:col-span-2">
          <label htmlFor="opportunity-title" className="label">Name</label>
          <input id="opportunity-title" className="input w-full" maxLength={160} value={form.title} onChange={(event) => set({ title: event.target.value })} placeholder="Example: Singers for a national showcase" required autoFocus />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="opportunity-kind" className="label">Kind</label>
          <select id="opportunity-kind" className="input w-full" value={form.opportunityType} onChange={(event) => set({ opportunityType: event.target.value })}>
            {KINDS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
        </div>
        <TalentPicker categories={categories} value={{ category: form.category, item: form.talent }} onChange={({ category, item }) => set({ category, talent: item })} onCatalogAdd={add} allowAdd required talentLabel="Talent needed" />
        <div className="sm:col-span-2">
          <label htmlFor="opportunity-about" className="label">About it</label>
          <textarea id="opportunity-about" className="input w-full" rows={4} maxLength={1600} value={form.description} onChange={(event) => set({ description: event.target.value })} placeholder="What students will do, and what you offer" required />
        </div>
        <div>
          <label htmlFor="opportunity-date" className="label">Date <Optional /></label>
          <DatePickerField id="opportunity-date" value={form.eventDate} onChange={(eventDate) => set({ eventDate })} calendar={calendar} placeholder="Not fixed yet" />
        </div>
        <div>
          <label htmlFor="opportunity-deadline" className="label">Last day to register <Optional /></label>
          <DatePickerField id="opportunity-deadline" value={form.registrationDeadline} onChange={(registrationDeadline) => set({ registrationDeadline })} calendar={calendar} placeholder="Open until you close it" />
        </div>
        <fieldset className="m-0 border-0 p-0 sm:col-span-2">
          <legend className="label">Grades</legend>
          <div className="flex flex-wrap gap-1.5">
            {["", ...buildGradeLabels()].map((grade) => {
              const on = grade ? form.eligibleGrades.includes(grade) : form.eligibleGrades.length === 0;
              const next = !grade ? [] : on ? form.eligibleGrades.filter((item) => item !== grade) : [...form.eligibleGrades, grade];
              return (
                <button key={grade || "all"} type="button" aria-pressed={on} onClick={() => set({ eligibleGrades: next })} className={`btn btn-sm rounded-full border ${on ? "border-brand bg-brand-soft text-brand-strong" : "border-line-strong bg-surface text-body"}`}>
                  {grade || "All grades"}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="sm:col-span-2"><AudiencePicker value={form} onChange={set} /></div>
        {error && <div className="sm:col-span-2"><AlertBanner type="error" title="Not sent" message={error} /></div>}
        <div className="flex flex-wrap gap-2 max-sm:[&>.btn]:flex-1 sm:col-span-2">
          <button type="submit" disabled={saving} className="btn btn-primary max-sm:basis-full"><Send aria-hidden /> {saving ? "Sending…" : "Send for approval"}</button>
          <button type="button" onClick={onCancel} className="btn btn-ghost">Cancel</button>
        </div>
      </form>
    </div>
  );
}

const formOf = (row) => ({
  id: row.id,
  title: row.title,
  opportunityType: row.opportunityType,
  category: row.category,
  talent: row.talent,
  description: row.description,
  registrationDeadline: dayOf(row.registrationDeadline),
  eventDate: dayOf(row.eventDate),
  eligibleGrades: row.eligibleGrades || [],
  ...audienceFields(row.targeting),
});

/** What the organisation offers. Praavyo reads each one before schools hear about it. */
export default function Opportunities() {
  const say = useNotification();
  const { answer, error, again } = useAnswer(ADDRESS);
  const rows = answer?.data?.opportunities;
  const [shown, more] = useShowMore(rows || []);
  const [form, setForm] = useState(null);
  const [closing, setClosing] = useState(null);
  const [busy, setBusy] = useState("");

  async function change(row, status, done) {
    setBusy(row.id);
    try {
      await sendJson("PATCH", ADDRESS, { id: row.id, status });
      say.success(done);
      again();
    } catch (failure) {
      say.error(failure.message);
    } finally {
      setBusy("");
      setClosing(null);
    }
  }

  if (form) {
    return <OpportunityForm initial={form} onCancel={() => setForm(null)} onSent={() => { setForm(null); say.success("Sent to Praavyo for approval. We will tell you either way."); again(); }} />;
  }
  return (
    <div className="space-y-4">
      <h1 className="sr-only">Opportunities</h1>
      <button type="button" onClick={() => setForm(EMPTY_FORM)} className="btn btn-primary max-sm:w-full"><Plus aria-hidden /> New opportunity</button>
      {error && <AlertBanner type="error" title="The opportunities could not be loaded" message={error} />}
      {!rows ? !error && <LoadingState title="Loading opportunities" message="" /> : rows.length === 0 ? (
        <div className="card"><EmptyState icon={Megaphone} title="No opportunities yet" description="Offer an audition, a scholarship or another chance." /></div>
      ) : (
        <div className="space-y-3">
          {shown.map((row) => (
            <OpportunityCard key={row.id} row={row} busy={busy === row.id} onEdit={() => setForm(formOf(row))} onClose={() => setClosing(row)} onReopen={() => change(row, "PUBLISHED", "Schools can register students again.")} />
          ))}
          {more}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(closing)}
        title={`Close ${closing?.title}?`}
        message="Schools can not register more students. You can open it again."
        confirmLabel="Close it"
        tone="info"
        busy={Boolean(busy)}
        onClose={() => setClosing(null)}
        onConfirm={() => change(closing, "CLOSED", "Opportunity closed.")}
      />
    </div>
  );
}
