"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useMemo, useState } from "react";
import { Download, FileJson, FileText, Package } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import { downloadSheets } from "@pravyo/cas/lib/client/pdfDownload";

function labelKind(kind) { return String(kind || "OTHER").replaceAll("_", " ").toLowerCase().replace(/(^|\s)\S/g, (char) => char.toUpperCase()); }
function monthYear(value) { if (!value) return ""; const date = new Date(value); return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en", { month: "short", year: "numeric" }); }

export default function PortfolioExportPage() {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [mode, setMode] = useState("portfolio");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/portfolio/export", { cache: "no-store" }).then(async (response) => { const payload = await response.json().catch(() => ({})); if (!response.ok) throw new Error(payload.message || "Export data could not be loaded."); return payload.data?.export; }).then((next) => { setData(next); setSelected(new Set((next?.entries || []).map((entry) => entry.id))); }).catch((reason) => setError(reason.message));
  }, []);

  const visibleEntries = useMemo(() => (data?.entries || []).filter((entry) => selected.has(entry.id)), [data, selected]);
  const exportUrl = (format) => `/api/portfolio/export?format=${format}${[...selected].map((id) => `&entry=${encodeURIComponent(id)}`).join("")}`;

  const downloadJson = async () => {
    setBusy(true); setError("");
    try { const response = await fetch(exportUrl("json")); const payload = await readJson(response); const blob = new Blob([JSON.stringify(payload.data.export, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "praavyo-portfolio.json"; link.click(); URL.revokeObjectURL(url); } catch (reason) { setError(reason.message); } finally { setBusy(false); }
  };
  const downloadZip = () => { window.location.href = exportUrl("zip"); };
  const downloadPdf = async () => { setBusy(true); setError(""); try { await downloadSheets([document.querySelector("#portfolio-export-sheet")], `${data.profile.name}-${mode === "cv" ? "cv" : "portfolio"}.pdf`); } catch (reason) { setError(reason.message); } finally { setBusy(false); } };

  if (error && !data) return <DashboardLayout><AlertBanner type="error" title="Export unavailable" message={error} /></DashboardLayout>;
  if (!data) return <DashboardLayout><LoadingState title="Preparing your export" message="Collecting your private portfolio records." /></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-4">
        <PageHeader icon={FileText} eyebrow="Portfolio" title="Export my portfolio" description="Choose the entries for this application. Trust labels stay visible in every export." />
        {error && <AlertBanner type="error" title="Export" message={error} />}
        <section className="card p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-ink">Choose format</h2><p className="mt-1 text-sm text-muted">PDF is formatted for sharing; JSON and ZIP keep your structured record.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setMode("portfolio")} className={`btn btn-sm ${mode === "portfolio" ? "btn-primary" : "btn-secondary"}`}>Portfolio PDF</button><button type="button" onClick={() => setMode("cv")} className={`btn btn-sm ${mode === "cv" ? "btn-primary" : "btn-secondary"}`}>CV PDF</button></div></div><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={downloadPdf} disabled={busy} className="btn btn-primary btn-sm inline-flex items-center gap-1.5"><Download size={15} /> {busy ? "Preparing..." : "Download PDF"}</button><button type="button" onClick={downloadJson} disabled={busy} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><FileJson size={15} /> JSON</button><button type="button" onClick={downloadZip} disabled={busy} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Package size={15} /> ZIP bundle</button></div></section>
        <section className="card p-4"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-ink">Entries in this export</h2><button type="button" onClick={() => setSelected(selected.size === data.entries.length ? new Set() : new Set(data.entries.map((entry) => entry.id)))} className="btn btn-ghost btn-sm">{selected.size === data.entries.length ? "Clear all" : "Select all"}</button></div><div className="mt-3 divide-y divide-line">{data.entries.map((entry) => <label key={entry.id} className="flex cursor-pointer items-start gap-3 py-3"><input type="checkbox" checked={selected.has(entry.id)} onChange={() => setSelected((current) => { const next = new Set(current); if (next.has(entry.id)) next.delete(entry.id); else next.add(entry.id); return next; })} className="mt-1 h-4 w-4" /><span><span className="block font-semibold text-ink">{entry.title}</span><span className="text-sm text-muted">{[labelKind(entry.kind), entry.organisation, entry.trust].filter(Boolean).join(" · ")}</span></span></label>)}</div></section>
        <section id="portfolio-export-sheet" className="card space-y-5 bg-white p-8 text-ink shadow-card"><div className="border-b border-line pb-4"><p className="text-xs font-semibold text-muted">Praavyo {mode === "cv" ? "CV" : "Portfolio"}</p><h2 className="mt-1 text-3xl font-semibold">{data.profile.name}</h2>{data.profile.subject && <p className="mt-1 text-sm text-muted">{data.profile.subject}</p>}{data.profile.qualification && <p className="text-sm text-muted">{data.profile.qualification}</p>}</div>{data.schools.length > 0 && <div><h3 className="text-lg font-semibold">Experience and school history</h3><div className="mt-2 space-y-2">{data.schools.map((school, index) => <div key={`${school.school}-${index}`} className="text-sm"><strong>{school.school}</strong><span className="text-muted"> — {[school.designation, school.employmentType, school.grade, school.academicYear, monthYear(school.joinedAt)].filter(Boolean).join(" · ")}</span></div>)}</div></div>}{data.certificates.length > 0 && <div><h3 className="text-lg font-semibold">Training certificates</h3><div className="mt-2 space-y-1 text-sm">{data.certificates.map((certificate) => <div key={`${certificate.title}-${certificate.code}`}><strong>{certificate.title}</strong><span className="text-muted"> — {[certificate.school, certificate.duration, monthYear(certificate.trainedOn)].filter(Boolean).join(" · ")}</span></div>)}</div></div>}<div><h3 className="text-lg font-semibold">Selected portfolio entries</h3>{visibleEntries.length === 0 ? <p className="mt-2 text-sm text-muted">No entries selected.</p> : <div className="mt-2 space-y-3">{visibleEntries.map((entry) => <div key={entry.id} className="border-l-2 border-brand pl-3"><p className="font-semibold">{entry.title}</p><p className="text-sm text-muted">{[labelKind(entry.kind), entry.organisation, monthYear(entry.startDate), entry.trust].filter(Boolean).join(" · ")}</p>{entry.description && <p className="mt-1 whitespace-pre-line text-sm">{entry.description}</p>}{entry.skills.length > 0 && <p className="mt-1 text-xs text-muted">Skills: {entry.skills.join(", ")}</p>}</div>)}</div>}</div><p className="border-t border-line pt-3 text-xs text-muted">Generated from Praavyo. Self-added and verified entries are labelled honestly.</p></section>
      </div>
    </DashboardLayout>
  );
}
