"use client";

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import ListTabs from "@pravyo/ui/listTabs";
import useShowMore from "@pravyo/ui/showMore";
import { askConfirm } from "@pravyo/ui/dialogs";
import { ArrowLeftRight } from "lucide-react";
import { TransferRow, transferRow, transferTabs } from "@/components/dashboard/TransferRow";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";

// Fewer than this are found faster by looking than by searching.
const FEW = 8;
const NOTHING = { action: "Nothing waiting for you", progress: "No transfers in progress", history: "No past transfers" };

/**
 * The school's student transfers, in one list.
 *
 *   Needs action — a family asked to take a child away (approve release), or
 *                  a released child wants to join (admit with grade + roll)
 *   In progress  — released by us; the family is choosing / the new school
 *                  is deciding. We can still cancel.
 *   Past         — finished either way (completed, rejected, cancelled)
 *
 * Transfers are requested by the parent in the parent app. Admitting and
 * rejecting open a small dialog; everything else is one click.
 */

export default function StudentTransferPanel({ grades = [], onChanged, schoolId = "" }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [view, setView] = useRememberedState("transfers:view", "action");
  const [direction, setDirection] = useRememberedState("transfers:direction", "");
  const [query, setQuery] = useRememberedState("transfers:query", "");
  const [admitting, setAdmitting] = useState(null);
  const [rejecting, setRejecting] = useState(null);

  useEffect(() => {
    let live = true;
    fetch("/api/students/transfer", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.message || "Could not load transfers");
        if (live) setData(json.data || {});
      })
      .catch((error) => live && setFeedback({ type: "error", title: "Transfers", message: error.message }))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const groups = useMemo(() => {
    const d = data || {};
    const rowsOf = (list, kind) => (list || []).map((transfer) => transferRow(transfer, kind, schoolId));
    return {
      action: [...rowsOf(d.releaseRequests, "release"), ...rowsOf(d.admissionRequests, "admission")],
      progress: rowsOf(d.releasedTransfers, "released"),
      history: rowsOf(d.history, "history"),
    };
  }, [data, schoolId]);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (groups[view] || []).filter(
      (row) =>
        (!direction || row.direction === direction) &&
        (!term
          || row.name.toLowerCase().split(/\s+/).some((word) => word.startsWith(term))
          || row.iemis.toLowerCase().startsWith(term.replace(/\s+/g, "")))
    );
  }, [groups, view, direction, query]);
  const [shown, more] = useShowMore(rows);
  const searching = Boolean(query || direction);

  const act = async (row, action, body = {}) => {
    setBusyId(row.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/students/transfer/${row.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...body }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Action failed");
      setFeedback({ type: "success", title: "Transfer updated", message: json.message });
      reload();
      onChanged?.();
      return true;
    } catch (error) {
      setFeedback({ type: "error", title: "Action failed", message: error.message });
      return false;
    } finally {
      setBusyId("");
    }
  };

  const cancel = async (row) => {
    const sure = await askConfirm({
      title: `Cancel the transfer of ${row.name}?`,
      message: "The transfer code stops working. The family would have to ask again.",
      confirmLabel: "Cancel transfer",
      cancelLabel: "Keep it",
    });
    if (sure) act(row, "cancel");
  };

  return (
    <div className="space-y-4">
      {/* The tabs above already name the screen. */}
      <h1 className="sr-only">Transfers</h1>
      {feedback && <AlertBanner type={feedback.type} title={feedback.title} message={feedback.message} />}

      <ListTabs label="Transfers" tabs={transferTabs(groups)} active={view} onChange={setView} />
      {(searching || groups[view]?.length > FEW) && (
        <ListSearch
          label="Search name or IEMIS"
          search={query}
          onSearch={setQuery}
          onClear={() => { setQuery(""); setDirection(""); }}
          selects={[{ name: "Leaving and joining", value: direction, onChange: setDirection, options: [["LEAVING", "Leaving us"], ["JOINING", "Joining us"]] }]}
        />
      )}

      {loading ? (
        <LoadingState title="Loading transfers" />
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ArrowLeftRight}
            title={searching ? "No transfers match" : NOTHING[view]}
            description={searching ? "" : "Parents ask for a transfer in their app. For a school that is not on Praavyo, use Transfer out in the student's options."}
          />
        </div>
      ) : (
        <div>
          <ul className="list m-0 list-none divide-y divide-line p-0">
            {shown.map((row) => (
              <TransferRow
                key={row.id}
                row={row}
                busy={busyId === row.id}
                onApprove={() => act(row, "approve_release")}
                onAdmit={() => setAdmitting(row)}
                onReject={() => setRejecting({ row, action: row.kind === "release" ? "reject_release" : "reject_admission" })}
                onCancel={() => cancel(row)}
              />
            ))}
          </ul>
          {more}
        </div>
      )}

      {admitting && (
        <AdmitDialog
          row={admitting}
          grades={grades}
          busy={busyId === admitting.id}
          onClose={() => setAdmitting(null)}
          onAdmit={async (toGrade, toRollNumber) => {
            if (await act(admitting, "approve_admission", { toGrade, toRollNumber })) setAdmitting(null);
          }}
        />
      )}

      {rejecting && (
        <RejectDialog
          row={rejecting.row}
          leaving={rejecting.action === "reject_release"}
          busy={busyId === rejecting.row.id}
          onClose={() => setRejecting(null)}
          onReject={async (reason) => {
            if (await act(rejecting.row, rejecting.action, { reason })) setRejecting(null);
          }}
        />
      )}
    </div>
  );
}

