"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AlertBanner from "@/components/ui/AlertBanner";
import { DistrictSelect } from "@/components/location/NepalLocationFields";
import { TALENT_CATEGORIES } from "@/lib/talent/talentDiscovery";

const EMPTY_FORM = {
  organizationName: "",
  organizationType: "Club",
  contactName: "",
  email: "",
  phone: "",
  district: "",
  purpose: "",
  website: "",
  evidenceUrl: "",
};

const TEXT_FIELDS = [
  ["organizationName", "Organisation name", "text"],
  ["organizationType", "Organisation type", "text"],
  ["contactName", "Contact person", "text"],
  ["email", "Email", "email"],
  ["phone", "Phone", "tel"],
];

export default function OrganizerApplyPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  // The live catalogue (built-in + talents organisers added); the built-in
  // list is the fallback if it cannot load.
  const [categories, setCategories] = useState(TALENT_CATEGORIES);
  const [category, setCategory] = useState("");
  const [interests, setInterests] = useState([]);
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/talent-discovery/categories", { cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : null))
      .then((data) => {
        const rows = data?.data?.categories;
        if (live && Array.isArray(rows) && rows.length) setCategories(rows);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const activeCategory = useMemo(() => categories.find((row) => row.value === category), [categories, category]);
  const categoryLabel = (value) => categories.find((row) => row.value === value)?.label || value;
  const update = (key, value) => setForm((old) => ({ ...old, [key]: value }));

  // Choosing a talent adds it straight away; no separate Add step to miss.
  const addInterest = (item) => {
    if (!category || !item) return;
    setInterests((old) => (old.some((row) => row.category === category && row.item === item) ? old : [...old, { category, item }]));
  };
  const removeInterest = (row) =>
    setInterests((old) => old.filter((entry) => entry.category !== row.category || entry.item !== row.item));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/organizer/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, interests }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not submit application.");
      setMessage({ type: "success", message: "Application received. Praavyo will review it and contact you." });
      setForm(EMPTY_FORM);
      setInterests([]);
      setCategory("");
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-dvh bg-surface px-4 py-8 text-ink sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link href="/login" className="text-sm font-semibold text-brand">
          ← Back to sign in
        </Link>
        <div className="mt-6">
          <p className="text-xs font-semibold text-brand-strong">Talent Discovery</p>
          <h1 className="mt-1 text-3xl font-semibold">Apply as an organiser</h1>
          <p className="mt-2 text-sm text-muted">
            Tell us about your club or organisation. Website and registration evidence are optional.
          </p>
        </div>
        {message && (
          <div className="mt-4">
            <AlertBanner type={message.type} message={message.message} />
          </div>
        )}
        <form onSubmit={submit} className="card mt-5 grid gap-4 p-5 sm:grid-cols-2">
          {TEXT_FIELDS.map(([key, label, type]) => (
            <label key={key} className="text-sm font-semibold text-ink">
              {label}
              <input className="input mt-1 w-full" type={type} value={form[key]} onChange={(e) => update(key, e.target.value)} required />
            </label>
          ))}
          <label className="text-sm font-semibold text-ink">
            District
            <DistrictSelect className="input mt-1 w-full" value={form.district} onChange={(district) => update("district", district)} required />
          </label>
          <label className="text-sm font-semibold text-ink sm:col-span-2">
            Purpose
            <textarea
              className="input mt-1 min-h-28 w-full"
              value={form.purpose}
              onChange={(e) => update("purpose", e.target.value)}
              placeholder="What opportunities do you offer students?"
              required
            />
          </label>

          <div className="sm:col-span-2">
            <p className="text-sm font-semibold text-ink">Talent interests</p>
            <p className="mt-1 text-xs text-muted">Choose a category, then pick each talent you work with. Pick as many as you need.</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Talent category">
                <option value="">Choose category</option>
                {categories.map((row) => (
                  <option key={row.value} value={row.value}>
                    {row.label}
                  </option>
                ))}
              </select>
              <select className="input" value="" onChange={(e) => addInterest(e.target.value)} disabled={!activeCategory} aria-label="Talent">
                <option value="">{activeCategory ? "Pick a talent to add" : "Choose category first"}</option>
                {activeCategory?.items?.map((value) => (
                  <option key={value} value={value} disabled={interests.some((row) => row.category === category && row.item === value)}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
            {interests.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {interests.map((row) => (
                  <button
                    type="button"
                    className="badge badge-brand"
                    key={`${row.category}:${row.item}`}
                    onClick={() => removeInterest(row)}
                    title="Remove"
                  >
                    {row.item} · {categoryLabel(row.category)} ×
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs font-semibold text-warning">Add at least one talent interest to submit.</p>
            )}
          </div>

          <label className="text-sm font-semibold text-ink">
            Website <span className="font-normal text-muted">(optional)</span>
            <input className="input mt-1 w-full" type="url" value={form.website} onChange={(e) => update("website", e.target.value)} placeholder="https://example.org" />
          </label>
          <label className="text-sm font-semibold text-ink">
            Registration evidence <span className="font-normal text-muted">(optional)</span>
            <input className="input mt-1 w-full" type="url" value={form.evidenceUrl} onChange={(e) => update("evidenceUrl", e.target.value)} placeholder="Link to any supporting document" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="btn btn-primary" disabled={saving || interests.length === 0}>
              {saving ? "Submitting…" : "Submit application"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
