"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarPlus, Megaphone, Plus, Presentation, Search } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/shared/EmptyState";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import AppDate from "@/components/common/AppDate";
import { organizerSaw } from "@/lib/client/organizerSeen";
import OpenStudent from "@/components/organizer/OpenStudent";
import TalentPicker from "@/components/talent/TalentPicker";
import AudiencePicker, { audienceFields, audiencePayload, audienceProblem } from "@/components/location/AudiencePicker";
import { DistrictSelect, ProvinceSelect } from "@/components/location/NepalLocationFields";
import { describeAudience, provinceOfDistrict } from "@/lib/location/nepalLocations";
import { buildGradeLabels } from "@/lib/academics/schoolGrades";

const EMPTY_FORM = {
  title: "",
  opportunityType: "TALENT_REQUEST",
  category: "",
  talent: "",
  description: "",
  registrationDeadline: "",
  eventDate: "",
  eligibleGrades: [],
  ...audienceFields(null),
};
const EMPTY_SEARCH = { category: "", item: "", province: "", district: "", grade: "" };

const TYPES = [
  ["TALENT_REQUEST", "Looking for talent"],
  ["AUDITION", "Audition"],
  ["SCHOLARSHIP", "Scholarship"],
  ["WORKSHOP", "Workshop"],
  ["OTHER", "Something else"],
];

function opportunityState(row) {
  if (row.status === "PENDING") return { label: "Waiting for Praavyo", badge: "badge-warning" };
  if (row.status === "REJECTED") return { label: "Not approved", badge: "badge-danger" };
  if (row.registrationStatus === "EXPIRED") return { label: "Date passed", badge: "badge-neutral" };
  if (row.registrationStatus === "CLOSED") return { label: "Closed", badge: "badge-neutral" };
  return { label: "Open for schools", badge: "badge-success" };
}

/** After a yes: who the student is, and the school to call about it. */
function AcceptedStudent({ student, school }) {
  return (
    <div className="mt-2 w-full rounded-control bg-success-soft p-3 text-sm text-ink">
      <p className="font-semibold">{[student.name, student.grade].filter(Boolean).join(", ")}</p>
      {school?.phone || school?.email ? (
        <p>
          Next, call {[school.contactName, school.name].filter(Boolean).join(", ")}:{" "}
          {school.phone ? <a className="font-semibold underline" href={`tel:${school.phone}`}>{school.phone}</a> : <a className="font-semibold underline" href={`mailto:${school.email}`}>{school.email}</a>}
        </p>
      ) : (
        <p>There is no school to call. Ask Praavyo to connect you.</p>
      )}
      {student.portfolioUrl && <a className="btn btn-secondary btn-sm mt-2" href={student.portfolioUrl} target="_blank" rel="noopener noreferrer">See profile</a>}
    </div>
  );
}

const REQUEST_STATE = {
  PENDING_ADMIN: { label: "Waiting for Praavyo", badge: "badge-warning" },
  PENDING_SCHOOL: { label: "Waiting for the school", badge: "badge-warning" },
  PENDING_STUDENT: { label: "Waiting for the student", badge: "badge-warning" },
  ACCEPTED: { label: "Accepted", badge: "badge-success" },
  DECLINED: { label: "Declined", badge: "badge-neutral" },
  WITHDRAWN: { label: "Withdrawn", badge: "badge-neutral" },
  REJECTED: { label: "Not approved", badge: "badge-danger" },
};

async function api(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json" },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || "Something went wrong. Please try again.");
  return json.data || {};
}

/**
 * Where an organisation finds talent and offers opportunities. Requests and
 * opportunities both go to Praavyo first; events and trainings have their own
 * screens.
 */
