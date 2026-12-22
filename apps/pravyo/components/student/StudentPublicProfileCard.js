"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Copy, ExternalLink, Globe2, LockKeyhole } from "lucide-react";
import Input from "@/components/ui/Input";

export default function StudentPublicProfileCard({ initialProfile = {} }) {
  const { data: session } = useSession();
  const [loadedProfile, setLoadedProfile] = useState(initialProfile);
  const [form, setForm] = useState({
    visibility: initialProfile.visibility || "PRIVATE",
    headline: initialProfile.headline || "",
    bio: initialProfile.bio || "",
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const path = loadedProfile.publicPath || (session?.user?.id ? `/students/${session.user.id}` : "");
  const publicUrl = typeof window !== "undefined" && path ? `${window.location.origin}${path}` : path;

  useEffect(() => {
    let live = true;
    fetch("/api/student/public-profile", { cache: "no-store" })
      .then((response) => (response.ok ? readJson(response) : null))
      .then((payload) => {
        if (!live || !payload?.data?.publicProfile) return;
        const next = payload.data.publicProfile;
        setLoadedProfile(next);
        setForm({ visibility: next.visibility || "PRIVATE", headline: next.headline || "", bio: next.bio || "" });
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage({ type: "", text: "" });
    try {
      const response = await fetch("/api/student/public-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Your public profile could not be saved.");
      if (payload.data?.publicProfile) setLoadedProfile(payload.data.publicProfile);
      setMessage({ type: "success", text: "Your public profile settings are saved." });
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
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          {form.visibility === "PUBLIC" ? <Globe2 className="text-success" aria-hidden /> : <LockKeyhole className="text-muted" aria-hidden />}
          Public profile
        </h2>
        <p className="mt-1 text-sm text-muted">Choose whether family, schools and visitors can see your portfolio link.</p>
      </div>
      <form onSubmit={save} className="space-y-3 p-4">
        <div>
          <label htmlFor="student-profile-visibility" className="label">Profile visibility</label>
          <select id="student-profile-visibility" className="input w-full" value={form.visibility} onChange={(event) => setForm((current) => ({ ...current, visibility: event.target.value }))} disabled={busy}>
            <option value="PRIVATE">Private — only me</option>
            <option value="PUBLIC">Public — anyone with the link</option>
          </select>
        </div>
        <Input label="Headline (optional)" name="student-profile-headline" value={form.headline} maxLength={160} disabled={busy} placeholder="e.g. Student writer and science learner" onChange={(event) => setForm((current) => ({ ...current, headline: event.target.value }))} />
        <div>
          <label htmlFor="student-profile-bio" className="label">About me (optional)</label>
          <textarea id="student-profile-bio" className="input w-full" rows={3} maxLength={800} value={form.bio} disabled={busy} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} />
        </div>
        <p className="rounded-control bg-surface-2 px-3 py-2 text-xs font-semibold leading-5 text-muted">Only published achievements, writing and portfolio entries marked Public appear. Marks, contact details and private entries remain hidden.</p>
        {message.text && <p className={`rounded-control px-3 py-2 text-sm ${message.type === "error" ? "bg-danger-soft text-danger" : "bg-success-soft text-ink"}`} role={message.type === "error" ? "alert" : undefined}>{message.text}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="btn btn-primary btn-sm">{busy ? "Saving..." : "Save profile"}</button>
          {form.visibility === "PUBLIC" && path && <>
            <button type="button" onClick={copyLink} disabled={busy} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Copy aria-hidden size={15} /> Copy public link</button>
            <a href={path} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm inline-flex items-center gap-1.5"><ExternalLink aria-hidden size={15} /> Open profile</a>
          </>}
        </div>
      </form>
    </section>
  );
}
