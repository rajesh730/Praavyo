"use client";

import { useState } from "react";
import { DistrictSelect } from "@/components/location/NepalLocationFields";
import SchoolMapField from "@/components/settings/SchoolMapField";
import AlertBanner from "@/components/ui/AlertBanner";

const FIELDS = ["about", "name", "phone", "website", "district", "municipality"];

/** The organisation's profile: visitors read it too, but not the contact person or phone. */
export default function OrganizationDetailsCard({ profile, onSaved }) {
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(FIELDS.map((field) => [field, profile[field] || ""])),
    specialities: (profile.specialities || []).join(", "),
    mapUrl: profile.mapUrl || "",
  }));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/organizer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ details: form }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Please try again.");
      onSaved(json.data.profile);
      setMessage({ type: "success", title: "Saved", message: "Your profile shows the new details now." });
    } catch (error) {
      setMessage({ type: "error", title: "Not saved", message: error.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card space-y-3 p-4" onSubmit={save}>
      <div>
        <h2>Your profile</h2>
        <p className="text-sm text-muted">Only schools see the contact person and phone. Only Praavyo can change your organisation&apos;s name.</p>
      </div>
      {message && <AlertBanner type={message.type} title={message.title} message={message.message} />}
      <label className="block">
        <span className="label">About your organisation</span>
        <textarea className="input w-full" rows={4} maxLength={800} value={form.about} onChange={set("about")} placeholder="What you do, and for whom" />
      </label>
      <label className="block">
        <span className="label">Speciality <span className="font-normal text-muted">(up to 8, with commas between)</span></span>
        <input className="input w-full" maxLength={340} value={form.specialities} onChange={set("specialities")} placeholder="Music, Dance, Chess" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className="label">Contact person</span><input className="input w-full" maxLength={120} value={form.name} onChange={set("name")} required /></label>
        <label><span className="label">Phone</span><input className="input w-full" type="tel" maxLength={20} value={form.phone} onChange={set("phone")} required /></label>
        <label><span className="label">District</span><DistrictSelect value={form.district} onChange={(district) => setForm((current) => ({ ...current, district }))} required /></label>
        <label><span className="label">Municipality <span className="font-normal text-muted">(optional)</span></span><input className="input w-full" maxLength={120} value={form.municipality} onChange={set("municipality")} /></label>
        <label className="sm:col-span-2"><span className="label">Website <span className="font-normal text-muted">(optional)</span></span><input className="input w-full" type="url" maxLength={300} value={form.website} onChange={set("website")} placeholder="https://" /></label>
      </div>
      <SchoolMapField label="Location map" shownOn="your public profile" value={form.mapUrl} onChange={(mapUrl) => setForm((current) => ({ ...current, mapUrl }))} />
      <button type="submit" className="btn btn-primary max-sm:w-full" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
    </form>
  );
}
