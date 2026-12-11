"use client";

import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";

const EMPTY_FORM = { profileId: "", category: "", item: "", opportunityTitle: "", message: "" };

export default function TalentDiscoveryPage() {
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ category: "", item: "", district: "", grade: "" });
  const [results, setResults] = useState(null);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const activeCategory = useMemo(() => categories.find((row) => row.value === filters.category), [categories, filters.category]);

  const loadRequests = () => fetch("/api/talent-discovery/requests", { cache: "no-store" }).then((res) => res.json()).then((payload) => setRequests(payload.data?.requests || [])).catch(() => {});
  useEffect(() => {
    fetch("/api/talent-discovery/categories", { cache: "no-store" }).then((res) => res.json()).then((payload) => setCategories(payload.data?.categories || [])).catch(() => setMessage({ type: "error", message: "Could not load talent categories." }));
    loadRequests();
  }, []);

  useEffect(() => {
    if (!form.profileId) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setForm(EMPTY_FORM);
        setSelectedMatch(null);
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [form.profileId]);

  const search = async (event) => {
    event.preventDefault();
    setLoading(true); setMessage(null);
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    const res = await fetch(`/api/talent-discovery/search?${params}`, { cache: "no-store" });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) setMessage({ type: "error", message: payload.message || "Search failed." });
    else setResults(payload.data || { total: 0, matches: [], schools: [] });
    setLoading(false);
  };

  const sendRequest = async (event) => {
    event.preventDefault(); setMessage(null);
    const res = await fetch("/api/talent-discovery/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) { setMessage({ type: "error", message: payload.message || "Could not send request." }); return; }
    setMessage({ type: "success", message: "Request sent. The school or student must approve before identity is shared." });
    setForm(EMPTY_FORM); setSelectedMatch(null); loadRequests();
  };

  return <DashboardLayout><div className="mx-auto max-w-6xl space-y-5">
    <div><p className="text-xs font-semibold uppercase tracking-wide text-brand-strong">Verified organisers</p><h1 className="mt-1 text-2xl font-semibold text-ink">Talent Discovery</h1><p className="mt-1 max-w-3xl text-sm text-muted">Search only students who have opened opportunities or whose school has approved them. Results are anonymous until the student accepts.</p></div>
    {message && <AlertBanner type={message.type} message={message.message} />}
    <form onSubmit={search} className="card grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm font-semibold text-ink">Category<select className="input mt-1 w-full" value={filters.category} onChange={(e) => setFilters((old) => ({ ...old, category: e.target.value, item: "" }))}><option value="">All categories</option>{categories.map((row) => <option key={row.value} value={row.value}>{row.label}</option>)}</select></label>
      <label className="text-sm font-semibold text-ink">Talent<select className="input mt-1 w-full" value={filters.item} onChange={(e) => setFilters((old) => ({ ...old, item: e.target.value }))} disabled={!activeCategory}><option value="">{activeCategory ? "All talents" : "Choose a category first"}</option>{activeCategory?.items?.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      <label className="text-sm font-semibold text-ink">District<input className="input mt-1 w-full" value={filters.district} onChange={(e) => setFilters((old) => ({ ...old, district: e.target.value }))} placeholder="Optional" /></label>
      <label className="text-sm font-semibold text-ink">Grade<input className="input mt-1 w-full" value={filters.grade} onChange={(e) => setFilters((old) => ({ ...old, grade: e.target.value }))} placeholder="Optional" /></label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4"><button className="btn btn-primary" type="submit" disabled={loading}>{loading ? "Searching…" : "Search anonymous talent"}</button>{Object.values(filters).some(Boolean) && <button className="btn btn-secondary" type="button" onClick={() => setFilters({ category: "", item: "", district: "", grade: "" })}>Clear filters</button>}</div>
    </form>

    {results && <section className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-lg font-semibold text-ink">Anonymous matches</h2><p className="text-sm text-muted">{results.total} potential match{results.total === 1 ? "" : "es"}; no names or contact details are shown.</p></div></div>{results.matches.length === 0 ? <div className="card p-5 text-sm text-muted">No opted-in talent matched these filters.</div> : <div className="grid gap-3 md:grid-cols-2">{results.matches.map((match) => <article className="card p-4" key={match.id}><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-ink">Anonymous student</p><p className="text-sm text-muted">{[match.gradeBand, match.school?.district].filter(Boolean).join(" · ") || "School details hidden"}</p></div><span className="badge badge-success">Ready for an introduction</span></div><div className="mt-3 flex flex-wrap gap-2">{match.talents.map((talent) => <span key={`${talent.category}:${talent.item}`} className="badge badge-neutral">{talent.item}</span>)}</div><button className="btn btn-secondary mt-4" type="button" onClick={() => { const firstTalent = match.talents[0]; const firstCategory = firstTalent?.category || filters.category; setSelectedMatch(match); setForm({ ...EMPTY_FORM, profileId: match.id, category: firstCategory, item: match.talents.find((talent) => talent.category === firstCategory)?.item || filters.item }); }}>Request introduction</button></article>)}</div>}</section>}

    <section className="card overflow-hidden"><div className="border-b border-line p-4"><h2 className="font-semibold text-ink">My requests</h2><p className="mt-1 text-sm text-muted">Requests stay anonymous until the student accepts.</p></div>{requests.length === 0 ? <p className="p-4 text-sm text-muted">No requests yet.</p> : <div className="divide-y divide-line">{requests.map((row) => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold text-ink">{row.opportunityTitle}</p><p className="text-sm text-muted">{row.item} · {row.school?.name || "Independent student"}</p>{row.student && <p className="mt-1 text-sm font-semibold text-brand-strong">Accepted by {row.student.name} · <a className="underline" href={row.student.portfolioUrl} target="_blank" rel="noreferrer">Open accepted portfolio</a></p>}</div><span className={`badge ${row.status === "ACCEPTED" ? "badge-success" : row.status === "DECLINED" ? "badge-warning" : "badge-neutral"}`}>{row.status.replaceAll("_", " ")}</span></div>)}</div>}</section>

    {form.profileId && <div role="presentation" className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-4 sm:items-center"><form role="dialog" aria-modal="true" aria-labelledby="talent-request-title" onSubmit={sendRequest} className="card w-full max-w-lg space-y-3 p-5"><div className="flex items-start justify-between gap-4"><div><h2 id="talent-request-title" className="text-lg font-semibold text-ink">Request an introduction</h2><p className="mt-1 text-sm text-muted">The student remains anonymous until they accept.</p></div><button type="button" className="btn btn-secondary btn-sm" aria-label="Close request dialog" onClick={() => { setForm(EMPTY_FORM); setSelectedMatch(null); }}>Close</button></div>{selectedMatch && <p className="rounded-card border border-line bg-surface-2 p-3 text-sm text-muted">Selected match: {[selectedMatch.gradeBand, selectedMatch.school?.district].filter(Boolean).join(" · ") || "Anonymous student"}</p>}<label className="text-sm font-semibold text-ink">Opportunity title<input autoFocus className="input mt-1 w-full" value={form.opportunityTitle} onChange={(e) => setForm((old) => ({ ...old, opportunityTitle: e.target.value }))} placeholder="Football trial invitation" required /></label><label className="text-sm font-semibold text-ink">Message<textarea className="input mt-1 min-h-24 w-full" value={form.message} onChange={(e) => setForm((old) => ({ ...old, message: e.target.value }))} placeholder="Tell the student what you are offering." /></label><div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => { setForm(EMPTY_FORM); setSelectedMatch(null); }}>Cancel</button><button type="submit" className="btn btn-primary">Send request</button></div></form></div>}
  </div></DashboardLayout>;
}

