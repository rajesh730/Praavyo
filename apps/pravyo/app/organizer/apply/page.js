"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import AuthShell from "@/components/auth/AuthShell";
import AlertBanner from "@/components/ui/AlertBanner";
import ApplicationLogoField from "@/components/organizer/ApplicationLogoField";
import Input from "@/components/ui/Input";
import { DistrictSelect } from "@/components/location/NepalLocationFields";
import { TALENT_CATEGORIES } from "@/lib/talent/talentDiscovery";

const EMPTY_FORM = {
  organizationName: "",
  organizationType: "",
  contactName: "",
  email: "",
  phone: "",
  district: "",
  purpose: "",
  website: "",
  evidenceUrl: "",
};

const TEXT_FIELDS = [
  ["organizationName", "Organisation name", "text", "organization"],
  ["organizationType", "Organisation type", "text", "off", "Music club, school, company…"],
  ["contactName", "Contact person", "text", "name"],
  ["email", "Email", "email", "email"],
  ["phone", "Phone", "tel", "tel"],
];

export default function OrganizerApplyPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  // The live catalogue (built-in + talents organisers added); the built-in
  // list is the fallback if it cannot load.
  const [categories, setCategories] = useState(TALENT_CATEGORIES);
  const [category, setCategory] = useState("");
  const [interests, setInterests] = useState([]);
  const [logo, setLogo] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(null);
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
    if (!interests.length) {
      setError("Choose at least one talent.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/organizer/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, interests, logo }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not submit application.");
      setSent({ logoFailed: Boolean(payload.data?.logoFailed) });
    } catch (reason) {
      setError(reason.message);
    } finally {
      setSaving(false);
    }
  };

  if (sent) {
    return (
      <AuthShell title="Application sent">
        <p role="status" className="text-center text-sm text-body">Praavyo checks it first. We email <strong className="break-all">{form.email}</strong> with the answer.</p>
        {sent.logoFailed && <p className="mt-2 text-center text-sm text-body">Your logo could not be saved. You can add it in My Profile once you are approved.</p>}
        <Link href="/" className="btn btn-primary mt-4 w-full">Done</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      wide
      title="Apply as an organiser"
      footer={
        <div className="text-center text-sm text-muted">
          <p>Already have an account? <Link href="/login?as=organizer" className="font-semibold text-brand hover:underline">Sign in</Link></p>
          <p className="mt-2"><Link href="/register" className="font-semibold text-brand hover:underline">← Not an organisation? Choose again</Link></p>
        </div>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {TEXT_FIELDS.map(([key, label, type, autoComplete, placeholder]) => (
          <Input key={key} label={label} name={key} type={type} autoComplete={autoComplete} placeholder={placeholder} value={form[key]} onChange={(event) => update(key, event.target.value)} required disabled={saving} />
        ))}
        <div>
          <label htmlFor="organizer-district" className="label">District</label>
          <DistrictSelect id="organizer-district" value={form.district} onChange={(district) => update("district", district)} required />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="organizer-purpose" className="label">What do you offer students?</label>
          <textarea id="organizer-purpose" className="input min-h-28 w-full" value={form.purpose} onChange={(event) => update("purpose", event.target.value)} required disabled={saving} />
        </div>

        <fieldset className="m-0 min-w-0 border-0 p-0 sm:col-span-2" disabled={saving}>
          <legend className="label">Talents you work with</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <select className="input" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Kind of talent">
              <option value="">Choose a kind</option>
              {categories.map((row) => (
                <option key={row.value} value={row.value}>
                  {row.label}
                </option>
              ))}
            </select>
            {activeCategory && (
              <select className="input" value="" onChange={(event) => addInterest(event.target.value)} aria-label="Talent">
                <option value="">Choose a talent to add</option>
                {activeCategory.items?.map((value) => (
                  <option key={value} value={value} disabled={interests.some((row) => row.category === category && row.item === value)}>
                    {value}
                  </option>
                ))}
              </select>
            )}
          </div>
          {interests.length > 0 && (
            <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
              {interests.map((row) => (
                <li key={`${row.category}:${row.item}`}>
                  <button type="button" className="badge badge-brand" onClick={() => removeInterest(row)} aria-label={`Remove ${row.item}`}>
                    {row.item} <X aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        <div className="sm:col-span-2"><ApplicationLogoField value={logo} onChange={setLogo} disabled={saving} /></div>
        <Input label="Website (optional)" name="website" type="url" value={form.website} onChange={(event) => update("website", event.target.value)} placeholder="https://" disabled={saving} />
        <Input label="Link to your registration paper (optional)" name="evidenceUrl" type="url" value={form.evidenceUrl} onChange={(event) => update("evidenceUrl", event.target.value)} placeholder="https://" disabled={saving} />
        <div className="space-y-3 sm:col-span-2">
          {error && <AlertBanner type="error" message={error} />}
          <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={saving}>
            {saving ? "Sending…" : "Send application"}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
