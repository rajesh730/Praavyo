"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async event-result data loading. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleCheck, Download, Search, Undo2 } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { EventResultList } from "@/components/events/EventResultList";
import { resultRows } from "@/lib/events/resultRows";
import { downloadPdfFromPage } from "@pravyo/cas/lib/client/pdfDownload";

// Fewer results than this are found faster by looking than by searching.
const FEW = 10;

/** One line on what to do here, only when there is something to know. */
function guideFor({ readOnly, published, empty }) {
  if (published) return "";
  if (readOnly) return "The results are not published yet.";
  return empty ? "Mark who took part in Rounds first." : "Check the places, then publish. Everyone here gets a certificate.";
}

/** The results of one event: who came where, and their certificates. */
export default function EventResultsManager({ eventId, readOnly = false }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [newName, setNewName] = useState("");
  const [reopenOpen, setReopenOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishPublicly, setPublishPublicly] = useState(true);
  // Revoke or reissue one certificate: { certificate, action }.
  const [statusChange, setStatusChange] = useState(null);
  const [statusReason, setStatusReason] = useState("");

  const loadDetail = useCallback(async () => {
    if (!eventId) return;
    try {
      setLoading(true);
      setError("");
      const res = await fetch(`/api/events/${eventId}/results`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load results.");
      setDetail(data.data);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const rows = useMemo(() => resultRows(detail || {}), [detail]);
  const event = detail?.event || {};
  const isTeamEvent = String(event.participationFormat || "").toUpperCase() === "TEAM";
  const published = Boolean(event.resultsPublished);
  // Publishing only makes sense after the final round is finished and the
  // competition closed — that's when the workflow reaches RESULTS_DRAFT.
  const readyToPublish = String(event.eventWorkflowStatus || "").toUpperCase() === "RESULTS_DRAFT" && rows.length > 0;
  // Only platform events can expose results publicly (winners page, public
  // event page, student/school profiles) — the API ignores the flag otherwise.
  const isPlatformEvent = String(event.eventScope || "").toUpperCase() === "PLATFORM";
  const certificateIds = (detail?.results || []).filter((result) => result.certificateIssuedAt).map((result) => String(result._id));

  const term = search.trim().toLowerCase();
  const found = term ? rows.filter(({ name, school }) => `${name} ${school}`.toLowerCase().includes(term)) : rows;

  /** Sends one change; true when it was saved. */
  const send = async (url, method, body, done) => {
    try {
      setSaving(true);
      setError("");
      setMessage("");
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not save. Please try again.");
      setMessage(done || data.message || "Saved.");
      await loadDetail();
      return true;
    } catch (saveError) {
      setError(saveError.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = () => {
    setPublishOpen(false);
    return send(
      `/api/events/${eventId}/results`,
      "PUT",
      { resultsPublished: true, publishPublicly: isPlatformEvent && publishPublicly, confirmPublish: true },
      "The results are published and the certificates are given.",
    );
  };

  // Reopening always pulls the results back off the public pages.
  const reopen = () => {
    setReopenOpen(false);
    return send(
      `/api/events/${eventId}/results`,
      "PUT",
      { resultsPublished: false, publishPublicly: false, confirmPublish: false },
      "The results are open again. Correct them in Rounds, then publish again.",
    );
  };

  const changeCertificateStatus = async () => {
    const { certificate, action } = statusChange;
    if (await send(`/api/certificates/${certificate.id}/status`, "POST", { action, reason: statusReason })) setStatusChange(null);
  };

  const saveName = async () => {
    if (await send(`/api/events/${eventId}/results/${renaming.id}`, "PATCH", { action: "save", certificateRecipientName: newName })) setRenaming(null);
  };

  const downloadAll = async () => {
    setMessage(`Preparing ${certificateIds.length} certificate${certificateIds.length === 1 ? "" : "s"} as one PDF…`);
    try {
      await downloadPdfFromPage(`/certificates/bulk?${new URLSearchParams({ ids: certificateIds.join(",") })}`);
      setMessage("");
    } catch (downloadError) {
      setMessage("");
      setError(downloadError.message || "The PDF could not be made.");
    }
  };

  const notMarked = published || readOnly ? 0 : detail?.notMarkedCount || 0;
  const notMarkedText = notMarked
    ? `${notMarked} ${isTeamEvent ? (notMarked === 1 ? "team is" : "teams are") : notMarked === 1 ? "student is" : "students are"} not marked in Rounds, so they get no certificate.`
    : "";
  const guide = detail ? guideFor({ readOnly, published, empty: rows.length === 0 }) : "";
  const revoking = statusChange?.action === "revoke";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto">Results</h2>
        {!readOnly && !published && readyToPublish && (
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => {
              setPublishPublicly(isPlatformEvent ? detail.publishPublicly ?? true : false);
              setPublishOpen(true);
            }}
            className="btn btn-primary max-sm:w-full"
          >
            <CircleCheck aria-hidden /> Publish results
          </button>
        )}
        {certificateIds.length > 1 && (
          <button type="button" disabled={saving} onClick={downloadAll} className="btn btn-secondary btn-sm">
            <Download aria-hidden /> All certificates
          </button>
        )}
        {!readOnly && published && (
          <OptionsMenu
            label="More for the results"
            title="Results"
            disabled={saving || loading}
            options={[{ label: "Reopen to correct", icon: Undo2, onSelect: () => setReopenOpen(true) }]}
          />
        )}
      </div>

      {guide && <p className="text-sm text-muted">{guide}</p>}
      {notMarkedText && <p className="text-sm font-medium text-warning">{notMarkedText}</p>}
      {message && <p role="status" className="rounded-control bg-brand-soft px-3 py-2.5 text-sm font-medium text-brand-strong">{message}</p>}
      {error && <p role="alert" className="rounded-control bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger">{error}</p>}

      {rows.length > FEW && (
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" value={search} onChange={(change) => setSearch(change.target.value)} placeholder={isTeamEvent ? "Search team or school" : "Search student or school"} aria-label="Search" className="input w-full pl-10" />
        </div>
      )}

      {!detail && loading && <p className="py-6 text-center text-sm text-muted">Loading results…</p>}
      {rows.length > 0 && found.length === 0 && <p className="py-6 text-center text-sm text-muted">Nobody by that name.</p>}
      {found.length > 0 && (
        <EventResultList
          rows={found}
          canEdit={!readOnly}
          onEditName={(certificate) => {
            setRenaming(certificate);
            setNewName(certificate.name);
          }}
          onChangeStatus={(certificate, action) => {
            setStatusChange({ certificate, action });
            setStatusReason("");
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(renaming)}
        title="Name on the certificate"
        confirmLabel="Save"
        tone="info"
        busy={saving}
        confirmDisabled={!newName.trim()}
        onClose={() => setRenaming(null)}
        onConfirm={saveName}
      >
        <input aria-label="Name on the certificate" value={newName} onChange={(change) => setNewName(change.target.value)} className="input mt-3 w-full" />
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(statusChange)}
        title={revoking ? "Revoke this certificate?" : "Give this certificate a new code?"}
        message={
          revoking
            ? "It stops being valid at once. Anyone who checks its code sees that it was revoked, with your reason."
            : "The old code, and any printout of it, will show as replaced."
        }
        confirmLabel={revoking ? "Revoke certificate" : "Give a new code"}
        tone={revoking ? "danger" : "info"}
        busy={saving}
        confirmDisabled={statusReason.trim().length < 3}
        onClose={() => setStatusChange(null)}
        onConfirm={changeCertificateStatus}
      >
        <label className="mt-3 block">
          <span className="label">Reason</span>
          <input
            value={statusReason}
            onChange={(change) => setStatusReason(change.target.value)}
            maxLength={300}
            className="input w-full"
            placeholder={revoking ? "Given to the wrong student" : "Name spelling corrected"}
          />
        </label>
      </ConfirmDialog>

      <ConfirmDialog
        open={publishOpen}
        title="Publish the results?"
        message={`${notMarkedText ? `${notMarkedText} ` : ""}Everyone who took part gets a certificate, and is told about it.`}
        confirmLabel="Publish"
        tone="info"
        busy={saving}
        onClose={() => setPublishOpen(false)}
        onConfirm={publish}
      >
        {isPlatformEvent && (
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 text-sm text-ink">
            <input type="checkbox" checked={publishPublicly} onChange={(change) => setPublishPublicly(change.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
            <span><strong className="font-semibold">Show the winners publicly too</strong>, on the winners page, the event page and their profiles.</span>
          </label>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={reopenOpen}
        title="Reopen the results to correct them?"
        message="The certificates are taken back until you publish again. Correct the places in Rounds, then publish."
        confirmLabel="Reopen"
        tone="danger"
        busy={saving}
        onClose={() => setReopenOpen(false)}
        onConfirm={reopen}
      />
    </div>
  );
}
