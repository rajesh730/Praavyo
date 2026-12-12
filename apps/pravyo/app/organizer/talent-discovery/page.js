"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";

const EMPTY_FORM = {
  title: "",
  opportunityType: "TALENT_REQUEST",
  category: "",
  talent: "",
  description: "",
  registrationDeadline: "",
  eventDate: "",
  reachType: "NATIONWIDE",
  province: "",
  district: "",
  municipality: "",
  selectedSchools: [],
  eligibleGrades: [],
};
const REACH_OPTIONS = [
  ["NATIONWIDE", "All Nepal", "Notify every active school in Nepal."],
  ["PROVINCE", "One province", "Notify schools in one province."],
  ["DISTRICT", "One district", "Notify schools in one district."],
  ["MUNICIPALITY", "One municipality", "Notify schools in one municipality."],
  ["SELECTED_SCHOOLS", "Selected schools", "Notify only schools you choose."],
];

function statusLabel(row) {
  if (row.registrationStatus === "EXPIRED") return "Registration expired";
  if (row.registrationStatus === "CLOSED") return "Registration closed";
  return row.status === "PUBLISHED" ? "Open for school registrations" : row.status;
}

export default function OrganizerTalentDiscoveryPage() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [opportunities, setOpportunities] = useState([]);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [closingId, setClosingId] = useState("");
  const [schools, setSchools] = useState([]);
  const [schoolQuery, setSchoolQuery] = useState("");
  const [searchingSchools, setSearchingSchools] = useState(false);

  const activeCategory = useMemo(() => categories.find((row) => row.value === form.category), [categories, form.category]);

  const load = async () => {
    const response = await fetch("/api/organizer/opportunities", { cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Could not load opportunities.");
    setOpportunities(payload.data?.opportunities || []);
  };

  useEffect(() => {
    Promise.all([
      fetch("/api/talent-discovery/categories", { cache: "no-store" }),
      fetch("/api/organizer/opportunities", { cache: "no-store" }),
    ])
      .then(async ([categoryResponse, opportunityResponse]) => {
        const [categoryPayload, opportunityPayload] = await Promise.all([categoryResponse.json(), opportunityResponse.json()]);
        if (!opportunityResponse.ok) throw new Error(opportunityPayload.message || "Could not load opportunities.");
        setCategories(categoryPayload.data?.categories || []);
        setOpportunities(opportunityPayload.data?.opportunities || []);
      })
      .catch((error) => setMessage({ type: "error", message: error.message || "Could not load opportunities." }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (form.reachType !== "SELECTED_SCHOOLS" || schoolQuery.trim().length < 2) {
      // Reset the previous search results when the audience filter changes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSchools([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingSchools(true);
      try {
        const response = await fetch(`/api/organizer/event-schools?query=${encodeURIComponent(schoolQuery)}`, { signal: controller.signal });
        const payload = await response.json().catch(() => ({}));
        if (response.ok) setSchools(payload.data?.schools || []);
      } catch (error) {
        if (error.name !== "AbortError") setMessage({ type: "error", message: "School search failed. Try again or choose a wider audience." });
      } finally {
        setSearchingSchools(false);
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [form.reachType, schoolQuery]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const toggleSchool = (school) => {
    const selected = form.selectedSchools.some((item) => item.id === school.id);
    update("selectedSchools", selected ? form.selectedSchools.filter((item) => item.id !== school.id) : [...form.selectedSchools, school]);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const response = await fetch("/api/organizer/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          targeting: { reachType: form.reachType, province: form.province, district: form.district, municipality: form.municipality, selectedSchools: form.selectedSchools.map((school) => school.id) },
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Opportunity could not be published.");
      setMessage({ type: "success", message: "Opportunity published. Matching schools, students and parents have been notified." });
      setForm(EMPTY_FORM);
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (row) => {
    const nextStatus = row.status === "CLOSED" ? "PUBLISHED" : "CLOSED";
    if (nextStatus === "CLOSED" && !window.confirm("Close this opportunity? Schools will not be able to register new students.")) return;
    setClosingId(row.id);
    setMessage(null);
    try {
      const response = await fetch("/api/organizer/opportunities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, status: nextStatus }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Opportunity status could not be updated.");
      setMessage({ type: "success", message: nextStatus === "CLOSED" ? "Opportunity closed." : "Opportunity reopened." });
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setClosingId("");
    }
  };

  return (
    <DashboardLayout>
      <main className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-strong">Organisation workspace</p>
            <h1 className="mt-1 text-3xl font-semibold text-ink">Talent opportunities</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted">Publish what you are looking for. Schools choose and register students; you never search or select a child directly.</p>
          </div>
          <Link href="/organizer/events" className="btn btn-secondary">Create an event</Link>
        </div>
        {message && <AlertBanner type={message.type} message={message.message} />}

        <section className="card p-4 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-ink">Publish a talent opportunity</h2>
            <p className="mt-1 text-sm text-muted">After you publish, matching schools, their students and linked parents receive an in-app and push notification.</p>
          </div>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="label">Opportunity title</span><input className="input w-full" value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="Example: Student singers for national showcase" required /></label>
            <label><span className="label">What are you organising?</span><select className="input w-full" value={form.opportunityType} onChange={(event) => update("opportunityType", event.target.value)}><option value="TALENT_REQUEST">Looking for talent</option><option value="AUDITION">Audition</option><option value="SCHOLARSHIP">Scholarship</option><option value="WORKSHOP">Workshop</option><option value="OTHER">Other opportunity</option></select></label>
            <label><span className="label">Talent category</span><select className="input w-full" value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value, talent: "" }))} required><option value="">Choose category</option>{categories.map((row) => <option key={row.value} value={row.value}>{row.label}</option>)}</select></label>
            <label><span className="label">Talent needed</span><select className="input w-full" value={form.talent} onChange={(event) => update("talent", event.target.value)} disabled={!activeCategory} required><option value="">{activeCategory ? "Choose talent" : "Choose category first"}</option>{activeCategory?.items?.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            <label><span className="label">Registration deadline <span className="font-normal text-muted">(optional)</span></span><input type="date" className="input w-full" value={form.registrationDeadline} onChange={(event) => update("registrationDeadline", event.target.value)} /></label>
            <label><span className="label">Opportunity date <span className="font-normal text-muted">(optional)</span></span><input type="date" className="input w-full" value={form.eventDate} onChange={(event) => update("eventDate", event.target.value)} /></label>
            <label className="sm:col-span-2"><span className="label">Explain the opportunity</span><textarea className="input min-h-32 w-full" value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Explain what students will do, what you offer, and what schools should prepare." required /></label>
            <fieldset className="sm:col-span-2">
              <legend className="label">Who should receive this?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {REACH_OPTIONS.map(([value, label, description]) => <label key={value} className={"flex cursor-pointer gap-3 rounded-card border p-3 " + (form.reachType === value ? "border-brand bg-brand-soft" : "border-line")}><input type="radio" name="reachType" checked={form.reachType === value} onChange={() => update("reachType", value)} /><span><span className="block text-sm font-semibold text-ink">{label}</span><span className="mt-1 block text-xs text-muted">{description}</span></span></label>)}
              </div>
              {form.reachType === "PROVINCE" && <input className="input mt-3 w-full" value={form.province} onChange={(event) => update("province", event.target.value)} placeholder="Province name" required />}
              {form.reachType === "DISTRICT" && <input className="input mt-3 w-full" value={form.district} onChange={(event) => update("district", event.target.value)} placeholder="District name" required />}
              {form.reachType === "MUNICIPALITY" && <input className="input mt-3 w-full" value={form.municipality} onChange={(event) => update("municipality", event.target.value)} placeholder="Municipality name" required />}
              {form.reachType === "SELECTED_SCHOOLS" && <div className="mt-3 space-y-3"><input className="input w-full" value={schoolQuery} onChange={(event) => setSchoolQuery(event.target.value)} placeholder="Type at least 2 letters to search schools" />{searchingSchools && <p className="text-sm text-muted">Searching schools...</p>}<div className="grid gap-2 sm:grid-cols-2">{schools.map((school) => <button type="button" key={school.id} onClick={() => toggleSchool(school)} className={`rounded-control border p-3 text-left text-sm ${form.selectedSchools.some((item) => item.id === school.id) ? "border-success-line bg-success-soft" : "border-line"}`}><span className="font-semibold text-ink">{school.name}</span><span className="block text-xs text-muted">{[school.municipality, school.district, school.province].filter(Boolean).join(", ")}</span></button>)}</div>{form.selectedSchools.length > 0 && <p className="text-sm font-semibold text-success">{form.selectedSchools.length} school(s) selected</p>}</div>}
            </fieldset>
            <div className="rounded-card border border-warning-line bg-warning-soft p-4 text-sm text-body sm:col-span-2"><strong className="text-ink">How it works:</strong> your opportunity is sent to the selected audience; the school chooses a permitted student; the student confirms; then you see the registration status.</div>
            <div className="sm:col-span-2"><button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? "Publishing…" : "Publish opportunity"}</button></div>
          </form>
        </section>

        <section className="space-y-3">
          <div><h2 className="text-xl font-semibold text-ink">Your opportunities</h2><p className="mt-1 text-sm text-muted">Close registration whenever you have enough students. After the deadline or opportunity date passes, registration automatically shows as expired.</p></div>
          {loading ? <div className="card p-5 text-sm text-muted">Loading opportunities...</div> : opportunities.length === 0 ? <div className="card p-5 text-sm text-muted">You have not published an opportunity yet.</div> : opportunities.map((row) => <article key={row.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><h3 className="font-semibold text-ink">{row.title}</h3><p className="mt-1 text-sm text-muted">{row.talent} · {row.targeting?.reachType?.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-muted">Register by: {row.registrationDeadline ? new Date(row.registrationDeadline).toLocaleDateString() : "No separate deadline"} · Opportunity date: {row.eventDate ? new Date(row.eventDate).toLocaleDateString() : "Not set"}</p><p className="mt-2 text-sm text-body">{row.description}</p><p className="mt-2 text-sm font-semibold text-ink">{statusLabel(row)}</p><p className="mt-1 text-xs text-muted">{row.registrationCounts?.PENDING_STUDENT || 0} waiting for student confirmation · {row.registrationCounts?.ACCEPTED || 0} accepted</p></div><button type="button" className="btn btn-secondary btn-sm" disabled={closingId === row.id || row.registrationStatus === "EXPIRED"} onClick={() => updateStatus(row)}>{closingId === row.id ? "Updating..." : row.status === "CLOSED" ? "Reopen registration" : "Close registration"}</button></article>)}
        </section>
      </main>
    </DashboardLayout>
  );
}
