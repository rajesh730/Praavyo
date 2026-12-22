"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useMemo, useState } from "react";
import AlertBanner from "@/components/ui/AlertBanner";

export default function StudentTalentDiscoveryCard() {
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState([]);
  const [studentOptIn, setStudentOptIn] = useState(false);
  const [schoolApproval, setSchoolApproval] = useState(null);
  const [requests, setRequests] = useState([]);
  const [category, setCategory] = useState("");
  const [item, setItem] = useState("");
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [independent, setIndependent] = useState(false);
  const activeCategory = useMemo(() => categories.find((row) => row.value === category), [categories, category]);

  const load = async () => {
    const [settingsRes, requestRes, categoryRes] = await Promise.all([
      fetch("/api/student/talent-discovery", { cache: "no-store" }),
      fetch("/api/student/talent-discovery/requests", { cache: "no-store" }),
      fetch("/api/talent-discovery/categories", { cache: "no-store" }),
    ]);
    const settings = await settingsRes.json().catch(() => ({}));
    const requestPayload = await requestRes.json().catch(() => ({}));
    const categoryPayload = await categoryRes.json().catch(() => ({}));
    setStudentOptIn(Boolean(settings.data?.profile?.studentOptIn));
    setSelected(settings.data?.categories || []);
    setSchoolApproval(settings.data?.profile?.schoolApproval || null);
    setRequests(requestPayload.data?.requests || []);
    setCategories(categoryPayload.data?.categories || []);
    setIndependent(Boolean(settings.data?.independent));
  };

  useEffect(() => {
    let live = true;
    Promise.all([
      fetch("/api/student/talent-discovery", { cache: "no-store" }),
      fetch("/api/student/talent-discovery/requests", { cache: "no-store" }),
      fetch("/api/talent-discovery/categories", { cache: "no-store" }),
    ])
      .then(async ([settingsRes, requestRes, categoryRes]) => {
        const [settings, requestPayload, categoryPayload] = await Promise.all([readJson(settingsRes), readJson(requestRes), readJson(categoryRes)]);
        if (!live) return;
        setStudentOptIn(Boolean(settings.data?.profile?.studentOptIn));
        setSelected(settings.data?.categories || []);
        setSchoolApproval(settings.data?.profile?.schoolApproval || null);
        setRequests(requestPayload.data?.requests || []);
        setCategories(categoryPayload.data?.categories || []);
        setIndependent(Boolean(settings.data?.independent));
      })
      .catch(() => live && setMessage({ type: "error", message: "Could not load talent discovery settings." }))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, []);

  const addTalent = () => {
    if (!category || !item || selected.some((row) => row.category === category && row.item === item)) return;
    setSelected((old) => [...old, { category, item }]); setItem("");
  };

  const save = async () => {
    setSaving(true); setMessage(null);
    const res = await fetch("/api/student/talent-discovery", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ categories: selected, studentOptIn }) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) setMessage({ type: "error", message: payload.message || "Could not save talent settings." });
    else setMessage({ type: "success", message: studentOptIn ? "You are open to opportunities." : "Talent discovery is off." });
    setSaving(false);
  };

  const decide = async (requestId, decision) => {
    const res = await fetch("/api/student/talent-discovery/requests", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId, decision }) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) setMessage({ type: "error", message: payload.message || "Could not update opportunity." });
    else { setMessage({ type: "success", message: decision === "ACCEPT" ? "Opportunity accepted." : "Opportunity declined." }); load(); }
  };

  if (loading) {
    return <section className="card p-5" id="talent-discovery" role="status"><p className="text-sm text-muted">Loading Talent Discovery…</p></section>;
  }

  return <section className="card p-5" id="talent-discovery" tabIndex="-1"><div><p className="text-xs font-semibold text-brand-strong">Talent Discovery</p><h2 className="mt-1 text-lg font-semibold text-ink">Let the right opportunities find you</h2><p className="mt-1 text-sm text-muted">Choose your talents and open opportunities when you are ready. Clubs see anonymous results until you accept.</p></div>{message && <div className="mt-3"><AlertBanner type={message.type} message={message.message} /></div>}
    <div className="mt-4 rounded-card border border-line bg-surface-2 p-4"><label className="flex items-start gap-3"><input type="checkbox" className="mt-1" checked={studentOptIn} onChange={(e) => setStudentOptIn(e.target.checked)} /><span><span className="block font-semibold text-ink">Open to opportunities</span><span className="mt-1 block text-sm text-muted">{independent ? "You manage this yourself because you are no longer connected to a school." : "Your school may also approve your talent discovery."} Your identity is shared only after you accept an opportunity.</span></span></label>{schoolApproval?.status === "APPROVED" && <p className="mt-3 text-sm font-semibold text-success">Your school has approved you for talent discovery.</p>}</div>
    <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"><label className="text-sm font-semibold text-ink">Category<select className="input mt-1 w-full" value={category} onChange={(e) => { setCategory(e.target.value); setItem(""); }}><option value="">Choose category</option>{categories.map((row) => <option key={row.value} value={row.value}>{row.label}</option>)}</select></label><label className="text-sm font-semibold text-ink">Talent<select className="input mt-1 w-full" value={item} onChange={(e) => setItem(e.target.value)} disabled={!activeCategory}><option value="">Choose talent</option>{activeCategory?.items?.map((value) => <option key={value} value={value}>{value}</option>)}</select></label><button type="button" className="btn btn-secondary self-end" onClick={addTalent} disabled={!category || !item}>Add talent</button></div>
     {selected.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{selected.map((row) => <button type="button" key={`${row.category}:${row.item}`} className="badge badge-neutral" aria-label={`Remove ${row.item}`} onClick={() => setSelected((old) => old.filter((current) => current.category !== row.category || current.item !== row.item))}>{row.item} ×</button>)}</div>}
    <button type="button" className="btn btn-primary mt-4" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save talent settings"}</button>
    {requests.length > 0 && <div className="mt-6 border-t border-line pt-4"><h3 className="font-semibold text-ink">Opportunity requests</h3><div className="mt-3 space-y-3">{requests.map((row) => <div key={row.id} className="rounded-card border border-line p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-ink">{row.opportunityTitle}</p><p className="text-sm text-muted">{row.organizer} · {row.item}</p></div><span className="badge badge-neutral">{row.status.replaceAll("_", " ")}</span></div>{row.message && <p className="mt-2 text-sm text-body">{row.message}</p>}{row.status === "PENDING_STUDENT" && <div className="mt-3 flex gap-2"><button type="button" className="btn btn-primary btn-sm" onClick={() => decide(row.id, "ACCEPT")}>Accept</button><button type="button" className="btn btn-secondary btn-sm" onClick={() => decide(row.id, "DECLINE")}>Decline</button></div>}</div>)}</div></div>}
  </section>;
}

