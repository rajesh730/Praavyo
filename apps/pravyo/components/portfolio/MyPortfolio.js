"use client";
/* eslint-disable @next/next/no-img-element -- uploaded portfolio previews use runtime media URLs. */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Award, BookOpen, Ellipsis, ExternalLink, Hammer, Lightbulb, Pencil, PencilLine, Plus, Sparkles, Trash2, Trophy } from "lucide-react";
import Input from "@/components/ui/Input";
import PublicShareButton from "@/components/public/PublicShareButton";
import PrivacySwitch from "@/components/ui/PrivacySwitch";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ImageUploadField from "@/components/media/ImageUploadField";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatMonthYear } from "@/lib/shared/nepaliDate";
import { PORTFOLIO_KIND_LABELS, portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";
import { announcePortfolioChange, PORTFOLIO_CHANGED } from "@/lib/client/usePortfolioCertificates";
import CertificatePicker from "./CertificatePicker";
import PortfolioVerification from "./PortfolioVerification";

const KIND_OPTIONS = Object.entries(PORTFOLIO_KIND_LABELS);

// The four most common, as picture buttons; "Something else" shows the rest.
const MAIN_KINDS = [["AWARD", Trophy], ["COURSE", BookOpen], ["PROJECT", Hammer], ["SKILL", Lightbulb]];
const isMainKind = (kind) => MAIN_KINDS.some(([value]) => value === kind);
/** [title example, organisation label, extra fields] asked for each kind. */
const KIND_FORM = {
  AWARD: ["e.g. Best speaker", "Who gave it", ["startDate", "link"]],
  COMPETITION: ["e.g. District quiz, 2nd place", "Who ran it", ["startDate", "link"]],
  COURSE: ["e.g. Python for beginners", "Who taught it", ["startDate", "endDate", "link"]],
  PROJECT: ["e.g. Water filter model", "", ["startDate", "endDate", "link", "videoUrl", "skills"]],
  SKILL: ["e.g. Public speaking", "", ["link"]],
};
const OTHER_FORM = ["e.g. Library volunteer", "Where", ["startDate", "endDate", "link"]];
const EXPERIENCE_FORM = ["e.g. Office assistant", "Where", ["startDate", "endDate", "link", "videoUrl", "skills"]];

/** The fields to show: those the kind needs, and any that already hold something. */
export function portfolioFields(form) {
  const [example, organisationLabel, extra] = KIND_FORM[form.kind] || (form.kind === "EXPERIENCE" ? EXPERIENCE_FORM : OTHER_FORM);
  return {
    example,
    organisationLabel: organisationLabel || (form.organisation ? "Organisation" : ""),
    shows: (name) => extra.includes(name) || Boolean(form[name]),
    // One date is "When"; two are "From" and "To".
    period: extra.includes("endDate") || Boolean(form.endDate),
  };
}

const EMPTY_FORM = { kind: "", customKind: "", title: "", organisation: "", startDate: "", endDate: "", description: "", link: "", videoUrl: "", skills: "", media: [] };
const toDay = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

async function fetchEntries() {
  const response = await fetch("/api/portfolio", { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Your portfolio could not be loaded.");
  return payload.data;
}

/** The link to send to others, or the one thing still missing before there is one. */
export function SharePortfolio({ sharing, isTeacher = false }) {
  if (sharing.visibility !== "PUBLIC") return <p className="text-sm text-muted">Choose Everyone to get a link you can share.</p>;
  if (!sharing.profilePublic) {
    return (
      <p className="text-sm text-muted">
        Your profile is private, so nobody can see this yet. Make it public to get your link.
        {" "}<Link href={isTeacher ? "/teacher/journey/manage" : "/student/journey/manage"} className="font-semibold text-brand-strong">Manage profile</Link>
      </p>
    );
  }
  return <PublicShareButton href={`${sharing.publicPath}#portfolio`} title="My portfolio" label="Copy public link" className="btn btn-primary btn-sm inline-flex items-center gap-2" />;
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
  const [sharing, setSharing] = useState({ visibility: "PRIVATE", profilePublic: false, publicPath: "" });
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // null = closed; { id?, ...fields }
  const [adding, setAdding] = useState(""); // "" | "choose" | "certificates"
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [removing, setRemoving] = useState(null);

  const show = (data) => {
    setEntries(data.entries);
    setSharing({ visibility: data.visibility, profilePublic: data.profilePublic, publicPath: data.publicPath });
  };
  const reload = useCallback(
    () =>
      fetchEntries()
        .then((data) => {
          show(data);
          setError("");
        })
        .catch((reason) => setError(reason.message)),
    []
  );

  useEffect(() => {
    let live = true;
    fetchEntries()
      .then((data) => live && show(data))
      .catch((reason) => live && setError(reason.message));
    // A certificate added from the certificate list, or from the picker here.
    window.addEventListener(PORTFOLIO_CHANGED, reload);
    return () => {
      live = false;
      window.removeEventListener(PORTFOLIO_CHANGED, reload);
    };
  }, [reload]);

  const openNew = () => {
    setAdding("");
    setForm({ ...EMPTY_FORM });
    setFormError("");
    setNotice("");
  };
  const openEdit = (entry) => {
    setAdding("");
    setForm({
      id: entry.id,
      kind: entry.kind,
      customKind: entry.customKind || "",
      certificate: entry.certificate,
      title: entry.title,
      organisation: entry.organisation,
      startDate: toDay(entry.startDate),
      endDate: toDay(entry.endDate),
      description: entry.description,
      link: entry.link,
      videoUrl: entry.videoUrl || "",
      skills: (entry.skills || []).join(", "),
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
      const { id, wasVerified, certificate, media = [], ...body } = form;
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

  const share = async (visibility) => {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/portfolio", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visibility }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "This could not be saved.");
      await reload();
    } catch (reason) {
      setError(reason.message);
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
      announcePortfolioChange();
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
  const fields = form ? portfolioFields(form) : null;

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-strong p-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold text-ink">
            <Sparkles className="text-brand-strong" aria-hidden /> {isTeacher ? "Professional portfolio" : "My Portfolio"}
          </h2>
        </div>
        {!form && !adding && <div className="flex flex-wrap gap-2"><a href="/portfolio/export" className="btn btn-secondary btn-sm inline-flex items-center gap-1.5">Export</a><button type="button" onClick={() => { setAdding("choose"); setNotice(""); }} className="btn btn-primary btn-sm inline-flex items-center gap-1.5"><Plus aria-hidden size={16} /> Add to my portfolio</button></div>}
      </div>

      <div className="space-y-3 p-4">
        {error && <AlertBanner type="error" title="Portfolio" message={error} />}
        {notice && !form && (
          <p className="rounded-control bg-success-soft px-3 py-2 text-sm text-ink">{notice}</p>
        )}

        {entries?.length > 0 && !form && !adding && (
          <div className="space-y-2">
            <PrivacySwitch label="Who can see my portfolio?" value={sharing.visibility} publicLabel="Everyone" disabled={busy} onChange={share} />
            <SharePortfolio sharing={sharing} isTeacher={isTeacher} />
          </div>
        )}

        {adding === "choose" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {[["Choose from my certificates", "Earned on Praavyo", Award, () => setAdding("certificates")], ["Write my own", "Anything else you did", PencilLine, openNew]].map(([title, text, Icon, open]) => (
                <button key={title} type="button" onClick={open} className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 text-left transition-colors hover:border-brand hover:bg-brand-soft">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-strong"><Icon aria-hidden size={22} /></span>
                  <span><span className="block font-semibold text-ink">{title}</span><span className="block text-sm text-muted">{text}</span></span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setAdding("")} className="btn btn-secondary btn-sm">Cancel</button>
          </div>
        )}
        {adding === "certificates" && (
          <CertificatePicker onCancel={() => setAdding("")} onDone={() => { setAdding(""); setNotice("Added to your portfolio."); }} />
        )}

        {form && (
          <form onSubmit={save} className="space-y-3 rounded-card border border-line-strong bg-surface-2 p-4">
            {form.certificate ? <p className="font-semibold text-ink">{form.title}</p> : <div role="group" aria-label="What are you adding?" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[...MAIN_KINDS, ["OTHER", Ellipsis]].map(([value, Icon]) => {
                const on = value === "OTHER" ? Boolean(form.kind) && !isMainKind(form.kind) : form.kind === value;
                return (
                  <button key={value} type="button" aria-pressed={on} disabled={busy}
                    onClick={() => !on && setForm((current) => ({ ...current, kind: value }))}
                    className={`flex flex-col items-center gap-2 rounded-card border p-3 text-sm font-semibold transition-colors ${on ? "border-brand bg-brand-soft text-brand-strong" : "border-line bg-surface text-ink hover:bg-surface-2"}`}>
                    <Icon aria-hidden size={24} /> {value === "OTHER" ? "Something else" : PORTFOLIO_KIND_LABELS[value]}
                  </button>
                );
              })}
            </div>}
            {form.kind && (
            <>
            {!form.certificate && (
            <>
            {!isMainKind(form.kind) && (
              <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="portfolio-kind" className="label">What kind?</label>
                <select id="portfolio-kind" className="input w-full" value={form.kind} onChange={field("kind")} disabled={busy}>
                  {KIND_OPTIONS.filter(([value]) => !isMainKind(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              {form.kind === "OTHER" && (
                <Input label="Write what it is" name="portfolio-custom-kind" value={form.customKind} onChange={field("customKind")} maxLength={40} required disabled={busy} placeholder="e.g. Scout camp" />
              )}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Title" name="portfolio-title" value={form.title} onChange={field("title")} maxLength={120} required disabled={busy}
                placeholder={fields.example} />
              {fields.organisationLabel && <Input label={`${fields.organisationLabel} (optional)`} name="portfolio-organisation" value={form.organisation} onChange={field("organisation")}
                maxLength={120} disabled={busy} />}
              {fields.shows("startDate") && <Input label={fields.period ? "From (optional)" : "When (optional)"} name="portfolio-start" type="date" value={form.startDate} onChange={field("startDate")} disabled={busy} />}
              {fields.shows("endDate") && <Input label="To (optional)" name="portfolio-end" type="date" value={form.endDate} onChange={field("endDate")} disabled={busy} />}
              {fields.shows("link") && <Input label="Web link (optional)" name="portfolio-link" type="url" value={form.link} onChange={field("link")} maxLength={300}
                disabled={busy} placeholder="https://" />}
              {fields.shows("videoUrl") && <Input label="Video link (optional)" name="portfolio-video" type="url" value={form.videoUrl} onChange={field("videoUrl")} maxLength={300}
                disabled={busy} placeholder="https://" />}
              {fields.shows("skills") && <Input label="Skills used (optional)" name="portfolio-skills" value={form.skills} onChange={field("skills")} maxLength={300}
                disabled={busy} placeholder="e.g. research, teamwork" />}
            </div>
              <div className="space-y-2">
                <p className="label">Certificate or photos (optional)</p>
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
                    label="Add a photo"
                    hint=""
                    value={null}
                    onChange={(asset) => asset && setForm((current) => ({ ...current, media: [...(current.media || []), asset] }))}
                  />
                )}
              </div>
            </>
            )}
            <div>
              <label htmlFor="portfolio-description" className="label">What you did or learned (optional)</label>
              <textarea id="portfolio-description" className="input w-full" rows={3} maxLength={1000} value={form.description}
                onChange={field("description")} disabled={busy} />
            </div>
            {form.wasVerified && !form.certificate && (
              <p className="text-xs text-muted">
                Changing the type, title, organisation, dates, description or link removes the verification. You can ask again afterwards.
              </p>
            )}
            </>
            )}
            {formError && <p className="text-sm text-danger" role="alert">{formError}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={busy || !form.kind} className="btn btn-primary btn-sm">
                {busy ? "Saving..." : form.id ? "Save entry" : "Add entry"}
              </button>
              <button type="button" disabled={busy} onClick={() => setForm(null)} className="btn btn-secondary btn-sm">Cancel</button>
            </div>
          </form>
        )}

        {!entries && !error && <p className="text-sm text-muted">Loading your portfolio…</p>}

        {entries?.length === 0 && !form && !adding && (
          <p className="rounded-card border border-dashed border-line-strong p-4 text-sm text-muted">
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
                      <span className="badge badge-brand text-xs">{portfolioKindLabel(entry)}</span>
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
                {entry.media?.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{entry.media.map((asset) => <a key={asset.id} href={asset.url} target="_blank" rel="noreferrer"><img src={asset.url} alt={`${entry.title} photo`} loading="lazy" className="h-20 w-20 rounded-control border border-line object-cover" /></a>)}</div>}
                {entry.certificate && <a href={entry.certificate.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm mt-2">View certificate</a>}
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
        message={removing ? `"${removing.title}" will be removed from your portfolio.${removing.certificate ? " Your certificate stays." : ""}` : ""}
        confirmLabel="Remove"
        busy={busy}
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      />
    </section>
  );
}
