"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import AlertBanner from "@/components/ui/AlertBanner";
import { TALENT_CATEGORIES } from "@/lib/talentDiscovery";

export default function OrganizerApplyPage() {
  const [form, setForm] = useState({ organizationName: "", organizationType: "Club", contactName: "", email: "", phone: "", district: "", purpose: "", website: "", evidenceUrl: "" });
  const [category, setCategory] = useState("");
  const [item, setItem] = useState("");
  const [interests, setInterests] = useState([]);
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const activeCategory = useMemo(() => TALENT_CATEGORIES.find((row) => row.value === category), [category]);
  const update = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  const addInterest = () => { if (!category || !item || interests.some((row) => row.category === category && row.item === item)) return; setInterests((old) => [...old, { category, item }]); setItem(""); };
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setMessage(null);
    const res = await fetch("/api/organizer/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, interests }) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) setMessage({ type: "error", message: payload.message || "Could not submit application." });
    else { setMessage({ type: "success", message: "Application received. Praavyo will review it and contact you." }); setForm({ organizationName: "", organizationType: "Club", contactName: "", email: "", phone: "", district: "", purpose: "", website: "", evidenceUrl: "" }); setInterests([]); }
    setSaving(false);
  };
  return <main className="min-h-dvh bg-surface px-4 py-8 text-ink sm:px-6"><div className="mx-auto max-w-3xl"><Link href="/login" className="text-sm font-semibold text-brand">← Back to sign in</Link><div className="mt-6"><p className="text-xs font-semibold uppercase tracking-wide text-brand-strong">Talent Discovery</p><h1 className="mt-1 text-3xl font-semibold">Apply as an organiser</h1><p className="mt-2 text-sm text-muted">Tell us about your club or organisation. Website and registration evidence are optional.</p></div>{message && <div className="mt-4"><AlertBanner type={message.type} message={message.message} /></div>}<form onSubmit={submit} className="card mt-5 grid gap-4 p-5 sm:grid-cols-2">
    {[['organizationName','Organisation name','text'],['organizationType','Organisation type','text'],['contactName','Contact person','text'],['email','Email','email'],['phone','Phone','tel'],['district','District / location','text']].map(([key,label,type]) => <label key={key} className="text-sm font-semibold text-ink">{label}<input className="input mt-1 w-full" type={type} value={form[key]} onChange={(e) => update(key, e.target.value)} required /></label>)}
    <label className="sm:col-span-2 text-sm font-semibold text-ink">Purpose<textarea className="input mt-1 min-h-28 w-full" value={form.purpose} onChange={(e) => update('purpose', e.target.value)} placeholder="What opportunities do you offer students?" required /></label>
    <div className="sm:col-span-2"><p className="text-sm font-semibold text-ink">Talent interests</p><div className="mt-1 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"><select className="input" value={category} onChange={(e) => { setCategory(e.target.value); setItem(''); }}><option value="">Choose category</option>{TALENT_CATEGORIES.map((row) => <option key={row.value} value={row.value}>{row.label}</option>)}</select><select className="input" value={item} onChange={(e) => setItem(e.target.value)}><option value="">Choose talent</option>{activeCategory?.items?.map((value) => <option key={value} value={value}>{value}</option>)}</select><button type="button" className="btn btn-secondary" onClick={addInterest}>Add</button></div>{interests.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{interests.map((row) => <button type="button" className="badge badge-neutral" key={`${row.category}:${row.item}`} onClick={() => setInterests((old) => old.filter((entry) => entry.category !== row.category || entry.item !== row.item))}>{row.item} ×</button>)}</div>}<p className="mt-1 text-xs text-muted">Add at least one talent interest.</p></div>
    <label className="text-sm font-semibold text-ink">Website <span className="font-normal text-muted">(optional)</span><input className="input mt-1 w-full" type="url" value={form.website} onChange={(e) => update('website', e.target.value)} placeholder="https://example.org" /></label><label className="text-sm font-semibold text-ink">Registration evidence <span className="font-normal text-muted">(optional)</span><input className="input mt-1 w-full" type="url" value={form.evidenceUrl} onChange={(e) => update('evidenceUrl', e.target.value)} placeholder="Link to any supporting document" /></label>
    <div className="sm:col-span-2"><button type="submit" className="btn btn-primary" disabled={saving || interests.length === 0}>{saving ? 'Submitting…' : 'Submit application'}</button></div>
  </form></div></main>;
}

