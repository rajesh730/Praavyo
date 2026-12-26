"use client";

import { useState } from "react";
import { DistrictSelect } from "@/components/location/NepalLocationFields";
import SchoolMapField from "@/components/settings/SchoolMapField";
import AlertBanner from "@/components/ui/AlertBanner";

const FIELDS = ["about", "name", "phone", "website", "district", "municipality"];

const SOCIAL = [
  ["facebook", "Facebook", "https://facebook.com/yourpage"], ["instagram", "Instagram", "https://instagram.com/yourpage"],
  ["youtube", "YouTube", "https://youtube.com/@yourpage"], ["tiktok", "TikTok", "https://tiktok.com/@yourpage"],
];

/** One part of the form, with its own Save, and there the answer. */
function Part({ id, title, note, saving, message, children }) {
  return (
    <section id={id} className="card scroll-mt-20 p-4">
      <h2>{title}</h2>
      {note && <p className="text-sm text-muted">{note}</p>}
      <div className="mt-3 space-y-3">
        {children}
        {message?.part === id && <AlertBanner type={message.type} title={message.title} message={message.message} />}
        <button type="submit" name={id} className="btn btn-primary max-sm:w-full" disabled={Boolean(saving)}>{saving === id ? "Saving..." : "Save"}</button>
      </div>
    </section>
  );
}

/** The organisation's profile: visitors read it too, but not the contact person or phone. */
export default function OrganizationDetailsCard({ profile, onSaved }) {
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(FIELDS.map((field) => [field, profile[field] || ""])),
    specialities: (profile.specialities || []).join(", "),
    mapUrl: profile.mapUrl || "",
    social: profile.social || {},
  }));
  const [saving, setSaving] = useState("");
  const [message, setMessage] = useState(null);
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function save(event) {
    event.preventDefault();
    const part = event.nativeEvent?.submitter?.name || "about";
    setSaving(part);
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
      setMessage({ part, type: "success", title: "Saved", message: "Your profile shows the new details now." });
    } catch (error) {
      setMessage({ part, type: "error", title: "Not saved", message: error.message });
    } finally {
      setSaving("");
    }
  }

  return (
    <form className="space-y-4" onSubmit={save}>
      <Part id="about" title="About" saving={saving} message={message}>
        <textarea aria-label="About your organisation" className="input w-full" rows={8} maxLength={800} value={form.about} onChange={set("about")} placeholder="What you do, and for whom" />
      </Part>
      <Part id="speciality" title="Speciality" saving={saving} message={message}>
        <label className="block">
          <span className="label">Up to 8, with commas between</span>
          <input className="input w-full" maxLength={340} value={form.specialities} onChange={set("specialities")} placeholder="Music, Dance, Chess" />
        </label>
      </Part>
      <Part id="contact" title="Contact" note="Only schools see the contact person and phone. Only Praavyo can change your organisation's name." saving={saving} message={message}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label><span className="label">Contact person</span><input className="input w-full" maxLength={120} value={form.name} onChange={set("name")} required /></label>
          <label><span className="label">Phone</span><input className="input w-full" type="tel" maxLength={20} value={form.phone} onChange={set("phone")} required /></label>
          <label className="sm:col-span-2"><span className="label">Website <span className="font-normal text-muted">(optional)</span></span><input className="input w-full" type="url" maxLength={300} value={form.website} onChange={set("website")} placeholder="https://" /></label>
        </div>
      </Part>
      <Part id="social" title="Social media" note="Open your page, then copy its link here." saving={saving} message={message}>
        <div className="grid gap-3 sm:grid-cols-2">
          {SOCIAL.map(([key, label, example]) => (
            <label key={key}><span className="label">{label}</span><input className="input w-full" inputMode="url" maxLength={300} value={form.social[key] || ""} onChange={(event) => setForm((current) => ({ ...current, social: { ...current.social, [key]: event.target.value } }))} placeholder={example} /></label>
          ))}
        </div>
      </Part>
      <Part id="location" title="Location" saving={saving} message={message}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label><span className="label">District</span><DistrictSelect value={form.district} onChange={(district) => setForm((current) => ({ ...current, district }))} required /></label>
          <label><span className="label">Municipality <span className="font-normal text-muted">(optional)</span></span><input className="input w-full" maxLength={120} value={form.municipality} onChange={set("municipality")} /></label>
        </div>
        <SchoolMapField label="Location map" shownOn="your public profile" value={form.mapUrl} onChange={(mapUrl) => setForm((current) => ({ ...current, mapUrl }))} />
      </Part>
    </form>
  );
}
