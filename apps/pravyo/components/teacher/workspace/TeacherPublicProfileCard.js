"use client";

import { useState } from "react";
import { Copy, ExternalLink, Globe2, LockKeyhole } from "lucide-react";
import Input from "@/components/ui/Input";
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
      window.prompt("Copy your public profile link", publicUrl);
    }
  };

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line-strong p-4">
        <CardHeading
          icon={form.visibility === "PUBLIC" ? Globe2 : LockKeyhole}
          title="Public profile"
          description="Choose what future schools and other visitors can see."
        />
      </div>
      <form onSubmit={save} className="space-y-3 p-4">
        <div>
          <label htmlFor="teacher-profile-visibility" className="label">Profile visibility</label>
          <select
            id="teacher-profile-visibility"
            className="input w-full"
            value={form.visibility}
            onChange={(event) => setForm((current) => ({ ...current, visibility: event.target.value }))}
            disabled={busy}
          >
            <option value="PRIVATE">Private — only me</option>
            <option value="PUBLIC">Public — anyone with the link</option>
          </select>
        </div>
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
          Public profiles show your name, this introduction, your Praavyo school history, and only portfolio entries marked Public. Email, phone, private entries and private account details stay hidden.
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
