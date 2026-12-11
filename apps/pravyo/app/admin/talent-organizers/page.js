"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";

export default function TalentOrganizersPage() {
  const [rows, setRows] = useState([]);
  const [applications, setApplications] = useState([]);
  const [form, setForm] = useState({ name: "", organizationName: "", organizationType: "Club", email: "", password: "" });
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState("");
  const [reviewPassword, setReviewPassword] = useState("");

  const load = () => Promise.all([fetch("/api/admin/talent-organizers", { cache: "no-store" }), fetch("/api/admin/talent-organizer-applications", { cache: "no-store" })]).then(async ([organizersRes, applicationsRes]) => { const [organizersPayload, applicationsPayload] = await Promise.all([organizersRes.json(), applicationsRes.json()]); setRows(organizersPayload.data?.organisers || []); setApplications(applicationsPayload.data?.applications || []); }).catch(() => setMessage({ type: "error", message: "Could not load organiser records." })).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const submit = async (event) => {
    event.preventDefault();
    setMessage(null);
    const res = await fetch("/api/admin/talent-organizers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) { setMessage({ type: "error", message: payload.message || "Could not create organiser." }); return; }
    setMessage({ type: "success", message: "Organiser account created." });
    setForm({ name: "", organizationName: "", organizationType: "Club", email: "", password: "" });
    load();
  };

  const reviewApplication = async (id, decision) => {
    setMessage(null);
    const res = await fetch(`/api/admin/talent-organizer-applications/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, password: reviewPassword }) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) { setMessage({ type: "error", message: payload.message || "Could not review application." }); return; }
    setMessage({ type: "success", message: payload.message || "Application reviewed." }); setReviewing(""); setReviewPassword(""); load();
  };

  return <DashboardLayout><div className="mx-auto max-w-5xl space-y-5">
    <div><h1 className="text-2xl font-semibold text-ink">Talent organisers</h1><p className="mt-1 text-sm text-muted">Create verified club and organisation accounts. They only see anonymous talent results until a student accepts.</p></div>
    {message && <AlertBanner type={message.type} message={message.message} />}
    <form onSubmit={submit} className="card grid gap-3 p-5 sm:grid-cols-2">
      {[["name", "Contact name"], ["organizationName", "Organisation name"], ["organizationType", "Type"], ["email", "Login email"], ["password", "Temporary password"]].map(([key, label]) => <label key={key} className="text-sm font-semibold text-ink">{label}<input className="input mt-1 w-full" type={key === "password" ? "password" : key === "email" ? "email" : "text"} value={form[key]} onChange={(e) => setForm((old) => ({ ...old, [key]: e.target.value }))} required /></label>)}
      <div className="sm:col-span-2"><button type="submit" className="btn btn-primary">Create organiser account</button></div>
    </form>
    <section className="card overflow-hidden"><div className="border-b border-line p-4"><h2 className="font-semibold text-ink">Pending applications</h2><p className="mt-1 text-sm text-muted">Website and registration evidence are optional during review.</p></div>{applications.length === 0 ? <p className="p-4 text-sm text-muted">No pending applications.</p> : <div className="divide-y divide-line">{applications.map((row) => <div key={row.id} className="space-y-3 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-ink">{row.organizationName} <span className="font-normal text-muted">({row.organizationType})</span></p><p className="text-sm text-muted">{row.contactName} · {row.email} · {row.phone} · {row.district}</p><p className="mt-2 text-sm text-body">{row.purpose}</p><p className="mt-1 text-xs text-muted">Interests: {row.interests.map((item) => item.item).join(", ")}</p>{(row.website || row.evidenceUrl) && <p className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-brand">{row.website && <a href={row.website} target="_blank" rel="noreferrer">Website</a>}{row.evidenceUrl && <a href={row.evidenceUrl} target="_blank" rel="noreferrer">Evidence</a>}</p>}</div><span className="badge badge-warning">PENDING</span></div>{reviewing === row.id ? <div className="flex flex-wrap items-end gap-2 rounded-card border border-line bg-surface-2 p-3"><label className="text-sm font-semibold text-ink">Temporary password<input className="input mt-1 w-64" type="password" value={reviewPassword} onChange={(e) => setReviewPassword(e.target.value)} placeholder="Set for organiser" /></label><button type="button" className="btn btn-primary btn-sm" onClick={() => reviewApplication(row.id, "APPROVE")}>Approve &amp; create account</button><button type="button" className="btn btn-secondary btn-sm" onClick={() => reviewApplication(row.id, "DECLINE")}>Decline</button></div> : <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReviewing(row.id)}>Review application</button>}</div>)}</div>}</section>
    <section className="card overflow-hidden"><div className="border-b border-line p-4 font-semibold text-ink">Existing organisers</div>{loading ? <p className="p-4 text-sm text-muted">Loading…</p> : rows.length === 0 ? <p className="p-4 text-sm text-muted">No organiser accounts yet.</p> : <div className="divide-y divide-line">{rows.map((row) => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold text-ink">{row.organizationName}</p><p className="text-sm text-muted">{row.name} · {row.email}</p></div><span className="badge badge-success">{row.status}</span></div>)}</div>}</section>
  </div></DashboardLayout>;
}

