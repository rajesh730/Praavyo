"use client";

import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";
import { buildGradeLabels } from "@/lib/schoolGrades";

const STEPS = ["Event details", "Audience", "Eligibility", "Review & submit"];
const EVENT_TYPES = ["COMPETITION", "SHOWCASE", "AUDITION", "WORKSHOP", "EXHIBITION", "FESTIVAL", "OTHER"];
const REACH_OPTIONS = [
  ["NATIONWIDE", "All Nepal", "Notify every active school in Nepal when you publish."],
  ["PROVINCE", "One province", "Notify active schools in one province."],
  ["DISTRICT", "One district", "Notify active schools in one district."],
  ["MUNICIPALITY", "One municipality", "Notify active schools in one municipality."],
  ["SELECTED_SCHOOLS", "Selected schools", "Notify only schools you choose."],
];

const initialForm = {
  title: "",
  description: "",
  eventType: "COMPETITION",
  date: "",
  registrationDeadline: "",
  reachType: "NATIONWIDE",
  province: "",
  district: "",
  municipality: "",
  selectedSchools: [],
  participationFormat: "INDIVIDUAL",
  minTeamSize: "",
  maxTeamSize: "",
  maxParticipants: "",
  maxParticipantsPerSchool: "",
  eligibleGrades: [],
};

function formatStatus(value) {
  return String(value || "PENDING").replaceAll("_", " ");
}

function registrationLabel(event) {
  if (event.status !== "APPROVED") return "Event is not published";
  if (event.registrationCloseReason === "EVENT_DATE") return "Registration expired";
  if (event.registrationStatus === "REGISTRATION_CLOSED") return "Registration closed";
  return "Registration open";
}

