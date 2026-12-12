"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";
import TalentPicker from "@/components/talent/TalentPicker";
import { AudienceLocationFields, DistrictSelect, ProvinceSelect } from "@/components/location/NepalLocationFields";
import { describeAudience, provinceOfDistrict } from "@/lib/nepalLocations";
import { buildGradeLabels } from "@/lib/schoolGrades";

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
  const [requests, setRequests] = useState([]);
  const [searchForm, setSearchForm] = useState({ category: "", item: "", province: "", district: "", grade: "" });
  const [searchResults, setSearchResults] = useState(null);
  const [searchingTalent, setSearchingTalent] = useState(false);
  const [requestForm, setRequestForm] = useState(null);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [schools, setSchools] = useState([]);
  const [schoolQuery, setSchoolQuery] = useState("");
  const [searchingSchools, setSearchingSchools] = useState(false);

  const grades = useMemo(() => buildGradeLabels(), []);

  // A talent added from the picker joins this page's copy of the catalogue
  // (before the category's "Other …" entry), so both forms can use it at once.
  const addToCatalog = (category, item) =>
    setCategories((current) =>
      current.map((row) => {
        if (row.value !== category || row.items.includes(item)) return row;
        const otherIndex = row.items.findIndex((entry) => /^other\b/i.test(entry));
        const items = otherIndex === -1 ? [...row.items, item] : [...row.items.slice(0, otherIndex), item, ...row.items.slice(otherIndex)];
        return { ...row, items, addedItems: [...(row.addedItems || []), item] };
      })
    );

  const load = async () => {
    const response = await fetch("/api/organizer/opportunities", { cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Could not load opportunities.");
    setOpportunities(payload.data?.opportunities || []);
  };

  const loadRequests = async () => {
    const response = await fetch("/api/talent-discovery/requests", { cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Could not load talent requests.");
    setRequests(payload.data?.requests || []);
  };

  useEffect(() => {
    Promise.all([
      fetch("/api/talent-discovery/categories", { cache: "no-store" }),
      fetch("/api/organizer/opportunities", { cache: "no-store" }),
      fetch("/api/talent-discovery/requests", { cache: "no-store" }),
    ])
      .then(async ([categoryResponse, opportunityResponse, requestResponse]) => {
        const [categoryPayload, opportunityPayload, requestPayload] = await Promise.all([categoryResponse.json(), opportunityResponse.json(), requestResponse.json()]);
        if (!opportunityResponse.ok) throw new Error(opportunityPayload.message || "Could not load opportunities.");
        setCategories(categoryPayload.data?.categories || []);
        setOpportunities(opportunityPayload.data?.opportunities || []);
        if (requestResponse.ok) setRequests(requestPayload.data?.requests || []);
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

  const updateSearch = (key, value) => setSearchForm((current) => ({ ...current, [key]: value }));

  const searchTalent = async (event) => {
    event.preventDefault();
    setSearchingTalent(true);
    setMessage(null);
    try {
      const params = new URLSearchParams(Object.entries(searchForm).filter(([, value]) => value));
      const response = await fetch(`/api/talent-discovery/search?${params.toString()}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Talent search failed.");
      setSearchResults(payload.data || {});
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setSearchingTalent(false);
    }
  };

  const sendTalentRequest = async (event) => {
    event.preventDefault();
    if (!requestForm) return;
    setSendingRequest(true);
    setMessage(null);
    try {
      const response = await fetch("/api/talent-discovery/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestForm),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Talent request could not be sent.");
      setMessage({ type: "success", message: "Request sent. The school or student will decide whether to continue." });
      setRequestForm(null);
      await loadRequests();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setSendingRequest(false);
    }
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
            <p className="mt-2 max-w-3xl text-sm text-muted">Search for anonymous talent matches, request an introduction, or publish an opportunity for schools to manage.</p>
          </div>
          <Link href="/organizer/events" className="btn btn-secondary">Create an event</Link>
        </div>
        {message && <AlertBanner type={message.type} message={message.message} />}

        <section className="card p-4 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-ink">Search talent</h2>
            <p className="mt-1 text-sm text-muted">Search only approved talent matches. Student names and contact details stay hidden until the school or student approves the introduction.</p>
          </div>
          <form onSubmit={searchTalent} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TalentPicker
              categories={categories}
              value={{ category: searchForm.category, item: searchForm.item }}
              onChange={({ category, item }) => setSearchForm((current) => ({ ...current, category, item }))}
              emptyCategoryLabel="All categories"
              emptyTalentLabel="All talents"
            />
            <label><span className="label">Province <span className="font-normal text-muted">(optional)</span></span><ProvinceSelect value={searchForm.province} emptyLabel="All provinces" onChange={(province) => setSearchForm((current) => ({ ...current, province, district: province && provinceOfDistrict(current.district) !== province ? "" : current.district }))} /></label>
            <label><span className="label">District <span className="font-normal text-muted">(optional)</span></span><DistrictSelect value={searchForm.district} province={searchForm.province} emptyLabel="All districts" onChange={(district) => setSearchForm((current) => ({ ...current, district, province: district ? provinceOfDistrict(district) : current.province }))} /></label>
            <label><span className="label">Grade <span className="font-normal text-muted">(optional)</span></span><select className="input w-full" value={searchForm.grade} onChange={(event) => updateSearch("grade", event.target.value)}><option value="">All grades</option>{grades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select></label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4"><button type="submit" className="btn btn-primary" disabled={searchingTalent}>{searchingTalent ? "Searching..." : "Search talent"}</button>{Object.values(searchForm).some(Boolean) && <button type="button" className="btn btn-ghost" onClick={() => { setSearchForm({ category: "", item: "", province: "", district: "", grade: "" }); setSearchResults(null); }}>Clear filters</button>}</div>
          </form>
          {searchResults && <div className="mt-5 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-ink">{searchResults.total || 0} anonymous matches</h3><span className="text-sm text-muted">Choose a talent area to request an introduction.</span></div>{searchResults.matches?.length ? searchResults.matches.map((match) => <article key={match.id} className="rounded-card border border-line p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><p className="font-semibold text-ink">Anonymous student · {match.gradeBand || "Grade not listed"}</p><p className="mt-1 text-sm text-muted">{match.school?.name || "School not listed"}{match.school?.district ? ` · ${match.school.district}` : ""}{match.school?.province ? `, ${match.school.province}` : ""}</p><div className="mt-2 flex flex-wrap gap-2">{(match.talentAreas || []).map((area) => <span key={`${area.category}:${area.item}`} className="badge badge-neutral">{area.item}</span>)}</div></div><div className="flex flex-wrap gap-2">{(match.talentAreas || []).map((area) => <button key={`${area.category}:${area.item}`} type="button" className="btn btn-secondary btn-sm" onClick={() => setRequestForm({ profileId: match.id, category: area.category, item: area.item, opportunityTitle: "", message: "" })}>Request introduction</button>)}</div></div></article>) : <p className="rounded-card border border-line p-4 text-sm text-muted">No approved matches found. Try a wider search.</p>}</div>}
          {requestForm && <form onSubmit={sendTalentRequest} className="mt-5 rounded-card border border-brand/30 bg-brand-soft p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-ink">Request an introduction</h3><p className="mt-1 text-sm text-muted">The student remains anonymous until the required school/student approval is complete.</p></div><button type="button" className="btn btn-secondary btn-sm" onClick={() => setRequestForm(null)}>Cancel</button></div><div className="mt-4 grid gap-4 sm:grid-cols-2"><label><span className="label">Opportunity title</span><input className="input w-full" value={requestForm.opportunityTitle} onChange={(event) => setRequestForm((current) => ({ ...current, opportunityTitle: event.target.value }))} placeholder="Example: Singing audition" required /></label><label className="sm:col-span-2"><span className="label">Message <span className="font-normal text-muted">(optional)</span></span><textarea className="input min-h-24 w-full" value={requestForm.message} onChange={(event) => setRequestForm((current) => ({ ...current, message: event.target.value }))} placeholder="Tell the school what you are offering." /></label></div><button type="submit" className="btn btn-primary mt-4" disabled={sendingRequest}>{sendingRequest ? "Sending..." : "Send request"}</button></form>}
          {requests.length > 0 && <div className="mt-5"><h3 className="font-semibold text-ink">Your talent requests</h3><div className="mt-2 divide-y divide-line rounded-card border border-line">{requests.map((request) => <div key={request.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"><div><p className="font-semibold text-ink">{request.opportunityTitle || "Talent request"}</p><p className="text-muted">{request.item} · {request.school?.name || "School review"}</p></div><span className="badge badge-neutral">{String(request.status || "PENDING").replaceAll("_", " ")}</span></div>)}</div></div>}
        </section>

        <section className="card p-4 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-ink">Publish a talent opportunity</h2>
            <p className="mt-1 text-sm text-muted">After you publish, matching schools, their students and linked parents receive an in-app and push notification.</p>
          </div>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="label">Opportunity title</span><input className="input w-full" value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="Example: Student singers for national showcase" required /></label>
            <TalentPicker
              categories={categories}
              value={{ category: form.category, item: form.talent }}
              onChange={({ category, item }) => setForm((current) => ({ ...current, category, talent: item }))}
              onCatalogAdd={addToCatalog}
              allowAdd
              required
              talentLabel="Talent needed"
            />
            <label><span className="label">Registration deadline <span className="font-normal text-muted">(optional)</span></span><input type="date" className="input w-full" value={form.registrationDeadline} onChange={(event) => update("registrationDeadline", event.target.value)} /></label>
            <label><span className="label">Opportunity date <span className="font-normal text-muted">(optional)</span></span><input type="date" className="input w-full" value={form.eventDate} onChange={(event) => update("eventDate", event.target.value)} /></label>
            <label className="sm:col-span-2"><span className="label">Explain the opportunity</span><textarea className="input min-h-32 w-full" value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Explain what students will do, what you offer, and what schools should prepare." required /></label>
            <fieldset className="sm:col-span-2">
              <legend className="label">Who should receive this?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {REACH_OPTIONS.map(([value, label, description]) => <label key={value} className={"flex cursor-pointer gap-3 rounded-card border p-3 " + (form.reachType === value ? "border-brand bg-brand-soft" : "border-line")}><input type="radio" name="reachType" checked={form.reachType === value} onChange={() => update("reachType", value)} /><span><span className="block text-sm font-semibold text-ink">{label}</span><span className="mt-1 block text-xs text-muted">{description}</span></span></label>)}
              </div>
              <div className="mt-3">
                <AudienceLocationFields
                  reachType={form.reachType}
                  value={{ province: form.province, district: form.district, municipality: form.municipality }}
                  onChange={(location) => setForm((current) => ({ ...current, ...location }))}
                />
              </div>
              {form.reachType === "SELECTED_SCHOOLS" && <div className="mt-3 space-y-3"><input className="input w-full" value={schoolQuery} onChange={(event) => setSchoolQuery(event.target.value)} placeholder="Type at least 2 letters to search schools" />{searchingSchools && <p className="text-sm text-muted">Searching schools...</p>}<div className="grid gap-2 sm:grid-cols-2">{schools.map((school) => <button type="button" key={school.id} onClick={() => toggleSchool(school)} className={`rounded-control border p-3 text-left text-sm ${form.selectedSchools.some((item) => item.id === school.id) ? "border-success-line bg-success-soft" : "border-line"}`}><span className="font-semibold text-ink">{school.name}</span><span className="block text-xs text-muted">{[school.municipality, school.district, school.province].filter(Boolean).join(", ")}</span></button>)}</div>{form.selectedSchools.length > 0 && <p className="text-sm font-semibold text-success">{form.selectedSchools.length} school(s) selected</p>}</div>}
            </fieldset>
            <div className="rounded-card border border-warning-line bg-warning-soft p-4 text-sm text-body sm:col-span-2"><strong className="text-ink">How it works:</strong> your opportunity is sent to the selected audience; the school chooses a permitted student; the student confirms; then you see the registration status.</div>
            <div className="sm:col-span-2"><button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? "Publishing…" : "Publish opportunity"}</button></div>
          </form>
        </section>

        <section className="space-y-3">
          <div><h2 className="text-xl font-semibold text-ink">Your opportunities</h2><p className="mt-1 text-sm text-muted">Close registration whenever you have enough students. After the deadline or opportunity date passes, registration automatically shows as expired.</p></div>
          {loading ? <div className="card p-5 text-sm text-muted">Loading opportunities...</div> : opportunities.length === 0 ? <div className="card p-5 text-sm text-muted">You have not published an opportunity yet.</div> : opportunities.map((row) => <article key={row.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><h3 className="font-semibold text-ink">{row.title}</h3><p className="mt-1 text-sm text-muted">{row.talent} · {describeAudience(row.targeting)}</p><p className="mt-1 text-xs text-muted">Register by: {row.registrationDeadline ? new Date(row.registrationDeadline).toLocaleDateString() : "No separate deadline"} · Opportunity date: {row.eventDate ? new Date(row.eventDate).toLocaleDateString() : "Not set"}</p><p className="mt-2 text-sm text-body">{row.description}</p><p className="mt-2 text-sm font-semibold text-ink">{statusLabel(row)}</p><p className="mt-1 text-xs text-muted">{row.registrationCounts?.PENDING_STUDENT || 0} waiting for student confirmation · {row.registrationCounts?.ACCEPTED || 0} accepted</p></div><button type="button" className="btn btn-secondary btn-sm" disabled={closingId === row.id || row.registrationStatus === "EXPIRED"} onClick={() => updateStatus(row)}>{closingId === row.id ? "Updating..." : row.status === "CLOSED" ? "Reopen registration" : "Close registration"}</button></article>)}
        </section>
      </main>
    </DashboardLayout>
  );
}
