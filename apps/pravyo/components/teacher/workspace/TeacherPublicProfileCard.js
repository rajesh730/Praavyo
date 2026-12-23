"use client";

import { useState } from "react";
import { Copy, ExternalLink, Globe2, LockKeyhole } from "lucide-react";
import Input from "@/components/ui/Input";
import PrivacySwitch from "@/components/ui/PrivacySwitch";
import { showMessage } from "@pravyo/ui/dialogs";
import { CardHeading } from "./ui";

const EMPTY = { visibility: "PRIVATE", headline: "", bio: "" };

export default function TeacherPublicProfileCard({ teacher, onSaved }) {
  const profile = teacher?.publicProfile || EMPTY;
  const [form, setForm] = useState({
    visibility: profile.visibility || "PRIVATE",
    headline: profile.headline || "",
    bio: profile.bio || "",
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const path = profile.publicPath || (teacher?.id ? `/teachers/${teacher.id}` : "");
  const publicUrl = typeof window !== "undefined" && path ? `${window.location.origin}${path}` : path;

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage({ type: "", text: "" });
    try {
      const response = await fetch("/api/teacher/public-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Your public profile could not be saved.");
      setMessage({ type: "success", text: "Your public profile settings are saved." });
      onSaved?.();
    } catch (reason) {
      setMessage({ type: "error", text: reason.message });
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setMessage({ type: "success", text: "Public profile link copied." });
    } catch {
      await showMessage({ title: "Copy your public profile link", value: publicUrl });
    }
  };

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line-strong p-4">
        <CardHeading
          icon={form.visibility === "PUBLIC" ? Globe2 : LockKeyhole}
          title="Public profile"
        />
      </div>
      <form onSubmit={save} className="space-y-3 p-4">
        <PrivacySwitch value={form.visibility} disabled={busy} onChange={(visibility) => setForm((current) => ({ ...current, visibility }))} />
        <Input
          label="Professional headline (optional)"
          name="teacher-profile-headline"
          value={form.headline}
          maxLength={160}
          disabled={busy}
          placeholder="e.g. Science teacher focused on practical learning"
          onChange={(event) => setForm((current) => ({ ...current, headline: event.target.value }))}
        />
        <div>
          <label htmlFor="teacher-profile-bio" className="label">About your work (optional)</label>
          <textarea
            id="teacher-profile-bio"
            className="input w-full"
            rows={4}
            maxLength={800}
            value={form.bio}
            disabled={busy}
            placeholder="A short introduction for schools considering your experience."
            onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))}
          />
        </div>
        <p className="rounded-control bg-surface-2 px-3 py-2 text-xs font-semibold leading-5 text-muted">
          Public profiles show your name, this introduction, your Praavyo school history, and your portfolio if you made it public. Email, phone, a private portfolio and private account details stay hidden.
        </p>
        {message.text && (
          <p className={`rounded-control px-3 py-2 text-sm ${message.type === "error" ? "bg-danger-soft text-danger" : "bg-success-soft text-ink"}`} role={message.type === "error" ? "alert" : undefined}>
            {message.text}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
            {busy ? "Saving..." : "Save profile"}
          </button>
          {form.visibility === "PUBLIC" && path && (
            <>
              <button type="button" onClick={copyLink} disabled={busy} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5">
                <Copy aria-hidden size={15} /> Copy public link
              </button>
              <a href={path} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm inline-flex items-center gap-1.5">
                <ExternalLink aria-hidden size={15} /> Open profile
              </a>
            </>
          )}
        </div>
      </form>
    </section>
  );
}