function TalentDiscovery() {
  const router = useRouter();
  const view = useSearchParams().get("view") === "opportunities" ? "opportunities" : "find";
  const [categories, setCategories] = useState([]);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let active = true;
    api("/api/talent-discovery/categories")
      .then((data) => active && setCategories(data.categories || []))
      .catch((error) => active && setMessage({ type: "error", message: error.message }));
    return () => {
      active = false;
    };
  }, []);

  // A talent added from the picker joins this page's copy of the catalogue
  // (before the category's "Other …" entry), so both views can use it at once.
  const addToCatalog = (category, item) =>
    setCategories((current) =>
      current.map((row) => {
        if (row.value !== category || row.items.includes(item)) return row;
        const otherIndex = row.items.findIndex((entry) => /^other\b/i.test(entry));
        const items = otherIndex === -1 ? [...row.items, item] : [...row.items.slice(0, otherIndex), item, ...row.items.slice(otherIndex)];
        return { ...row, items, addedItems: [...(row.addedItems || []), item] };
      })
    );

  return (
    <main className="space-y-4">
      <div>
        <h1>Talent</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/organizer/events" className="btn btn-secondary btn-sm"><CalendarPlus aria-hidden /> Organise an event</Link>
        <Link href="/organizer/trainings" className="btn btn-secondary btn-sm"><Presentation aria-hidden /> Offer a training</Link>
      </div>
      <div className="tabs" role="tablist" aria-label="Talent">
        {[
          ["find", "Find talent", Search],
          ["opportunities", "My opportunities", Megaphone],
        ].map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={view === value}
            onClick={() => {
              setMessage(null);
              router.replace(value === "find" ? "/organizer/talent-discovery" : "/organizer/talent-discovery?view=opportunities");
            }}
            className="tab"
          >
            <Icon aria-hidden /> {label}
          </button>
        ))}
      </div>
      {message && <AlertBanner type={message.type} title={message.title} message={message.message} />}
      {view === "find" ? (
        <FindTalent categories={categories} setMessage={setMessage} />
      ) : (
        <Opportunities categories={categories} onCatalogAdd={addToCatalog} setMessage={setMessage} />
      )}
    </main>
  );
}

