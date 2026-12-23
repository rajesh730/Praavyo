"use client";

import { useEffect, useState } from "react";
import { Copy, Link2, ShieldCheck, X } from "lucide-react";
import { showMessage } from "@pravyo/ui/dialogs";
import { CardHeading } from "./ui";

export default function TeacherRecordShareCard({ schools = [] }) {
  const [shares, setShares] = useState(null);
  const [schoolId, setSchoolId] = useState("");
  const [newLink, setNewLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = async () => {
    const response = await fetch("/api/teacher/record-shares", { cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Shares could not be loaded.");
    setShares(payload.data?.shares || []);
  };

  useEffect(() => {
    let live = true;
    fetch("/api/teacher/record-shares", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || "Shares could not be loaded.");
        if (live) setShares(payload.data?.shares || []);
      })
      .catch((reason) => live && setMessage(reason.message));
    return () => { live = false; };
  }, []);

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setNewLink("");
    try {
      const response = await fetch("/api/teacher/record-shares", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schoolId }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Share link could not be created.");
      setNewLink(`${window.location.origin}${payload.data.share.href}`);
      setSchoolId("");
      await load();
    } catch (reason) {
      setMessage(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/teacher/record-shares/${id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Share link could not be revoked.");
      await load();
    } catch (reason) {
      setMessage(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!newLink) return;
    try { await navigator.clipboard.writeText(newLink); setMessage("Private school share link copied."); } catch { await showMessage({ title: "Copy this private school share link", value: newLink }); }
  };

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line-strong p-4">
        <CardHeading icon={ShieldCheck} title="Share my record with a school" description="Create a private, 30-day link for one named school. You can revoke it at any time." />
      </div>
      <div className="space-y-3 p-4">
        <form onSubmit={create} className="flex flex-col gap-2 sm:flex-row">
          <select className="input min-w-0 flex-1" value={schoolId} onChange={(event) => setSchoolId(event.target.value)} required disabled={busy || !schools.length} aria-label="School to share with">
            <option value="">Choose a school</option>
            {schools.map((school) => <option key={school.schoolId || school.id} value={school.schoolId || school.id}>{school.schoolName}</option>)}
          </select>
          <button type="submit" disabled={busy || !schoolId} className="btn btn-primary btn-sm inline-flex items-center justify-center gap-1.5"><Link2 aria-hidden size={15} /> {busy ? "Creating..." : "Create private link"}</button>
        </form>
        {!schools.length && <p className="text-sm text-muted">A school membership is needed before you can create a named-school share.</p>}
        <p className="text-xs font-semibold leading-5 text-muted">The school sees your Praavyo teaching history, training certificates and experiences verified by a school. It does not see your email, phone or private portfolio entries.</p>
        {newLink && <div className="rounded-control border border-success-line bg-success-soft p-3"><p className="text-sm font-semibold text-ink">Link created. Copy it now; the full link is shown only once.</p><div className="mt-2 flex flex-wrap gap-2"><code className="min-w-0 flex-1 break-all rounded-control bg-surface px-2 py-1 text-xs text-ink">{newLink}</code><button type="button" onClick={copy} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Copy aria-hidden size={14} /> Copy</button></div></div>}
        {message && <p className="text-sm text-danger" role="alert">{message}</p>}
        {shares?.length > 0 && <div className="space-y-2 border-t border-line pt-3"><p className="text-xs font-semibold text-muted">Your share links</p>{shares.map((share) => <div key={share.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line p-2.5 text-sm"><span className="min-w-0"><strong className="text-ink">{share.schoolName}</strong><span className="ml-2 text-xs text-muted">{share.active ? "Active for 30 days" : share.revokedAt ? "Revoked" : "Expired"}</span></span>{share.active && <button type="button" onClick={() => revoke(share.id)} disabled={busy} className="btn btn-ghost btn-sm inline-flex items-center gap-1.5 text-danger"><X aria-hidden size={14} /> Revoke</button>}</div>)}</div>}
      </div>
    </section>
  );
}