export default function OrganizerEventsPage() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [events, setEvents] = useState([]);
  const [schools, setSchools] = useState([]);
  const [schoolQuery, setSchoolQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyRegistrationId, setBusyRegistrationId] = useState("");
  const [message, setMessage] = useState(null);

  const grades = useMemo(() => buildGradeLabels(), []);

  async function loadEvents() {
    setLoading(true);
    try {
      const response = await fetch("/api/organizer/events", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load events");
      setEvents(data.data?.events || data.events || []);
    } catch (error) {
      setMessage({ type: "error", title: "Events could not load", message: error.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Loading is an external request; keep the lifecycle call explicit.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadEvents();
  }, []);

  useEffect(() => {
    if (form.reachType !== "SELECTED_SCHOOLS" || schoolQuery.trim().length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSchools([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/organizer/event-schools?query=${encodeURIComponent(schoolQuery)}`, { signal: controller.signal });
        const data = await response.json();
        if (response.ok) setSchools(data.data?.schools || data.schools || []);
      } catch (error) {
        if (error.name !== "AbortError") setMessage({ type: "error", title: "School search failed", message: "Try again or choose a wider audience." });
      } finally { setSearching(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [form.reachType, schoolQuery]);

  function update(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  function toggleGrade(grade) {
    update("eligibleGrades", form.eligibleGrades.includes(grade) ? form.eligibleGrades.filter((item) => item !== grade) : [...form.eligibleGrades, grade]);
  }
  function toggleSchool(school) {
    const exists = form.selectedSchools.some((item) => item.id === school.id);
    update("selectedSchools", exists ? form.selectedSchools.filter((item) => item.id !== school.id) : [...form.selectedSchools, school]);
  }
  function validateCurrentStep() {
    if (step === 0 && (!form.title.trim() || !form.description.trim() || !form.date)) return "Add the event name, description, and event date.";
    if (step === 1 && form.reachType === "PROVINCE" && !form.province.trim()) return "Enter the province.";
    if (step === 1 && form.reachType === "DISTRICT" && !form.district.trim()) return "Enter the district.";
    if (step === 1 && form.reachType === "MUNICIPALITY" && !form.municipality.trim()) return "Enter the municipality.";
    if (step === 1 && form.reachType === "SELECTED_SCHOOLS" && form.selectedSchools.length === 0) return "Select at least one school.";
    if (step === 2 && form.participationFormat === "TEAM" && (!form.minTeamSize || !form.maxTeamSize)) return "Add the minimum and maximum team size.";
    return "";
  }
  function next() {
    const error = validateCurrentStep();
    if (error) return setMessage({ type: "warning", title: "One small step is missing", message: error });
    setMessage(null); setStep((current) => Math.min(STEPS.length - 1, current + 1));
  }
  function back() { setMessage(null); setStep((current) => Math.max(0, current - 1)); }

  async function submit(event) {
    event.preventDefault();
    const error = validateCurrentStep();
    if (error) return setMessage({ type: "warning", title: "Please complete this step", message: error });
    setSubmitting(true); setMessage(null);
    try {
      const response = await fetch("/api/organizer/events", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, targeting: { reachType: form.reachType, province: form.province, district: form.district, municipality: form.municipality, selectedSchools: form.selectedSchools.map((school) => school.id) } }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Event could not be published");
      setMessage({ type: "success", title: "Event published", message: "Matching schools, students, and linked parents can now receive notifications based on your audience." });
      setForm(initialForm); setStep(0); await loadEvents();
    } catch (error) { setMessage({ type: "error", title: "Event was not published", message: error.message }); }
    finally { setSubmitting(false); }
  }

  async function changeRegistration(event, action) {
    const close = action === "close";
    const question = close
      ? `Stop registration for "${event.title}" now? Schools will not be able to add new students or teams.`
      : `Reopen registration for "${event.title}"? Schools will be able to add participants again.`;
    if (!window.confirm(question)) return;
    setBusyRegistrationId(event.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/events/${event.id}/registration`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || "Registration could not be updated");
      setMessage({ type: "success", title: close ? "Registration closed" : "Registration reopened", message: close ? "Schools have been notified." : "Schools can register participants again." });
      await loadEvents();
    } catch (error) {
      setMessage({ type: "error", title: "Registration update failed", message: error.message });
    } finally { setBusyRegistrationId(""); }
  }

  return <DashboardLayout><main className="mx-auto max-w-6xl space-y-5">
    <div><p className="text-xs font-semibold uppercase tracking-wide text-brand-strong">Event Discovery</p><h1 className="mt-1 text-3xl font-semibold text-ink">Create an event</h1><p className="mt-2 max-w-3xl text-sm text-muted">Create one event, choose exactly who should hear about it, and publish it. Matching schools will be notified immediately.</p></div>
    {message && <AlertBanner type={message.type} title={message.title} message={message.message} />}
    <section className="card p-4 sm:p-6">
      <div className="grid gap-2 sm:grid-cols-4">{STEPS.map((label, index) => <button key={label} type="button" onClick={() => index <= step && setStep(index)} className={`rounded-control border px-3 py-3 text-left text-sm ${index === step ? "border-brand bg-brand-soft text-brand-strong" : index < step ? "border-success-line bg-success-soft text-success" : "border-line text-muted"}`}><span className="block text-xs font-semibold">Step {index + 1}</span><span className="mt-1 block font-semibold">{label}</span></button>)}</div>
      <form onSubmit={submit} className="mt-6">
        {step === 0 && <div className="grid gap-4 sm:grid-cols-2"><label className="sm:col-span-2"><span className="label">Event name</span><input className="input w-full" value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="Example: Nepal Student Singing Showcase" /></label><label className="sm:col-span-2"><span className="label">What is it about?</span><textarea className="input min-h-28 w-full" value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="Explain what students will do and what they should prepare." /></label><label><span className="label">Event type</span><select className="input w-full" value={form.eventType} onChange={(e) => update("eventType", e.target.value)}>{EVENT_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label><label><span className="label">Event date</span><input type="date" className="input w-full" value={form.date} onChange={(e) => update("date", e.target.value)} /></label><label><span className="label">Registration deadline <span className="font-normal text-muted">(optional)</span></span><input type="date" className="input w-full" value={form.registrationDeadline} onChange={(e) => update("registrationDeadline", e.target.value)} /></label></div>}
        {step === 1 && <div className="space-y-4"><div><h2 className="text-lg font-semibold text-ink">Who should receive this?</h2><p className="mt-1 text-sm text-muted">Matching schools, their students, and linked parents receive an in-app notification and push notification after you publish.</p></div><div className="grid gap-3 sm:grid-cols-2">{REACH_OPTIONS.map(([value, label, help]) => <button key={value} type="button" onClick={() => update("reachType", value)} className={`rounded-card border p-4 text-left ${form.reachType === value ? "border-brand bg-brand-soft" : "border-line"}`}><span className="font-semibold text-ink">{label}</span><span className="mt-1 block text-xs text-muted">{help}</span></button>)}</div>{form.reachType === "PROVINCE" && <input className="input w-full" value={form.province} onChange={(e) => update("province", e.target.value)} placeholder="Province name" />}{form.reachType === "DISTRICT" && <input className="input w-full" value={form.district} onChange={(e) => update("district", e.target.value)} placeholder="District name" />}{form.reachType === "MUNICIPALITY" && <input className="input w-full" value={form.municipality} onChange={(e) => update("municipality", e.target.value)} placeholder="Municipality name" />}{form.reachType === "SELECTED_SCHOOLS" && <div className="space-y-3"><input className="input w-full" value={schoolQuery} onChange={(e) => setSchoolQuery(e.target.value)} placeholder="Type at least 2 letters to search schools" />{searching && <p className="text-sm text-muted">Searching schools...</p>}<div className="grid gap-2 sm:grid-cols-2">{schools.map((school) => <button type="button" key={school.id} onClick={() => toggleSchool(school)} className={`rounded-control border p-3 text-left text-sm ${form.selectedSchools.some((item) => item.id === school.id) ? "border-success-line bg-success-soft" : "border-line"}`}><span className="font-semibold text-ink">{school.name}</span><span className="block text-xs text-muted">{[school.municipality, school.district, school.province].filter(Boolean).join(", ")}</span></button>)}</div>{form.selectedSchools.length > 0 && <p className="text-sm font-semibold text-success">{form.selectedSchools.length} school(s) selected</p>}</div>}</div>}
        {step === 2 && <div className="grid gap-4 sm:grid-cols-2"><label><span className="label">Participation</span><select className="input w-full" value={form.participationFormat} onChange={(e) => update("participationFormat", e.target.value)}><option value="INDIVIDUAL">Individual students</option><option value="TEAM">Teams</option></select></label>{form.participationFormat === "TEAM" && <><label><span className="label">Minimum team size</span><input type="number" min="2" className="input w-full" value={form.minTeamSize} onChange={(e) => update("minTeamSize", e.target.value)} /></label><label><span className="label">Maximum team size</span><input type="number" min="2" className="input w-full" value={form.maxTeamSize} onChange={(e) => update("maxTeamSize", e.target.value)} /></label></>}<label><span className="label">Maximum total participants <span className="font-normal text-muted">(optional)</span></span><input type="number" min="1" className="input w-full" value={form.maxParticipants} onChange={(e) => update("maxParticipants", e.target.value)} /></label><label><span className="label">Maximum per school <span className="font-normal text-muted">(optional)</span></span><input type="number" min="1" className="input w-full" value={form.maxParticipantsPerSchool} onChange={(e) => update("maxParticipantsPerSchool", e.target.value)} /></label><div className="sm:col-span-2"><span className="label">Eligible grades <span className="font-normal text-muted">(leave empty for all grades)</span></span><div className="mt-2 flex flex-wrap gap-2">{grades.map((grade) => <button type="button" key={grade} onClick={() => toggleGrade(grade)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${form.eligibleGrades.includes(grade) ? "border-brand bg-brand-soft text-brand-strong" : "border-line text-muted"}`}>{grade}</button>)}</div></div></div>}
        {step === 3 && <div className="space-y-4"><div className="rounded-card border border-success-line bg-success-soft p-4"><h2 className="font-semibold text-ink">What happens next?</h2><p className="mt-1 text-sm text-muted">1. You publish the event. 2. Matching schools, students, and linked parents are notified. 3. Schools decide whether to participate. 4. You receive a notification about each school response.</p></div><dl className="grid gap-3 sm:grid-cols-2">{[["Event", form.title || "Not added"], ["Type", form.eventType], ["Audience", REACH_OPTIONS.find(([value]) => value === form.reachType)?.[1]], ["Date", form.date || "Not added"], ["Participation", form.participationFormat === "TEAM" ? `Teams of ${form.minTeamSize || "?"}-${form.maxTeamSize || "?"}` : "Individual students"], ["Grades", form.eligibleGrades.length ? form.eligibleGrades.join(", ") : "All grades"]].map(([label, value]) => <div key={label} className="rounded-control border border-line p-3"><dt className="text-xs font-semibold text-muted">{label}</dt><dd className="mt-1 font-semibold text-ink">{value}</dd></div>)}</dl></div>}
        <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-line pt-4"><button type="button" onClick={back} disabled={step === 0} className="btn btn-secondary">Back</button>{step < STEPS.length - 1 ? <button type="button" onClick={next} className="btn btn-primary">Next step</button> : <button type="submit" disabled={submitting} className="btn btn-primary">{submitting ? "Publishing..." : "Publish event"}</button>}</div>
      </form>
    </section>
    <section className="space-y-3"><div><h2 className="text-xl font-semibold text-ink">Your published events</h2><p className="mt-1 text-sm text-muted">You can stop registration yourself. Event registration also expires automatically after the deadline or event date.</p></div>{loading ? <div className="card p-5 text-sm text-muted">Loading events...</div> : events.length === 0 ? <div className="card p-5 text-sm text-muted">No published events yet.</div> : events.map((event) => <article key={event.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h3 className="font-semibold text-ink">{event.title}</h3><p className="mt-1 text-sm text-muted">{event.eventType} · Event date: {event.date ? new Date(event.date).toLocaleDateString() : "Date not set"}</p><p className="mt-1 text-xs font-semibold text-muted">Register by: {event.registrationDeadline ? new Date(event.registrationDeadline).toLocaleDateString() : "Automatically closes on the event date"}</p><p className="mt-2 text-sm font-semibold text-ink">{registrationLabel(event)}</p></div><div className="flex flex-col items-start gap-2 sm:items-end"><div className="flex flex-wrap gap-2"><span className="badge badge-neutral uppercase">{formatStatus(event.status)}</span><span className={`badge uppercase ${event.registrationStatus === "REGISTRATION_CLOSED" ? "bg-warning-soft text-warning" : "bg-success-soft text-success"}`}>{registrationLabel(event)}</span></div><p className="text-xs font-semibold text-muted">{event.schoolCounts?.approved || 0} schools accepted · {event.schoolCounts?.pending || 0} awaiting response</p>{event.status === "APPROVED" && event.registrationStatus !== "REGISTRATION_CLOSED" && <button type="button" disabled={busyRegistrationId === event.id} onClick={() => changeRegistration(event, "close")} className="btn btn-secondary btn-sm">{busyRegistrationId === event.id ? "Updating..." : "Stop registration"}</button>}{event.canReopenRegistration && <button type="button" disabled={busyRegistrationId === event.id} onClick={() => changeRegistration(event, "reopen")} className="btn btn-secondary btn-sm">{busyRegistrationId === event.id ? "Updating..." : "Reopen registration"}</button>}</div></article>)}</section>
  </main></DashboardLayout>;
}