function FindTalent({ categories, setMessage }) {
  const [search, setSearch] = useState(EMPTY_SEARCH);
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [requests, setRequests] = useState([]);
  const [asking, setAsking] = useState(null);
  const [sending, setSending] = useState(false);
  const grades = useMemo(() => buildGradeLabels(), []);

  const loadRequests = useCallback(
    () =>
      api("/api/talent-discovery/requests")
        .then((data) => {
          setRequests(data.requests || []);
          if (data.requests?.some((row) => row.student)) organizerSaw(["STUDENT_ACCEPTED"]);
        })
        .catch((error) => setMessage({ type: "error", message: error.message })),
    [setMessage]
  );
  useEffect(() => {
    const timer = setTimeout(loadRequests, 0);
    return () => clearTimeout(timer);
  }, [loadRequests]);

  async function runSearch(event) {
    event.preventDefault();
    setSearching(true);
    setMessage(null);
    try {
      const params = new URLSearchParams(Object.entries(search).filter(([, value]) => value));
      setResults(await api(`/api/talent-discovery/search?${params}`));
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setSearching(false);
    }
  }

  async function sendRequest(event) {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    try {
      await api("/api/talent-discovery/requests", { method: "POST", body: asking });
      setMessage({ type: "success", title: "Sent to Praavyo for approval", message: "Once approved, the school and the student decide." });
      setAsking(null);
      await loadRequests();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setSending(false);
    }
  }

  const matches = results?.matches || [];
  const openStudents = results?.openStudents || [];
  return (
    <div className="space-y-4">
      <form onSubmit={runSearch} className="card grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <TalentPicker
          categories={categories}
          value={{ category: search.category, item: search.item }}
          onChange={({ category, item }) => setSearch((current) => ({ ...current, category, item }))}
          emptyCategoryLabel="All categories"
          emptyTalentLabel="All talents"
        />
        <label>
          <span className="label">Province</span>
          <ProvinceSelect value={search.province} emptyLabel="All provinces" onChange={(province) => setSearch((current) => ({ ...current, province, district: province && provinceOfDistrict(current.district) !== province ? "" : current.district }))} />
        </label>
        <label>
          <span className="label">District</span>
          <DistrictSelect value={search.district} province={search.province} emptyLabel="All districts" onChange={(district) => setSearch((current) => ({ ...current, district, province: district ? provinceOfDistrict(district) : current.province }))} />
        </label>
        <label>
          <span className="label">Grade</span>
          <select className="input w-full" value={search.grade} onChange={(event) => setSearch((current) => ({ ...current, grade: event.target.value }))}>
            <option value="">All grades</option>
            {grades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="btn btn-primary max-sm:w-full" disabled={searching}><Search aria-hidden /> {searching ? "Searching..." : "Search talent"}</button>
          {Object.values(search).some(Boolean) && (
            <button type="button" className="btn btn-ghost" onClick={() => { setSearch(EMPTY_SEARCH); setResults(null); }}>Clear</button>
          )}
        </div>
        <p className="text-sm text-muted sm:col-span-2 lg:col-span-4">If a student has a school, the name stays hidden until the school and student agree.</p>
      </form>

      {results && (
        <section className="card overflow-hidden" aria-label="Search results">
          <h2 className="p-4 pb-2">{results.total || 0} {results.total === 1 ? "student" : "students"} found</h2>
          {matches.length + openStudents.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted">Try fewer filters.</p>
          ) : (
            <ul className="m-0 list-none divide-y divide-line p-0">
              {openStudents.map((student) => <OpenStudent key={student.id} student={student} />)}
              {matches.map((match) => (
                <li key={match.id} className="p-4">
                  <p className="font-semibold text-ink">Student, {match.gradeBand || "grade not listed"}</p>
                  <p className="text-sm text-muted">{[match.school?.name, match.school?.district, match.school?.province].filter(Boolean).join(", ") || "School not listed"}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(match.talentAreas || []).map((area) => (
                      <button
                        key={`${area.category}:${area.item}`}
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setAsking({ profileId: match.id, category: area.category, item: area.item, opportunityTitle: "", message: "" })}
                      >
                        Invite for {area.item}
                      </button>
                    ))}
                  </div>
                  {asking?.profileId === match.id && (
                    <form onSubmit={sendRequest} className="mt-3 grid gap-3 rounded-card border border-brand-line bg-brand-soft p-3">
                      <label>
                        <span className="label">What are you offering? ({asking.item})</span>
                        <input className="input w-full" maxLength={160} value={asking.opportunityTitle} onChange={(event) => setAsking((current) => ({ ...current, opportunityTitle: event.target.value }))} placeholder="Example: Singing audition" required autoFocus />
                      </label>
                      <label>
                        <span className="label">Message <span className="font-normal text-muted">(optional)</span></span>
                        <textarea className="input w-full" rows={3} value={asking.message} onChange={(event) => setAsking((current) => ({ ...current, message: event.target.value }))} />
                      </label>
                      <div className="flex gap-2">
                        <button type="submit" className="btn btn-primary" disabled={sending}>{sending ? "Sending..." : "Send for approval"}</button>
                        <button type="button" className="btn btn-ghost" onClick={() => setAsking(null)}>Cancel</button>
                      </div>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {requests.length > 0 && (
        <section className="card overflow-hidden" aria-label="Your invitations">
          <h2 className="p-4 pb-2">Your invitations</h2>
          <ul className="m-0 list-none divide-y divide-line p-0">
            {requests.map((request) => {
              const state = REQUEST_STATE[request.status] || { label: String(request.status || ""), badge: "badge-neutral" };
              return (
                <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{request.opportunityTitle || "Invitation"}</p>
                    <p className="text-sm text-muted">{[request.item, request.school?.name].filter(Boolean).join(", ")}</p>
                    {request.reviewReason && <p className="text-sm text-ink"><strong>Praavyo says:</strong> {request.reviewReason}</p>}
                  </div>
                  <span className={`badge ${state.badge}`}>{state.label}</span>
                  {request.student && <AcceptedStudent student={request.student} school={request.school} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

const dayOf = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

function Opportunities({ categories, onCatalogAdd, setMessage }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState("");
  const [closing, setClosing] = useState(null);
  const [problem, setProblem] = useState("");
  const { calendar } = useCalendarPreference();
  const grades = useMemo(() => buildGradeLabels(), []);

  const load = useCallback(
    () =>
      api("/api/organizer/opportunities")
        .then((data) => setRows(data.opportunities || []))
        .catch((error) => setMessage({ type: "error", message: error.message }))
        .finally(() => setLoading(false)),
    [setMessage]
  );
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const set = (patch) => {
    setProblem("");
    setForm((current) => ({ ...current, ...patch }));
  };

  async function save(event) {
    event.preventDefault();
    const found = audienceProblem(form);
    if (found) return setProblem(found);
    setSaving(true);
    try {
      const { id, title, opportunityType, category, talent, description, registrationDeadline, eventDate, eligibleGrades } = form;
      await api("/api/organizer/opportunities", {
        method: "POST",
        body: { ...(id ? { id } : {}), title, opportunityType, category, talent, description, registrationDeadline, eventDate, eligibleGrades, targeting: audiencePayload(form) },
      });
      setMessage({ type: "success", title: "Sent to Praavyo for approval", message: "Schools hear about it once Praavyo approves. We will tell you either way." });
      setForm(null);
      await load();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(row, status) {
    setBusy(row.id);
    setMessage(null);
    try {
      await api("/api/organizer/opportunities", { method: "PATCH", body: { id: row.id, status } });
      setMessage({ type: "success", message: status === "CLOSED" ? "Opportunity closed." : "Opportunity open again." });
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusy("");
      setClosing(null);
    }
  }

  const edit = (row) => {
    setMessage(null);
    setProblem("");
    setForm({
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
  };

  if (form) {
    return (
      <form onSubmit={save} className="card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <h2 className="sm:col-span-2">{form.id ? "Correct the opportunity" : "New opportunity"}</h2>
        <label className="sm:col-span-2">
          <span className="label">Name</span>
          <input className="input w-full" maxLength={160} value={form.title} onChange={(event) => set({ title: event.target.value })} placeholder="Example: Student singers for national showcase" required autoFocus />
        </label>
        <label className="sm:col-span-2">
          <span className="label">Kind</span>
          <select className="input w-full" value={form.opportunityType} onChange={(event) => set({ opportunityType: event.target.value })}>
            {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <TalentPicker
          categories={categories}
          value={{ category: form.category, item: form.talent }}
          onChange={({ category, item }) => set({ category, talent: item })}
          onCatalogAdd={onCatalogAdd}
          allowAdd
          required
          talentLabel="Talent needed"
        />
        <label className="sm:col-span-2">
          <span className="label">About it</span>
          <textarea className="input w-full" rows={4} maxLength={1600} value={form.description} onChange={(event) => set({ description: event.target.value })} placeholder="What students will do, what you offer, and what schools should prepare." required />
        </label>
        <div>
          <label htmlFor="opportunity-deadline" className="label">Last day to register <span className="font-normal text-muted">(optional)</span></label>
          <DatePickerField id="opportunity-deadline" value={form.registrationDeadline} onChange={(registrationDeadline) => set({ registrationDeadline })} calendar={calendar} placeholder="Open until you close it" />
        </div>
        <div>
          <label htmlFor="opportunity-date" className="label">Date <span className="font-normal text-muted">(optional)</span></label>
          <DatePickerField id="opportunity-date" value={form.eventDate} onChange={(eventDate) => set({ eventDate })} calendar={calendar} placeholder="Not fixed yet" />
        </div>
        <fieldset className="m-0 border-0 p-0 sm:col-span-2">
          <legend className="label">Grades</legend>
          <div className="flex flex-wrap gap-1.5">
            {["", ...grades].map((grade) => {
              const on = grade ? form.eligibleGrades.includes(grade) : !form.eligibleGrades.length;
              return (
                <button
                  key={grade || "all"}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ eligibleGrades: !grade ? [] : on ? form.eligibleGrades.filter((item) => item !== grade) : [...form.eligibleGrades, grade] })}
                  className={`btn btn-sm rounded-full border ${on ? "border-brand bg-brand-soft text-brand-strong" : "border-line-strong bg-surface text-body"}`}
                >
                  {grade || "All grades"}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="sm:col-span-2"><AudiencePicker value={form} onChange={set} /></div>
        <p className="text-sm text-muted sm:col-span-2">Praavyo checks it before schools are told.</p>
        {problem && <div className="sm:col-span-2"><AlertBanner type="error" title="Not sent" message={problem} /></div>}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" className="btn btn-primary max-sm:w-full" disabled={saving}>{saving ? "Sending..." : "Send for approval"}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <button type="button" className="btn btn-primary max-sm:w-full" onClick={() => { setMessage(null); setProblem(""); setForm({ ...EMPTY_FORM }); }}>
        <Plus aria-hidden /> New opportunity
      </button>
      {loading ? (
        <div className="card space-y-2 p-4"><div className="skeleton h-4 w-1/3" /><div className="skeleton h-3 w-2/3" /></div>
      ) : rows.length === 0 ? (
        <div className="card p-4"><EmptyState icon={Megaphone} title="No opportunities yet" description="Offer an audition, a scholarship or another chance for talented students." /></div>
      ) : (
        rows.map((row) => {
          const state = opportunityState(row);
          const waiting = ["PENDING", "REJECTED"].includes(row.status);
          return (
            <article key={row.id} className="card grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-6">
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-base">{row.title}</h3>
                  <span className={`badge shrink-0 ${state.badge}`}>{state.label}</span>
                </div>
                <p className="mt-1 text-sm text-muted">{row.talent}, {describeAudience(row.targeting)}</p>
                {(row.registrationDeadline || row.eventDate) && (
                  <p className="text-sm text-muted">
                    {row.registrationDeadline && <>Register by <AppDate value={row.registrationDeadline} />. </>}
                    {row.eventDate && <>On <AppDate value={row.eventDate} />.</>}
                  </p>
                )}
                <p className="mt-1 line-clamp-2 text-sm text-ink">{row.description}</p>
                {row.status === "REJECTED" && <p className="mt-2 text-sm text-ink"><strong>Praavyo asks:</strong> {row.reviewReason || "Please check the details."}</p>}
                {!waiting && (
                  <p className="mt-2 text-sm text-ink">
                    <strong>{row.registrationCounts?.ACCEPTED || 0}</strong> students confirmed, {row.registrationCounts?.PENDING_STUDENT || 0} waiting
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2 lg:w-52 lg:flex-col">
                {waiting ? (
                  <button type="button" className={`btn max-lg:w-full ${row.status === "REJECTED" ? "btn-primary" : "btn-secondary"}`} onClick={() => edit(row)}>
                    {row.status === "REJECTED" ? "Correct and send again" : "Edit"}
                  </button>
                ) : (
                  row.registrationStatus !== "EXPIRED" && (
                    <button type="button" className="btn btn-secondary max-lg:w-full" disabled={busy === row.id} onClick={() => (row.status === "CLOSED" ? changeStatus(row, "PUBLISHED") : setClosing(row))}>
                      {row.status === "CLOSED" ? "Open again" : "Close"}
                    </button>
                  )
                )}
              </div>
            </article>
          );
        })
      )}
      <ConfirmDialog
        open={Boolean(closing)}
        title="Close this opportunity?"
        message="Schools will not be able to register more students. You can open it again."
        confirmLabel="Close"
        tone="danger"
        busy={Boolean(busy)}
        onClose={() => setClosing(null)}
        onConfirm={() => changeStatus(closing, "CLOSED")}
      />
    </div>
  );
}

export default function OrganizerTalentDiscoveryPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={null}>
        <TalentDiscovery />
      </Suspense>
    </DashboardLayout>
  );
}