/** Admit a joining student: choose the grade; the next free roll is filled in. */
function AdmitDialog({ row, grades, busy, onClose, onAdmit }) {
  const [grade, setGrade] = useState(row.transfer.student?.grade || "");
  const [roll, setRoll] = useState("");
  const [info, setInfo] = useState({ grade: "", suggested: "", taken: [] });

  useEffect(() => {
    if (!grade) return undefined;
    let live = true;
    fetch(`/api/students/transfer/roll-suggestion?grade=${encodeURIComponent(grade)}`, { cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : null))
      .then((json) => {
        if (!live || !json) return;
        const suggested = json.data?.suggestedRollNumber || "";
        setInfo({ grade, suggested, taken: json.data?.takenRollNumbers || [] });
        setRoll((current) => current || suggested);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [grade]);

  const trimmed = String(roll).trim();
  const taken = Boolean(trimmed && info.grade === grade && info.taken.includes(trimmed));

  return (
    <Modal
      title={`Admit ${row.name}`}
      about={`Joining from ${row.other}.`}
      size="sm"
      onClose={onClose}
      footer={(
        <button type="button" disabled={busy || !grade || !trimmed || taken} onClick={() => onAdmit(grade, trimmed)} className="btn btn-primary">
          {busy ? "Admitting…" : "Admit student"}
        </button>
      )}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold text-ink">Grade</span>
          {grades.length > 0 ? (
            <select className="input mt-1 w-full" value={grade} onChange={(e) => { setGrade(e.target.value); setRoll(""); }}>
              <option value="">Choose a grade</option>
              {grades.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          ) : (
            <input className="input mt-1 w-full" value={grade} onChange={(e) => { setGrade(e.target.value); setRoll(""); }} placeholder="Grade" />
          )}
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-ink">Roll number</span>
          <input className={`input mt-1 w-full ${taken ? "input-invalid" : ""}`} value={roll} onChange={(e) => setRoll(e.target.value)} placeholder="Roll number" />
        </label>
      </div>
      {grade && info.grade === grade && (
        <p className={`mt-3 text-sm ${taken ? "font-semibold text-danger" : "text-muted"}`}>
          {taken ? `Roll ${trimmed} is already used in ${grade}. ` : info.suggested ? `Next free roll in ${grade}: ` : ""}
          {info.suggested && (
            <button type="button" onClick={() => setRoll(info.suggested)} className="font-semibold text-brand underline">
              {taken ? `Use ${info.suggested}` : info.suggested}
            </button>
          )}
        </p>
      )}
    </Modal>
  );
}

function RejectDialog({ row, leaving, busy, onClose, onReject }) {
  const [reason, setReason] = useState("");
  return (
    <Modal
      title={leaving ? `Reject the transfer of ${row.name}?` : `Reject the admission of ${row.name}?`}
      about={leaving ? "The child stays at your school." : "The family can then choose another school."}
      size="sm"
      keepOpen={Boolean(reason.trim())}
      onClose={onClose}
      footer={<button type="button" disabled={busy} onClick={() => onReject(reason.trim())} className="btn btn-danger">{busy ? "Rejecting…" : "Reject"}</button>}
    >
      <label className="block">
        <span className="label">Reason <span className="font-normal text-muted">(the family sees it)</span></span>
        <textarea className="input min-h-24 w-full" value={reason} maxLength={300} autoFocus onChange={(e) => setReason(e.target.value)}
          placeholder={leaving ? "e.g. Please clear the pending fees first." : "e.g. No seats left in this grade."} />
      </label>
    </Modal>
  );
}
