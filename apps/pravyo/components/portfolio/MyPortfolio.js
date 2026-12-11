"use client";
/* eslint-disable @next/next/no-img-element -- uploaded portfolio previews use runtime media URLs. */

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Globe2, LockKeyhole, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import Input from "@/components/ui/Input";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ImageUploadField from "@/components/media/ImageUploadField";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatMonthYear } from "@/lib/nepaliDate";
import PortfolioVerification from "./PortfolioVerification";

export const KIND_OPTIONS = [
  ["COURSE", "Course"],
  ["AWARD", "Award"],
  ["COMPETITION", "Competition"],
  ["PROJECT", "Project"],
  ["SKILL", "Skill"],
  ["VOLUNTEERING", "Volunteering"],
  ["LEADERSHIP", "Leadership"],
  ["INTERNSHIP", "Internship"],
  ["JOB", "Job"],
  ["EXPERIENCE", "Work experience"],
  ["OTHER", "Other"],
];
const KIND_LABEL = Object.fromEntries(KIND_OPTIONS);

const EMPTY_FORM = { kind: "COURSE", title: "", organisation: "", startDate: "", endDate: "", description: "", link: "", videoUrl: "", skills: "", visibility: "PRIVATE", media: [] };
const toDay = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

async function fetchEntries() {
  const response = await fetch("/api/portfolio", { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Your portfolio could not be loaded.");
  return payload.data?.entries || [];
}

/** The trust label every entry carries, so self-added never reads as issued. */
export function TrustBadge({ entry }) {
  if (entry.trust === "VERIFIED") {
    return <span className="badge badge-success text-xs">Verified</span>;
  }
  if (entry.verification?.status === "REQUESTED") {
    return <span className="badge badge-warning text-xs">Self-added · waiting for verification</span>;
  }
  return <span className="badge badge-neutral text-xs">Self-added</span>;
}

/**
 * "Add to my portfolio": the owner's own entries (courses, awards, jobs,
 * projects, skills…) beside what their schools issued. Works for students and
 * teachers, including those who left their school (lifelong mode).
 *
 * role: "STUDENT" | "TEACHER" — decides which ways of verifying are offered.
 */
export default function MyPortfolio({ role = "STUDENT" }) {
  const { calendar } = useCalendarPreference();
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // null = closed; { id?, ...fields }
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [removing, setRemoving] = useState(null);

  const reload = useCallback(
    () =>
      fetchEntries()
        .then((rows) => {
          setEntries(rows);
          setError("");
        })
        .catch((reason) => setError(reason.message)),
    []
  );

  useEffect(() => {
    let live = true;
    fetchEntries()
      .then((rows) => live && setEntries(rows))
      .catch((reason) => live && setError(reason.message));
    return () => {
      live = false;
    };
  }, []);

  const openNew = () => {
    setForm({ ...EMPTY_FORM });
    setFormError("");
    setNotice("");
  };
  const openEdit = (entry) => {
    setForm({
      id: entry.id,
      kind: entry.kind,
      title: entry.title,
      organisation: entry.organisation,
      startDate: toDay(entry.startDate),
      endDate: toDay(entry.endDate),
      description: entry.description,
      link: entry.link,
      videoUrl: entry.videoUrl || "",
      skills: (entry.skills || []).join(", "),
      visibility: entry.visibility || "PRIVATE",
      media: entry.media || [],
      wasVerified: entry.verification?.status !== "NONE",
    });
    setFormError("");
    setNotice("");
  };
  const field = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const { id, wasVerified, media = [], ...body } = form;
      body.mediaIds = media.map((asset) => asset.id);
      const response = await fetch(id ? `/api/portfolio/${id}` : "/api/portfolio", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "The entry could not be saved.");
      setForm(null);
      setNotice(id ? "Entry saved." : "Added to your portfolio.");
      await reload();
    } catch (reason) {
      setFormError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/portfolio/${removing.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "The entry could not be removed.");
      setNotice("Removed from your portfolio.");
      setRemoving(null);
      await reload();
    } catch (reason) {
      setError(reason.message);
      setRemoving(null);
    } finally {
      setBusy(false);
    }
  };

  const period = (entry) => {
    const start = formatMonthYear(entry.startDate, calendar);
    const end = formatMonthYear(entry.endDate, calendar);
    if (start && end && start !== end) return `${start} – ${end}`;
    return start || end;
  };

  const isTeacher = role === "TEACHER";

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-strong p-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold text-ink">
            <Sparkles className="text-brand-strong" aria-hidden /> {isTeacher ? "Professional portfolio" : "My Portfolio"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {isTeacher
              ? "Show the experience, skills and learning you want future schools to see. It stays yours for life."
              : "Add what you learn and achieve, in school and beyond. It stays yours for life."}
          </p>
        </div>
        {!form && <div className="flex flex-wrap gap-2"><a href="/portfolio/export" className="btn btn-secondary btn-sm inline-flex items-center gap-1.5">Export</a><button type="button" onClick={openNew} className="btn btn-primary btn-sm inline-flex items-center gap-1.5"><Plus aria-hidden size={16} /> Add to my portfolio</button></div>}
      </div>

      <div className="space-y-3 p-4">
        {error && <AlertBanner type="error" title="Portfolio" message={error} />}
        {notice && !form && (
          <p className="rounded-control bg-success-soft px-3 py-2 text-sm text-ink">{notice}</p>
        )}

        {form && (
          <form onSubmit={save} className="space-y-3 rounded-card border border-line-strong bg-surface-2 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="portfolio-kind" className="label">Type</label>
                <select id="portfolio-kind" className="input w-full" value={form.kind} onChange={field("kind")} disabled={busy}>
                  {KIND_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <Input label="Title" name="portfolio-title" value={form.title} onChange={field("title")} maxLength={120} required disabled={busy}
                placeholder="e.g. Python for beginners" />
              <Input label="Organisation (optional)" name="portfolio-organisation" value={form.organisation} onChange={field("organisation")}
                maxLength={120} disabled={busy} placeholder="Who ran it or gave it" />
              <Input label="Web link (optional)" name="portfolio-link" type="url" value={form.link} onChange={field("link")} maxLength={300}
                disabled={busy} placeholder="https://" />
              {(form.kind === "PROJECT" || form.kind === "EXPERIENCE") && (
                <>
                  <Input label="Video link (optional)" name="portfolio-video" type="url" value={form.videoUrl} onChange={field("videoUrl")} maxLength={300}
                    disabled={busy} placeholder="YouTube, Drive or another https:// link" />
                  <Input label="Skills used (optional)" name="portfolio-skills" value={form.skills} onChange={field("skills")} maxLength={300}
                    disabled={busy} placeholder="e.g. research, teamwork, Python" />
                </>
              )}
              <Input label="From (optional)" name="portfolio-start" type="date" value={form.startDate} onChange={field("startDate")} disabled={busy} />
              <Input label="To (optional)" name="portfolio-end" type="date" value={form.endDate} onChange={field("endDate")} disabled={busy} />
            </div>
            {form.id && (form.kind === "PROJECT" || form.kind === "EXPERIENCE") && (
              <div className="space-y-2">
                <div>
                  <p className="label">Project photos or evidence</p>
                  <p className="text-xs font-semibold text-muted">Add up to six images. They stay private unless this entry is public.</p>
                </div>
                {form.media?.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {form.media.map((asset) => (
                      <div key={asset.id} className="relative overflow-hidden rounded-control border border-line">
                        <img src={asset.url} alt="Portfolio evidence" className="h-24 w-full object-cover" />
                        <button type="button" onClick={() => setForm((current) => ({ ...current, media: current.media.filter((item) => item.id !== asset.id) }))} className="btn-icon btn-ghost absolute right-1 top-1 bg-surface/90" aria-label="Remove evidence image">×</button>
                      </div>
                    ))}
                  </div>
                )}
                {form.media?.length < 6 && (
                  <ImageUploadField
                    purpose="PORTFOLIO_IMAGE"
                    label="Add evidence image"
                    value={null}
                    onChange={(asset) => asset && setForm((current) => ({ ...current, media: [...(current.media || []), asset] }))}
                  />
                )}
              </div>
            )}
            <div>
              <label htmlFor="portfolio-description" className="label">What you did (optional)</label>
              <textarea id="portfolio-description" className="input w-full" rows={3} maxLength={1000} value={form.description}
                onChange={field("description")} disabled={busy} />
            </div>
            <div>
              <label htmlFor="portfolio-visibility" className="label">Who can see this?</label>
              <select id="portfolio-visibility" className="input w-full" value={form.visibility} onChange={field("visibility")} disabled={busy}>
                <option value="PRIVATE">Private — only me</option>
                <option value="PUBLIC">Public — on my public profile</option>
              </select>
              <p className="mt-1 text-xs font-semibold text-muted">
                {form.visibility === "PUBLIC"
                  ? "Anyone with your public profile link can see this entry."
                  : "Private entries never appear on your public profile."}
              </p>
            </div>
            {form.wasVerified && (
              <p className="text-xs font-semibold text-muted">
                Changing the type, title, organisation, dates, description or link removes the verification. You can ask again afterwards.
              </p>
            )}
            {formError && <p className="text-sm text-danger" role="alert">{formError}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
                {busy ? "Saving..." : form.id ? "Save entry" : "Add entry"}
              </button>
              <button type="button" disabled={busy} onClick={() => setForm(null)} className="btn btn-secondary btn-sm">Cancel</button>
            </div>
          </form>
        )}

        {!entries && !error && <p className="text-sm text-muted">Loading your portfolio…</p>}

        {entries?.length === 0 && !form && (
          <p className="rounded-card border border-dashed border-line-strong p-4 text-sm font-semibold text-muted">
            Nothing here yet. Add a course you took, an award you won, a project you built or a skill you learned.
          </p>
        )}

        {entries?.length > 0 && (
          <ul className="divide-y divide-line rounded-card border border-line">
            {entries.map((entry) => (
              <li key={entry.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge badge-brand text-xs">{KIND_LABEL[entry.kind] || "Other"}</span>
                      <span className={`badge text-xs ${entry.visibility === "PUBLIC" ? "badge-success" : "badge-neutral"}`}>
                        {entry.visibility === "PUBLIC" ? <Globe2 aria-hidden size={12} /> : <LockKeyhole aria-hidden size={12} />}
                        {entry.visibility === "PUBLIC" ? "Public" : "Private"}
                      </span>
                      <TrustBadge entry={entry} />
                    </div>
                    <p className="mt-1.5 font-semibold text-ink">{entry.title}</p>
                    <p className="text-sm text-muted">{[entry.organisation, period(entry)].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button type="button" onClick={() => openEdit(entry)} className="btn btn-ghost btn-sm" aria-label={`Edit ${entry.title}`}>
                      <Pencil aria-hidden size={16} />
                    </button>
                    <button type="button" onClick={() => setRemoving(entry)} className="btn btn-ghost btn-sm" aria-label={`Remove ${entry.title}`}>
                      <Trash2 aria-hidden size={16} />
                    </button>
                  </div>
                </div>
                {entry.description && <p className="mt-2 whitespace-pre-line text-sm text-body">{entry.description}</p>}
                {entry.link && (
                  <a href={entry.link} target="_blank" rel="noopener noreferrer nofollow"
                    className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-strong">
                    <ExternalLink aria-hidden size={14} /> Open link
                  </a>
                )}
                <PortfolioVerification entry={entry} role={role} onChanged={reload} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this entry?"
        message={removing ? `"${removing.title}" will be removed from your portfolio.` : ""}
        confirmLabel="Remove"
        busy={busy}
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      />
    </section>
  );
}
