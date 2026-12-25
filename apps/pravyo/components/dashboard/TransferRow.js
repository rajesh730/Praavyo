"use client";

import { X } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import DatedRow, { MENU_ROOM } from "@/components/shared/DatedRow";

const ENDED = {
  COMPLETED: { label: "Completed", tone: "badge-success" },
  APPROVED: { label: "Completed", tone: "badge-success" },
  REJECTED: { label: "Rejected", tone: "badge-danger" },
  CANCELLED: { label: "Cancelled", tone: "badge-neutral" },
};

const schoolName = (school) => school?.schoolName || school?.name || "";

/** The three parts of the screen. "Past" is finished either way. */
export const transferTabs = ({ action, progress, history }) => [
  { key: "action", label: "Needs action", count: action.length },
  { key: "progress", label: "In progress", count: progress.length },
  { key: "history", label: "Past", count: history.length },
];

/**
 * One transfer in words. `kind`: "release" (a family wants to leave, we
 * approve), "admission" (a child wants to join, we admit), "released" (under
 * way) or "history" (over).
 */
export function transferRow(transfer, kind, mySchoolId) {
  const { student } = transfer;
  const leaving = kind === "release" || kind === "released" || String(transfer.fromSchool?._id || transfer.fromSchool || "") === String(mySchoolId || "");
  // The number is live from the record, or the copy kept with the transfer.
  const iemis = student?.iemisNumber || transfer.studentIemisNumber || "";
  // A move to a school outside Praavyo has only the name that was written down.
  const outside = !transfer.toSchool && transfer.externalSchool?.name;
  const other = leaving
    ? schoolName(transfer.toSchool) || (outside ? `${outside}, not on Praavyo` : "")
    : schoolName(transfer.fromSchool) || transfer.fromSchoolNameSnapshot || "another school";
  return {
    id: String(transfer._id),
    kind,
    transfer,
    name: student?.name || transfer.studentNameSnapshot || "Student",
    iemis,
    detail: [student?.grade, student?.rollNumber && `Roll ${student.rollNumber}`, iemis && `IEMIS ${iemis}`].filter(Boolean).join("\u00a0· "),
    direction: leaving ? "LEAVING" : "JOINING",
    other,
    move: leaving ? (other ? `Leaving for ${other}` : "Leaving, no school chosen yet") : `Joining from ${other}`,
    askedBy: transfer.requestedByParent?.name ? `Asked by ${transfer.requestedByParent.name}, parent` : transfer.requestedByStudent ? "Asked by the student" : "",
    code: transfer.transferCode || transfer.certificateNumber || "",
    waiting: kind !== "released" ? "" : transfer.status === "PENDING_ADMISSION" ? `Waiting for ${other || "the new school"}` : "The family is choosing a school",
    ended: kind === "history" ? ENDED[transfer.status] || { label: transfer.status, tone: "badge-neutral" } : null,
    reason: transfer.reason || "",
    decisionReason: kind === "history" ? transfer.decisionReason || "" : "",
    date: transfer.updatedAt || transfer.createdAt,
  };
}

/** Who moves where, and what the school can answer. */
export function TransferRow({ row, busy = false, onApprove, onAdmit, onReject, onCancel }) {
  const asks = row.kind === "release" || row.kind === "admission";
  const small = [row.askedBy, row.code && `Code ${row.code}`].filter(Boolean).join("\u00a0· ");
  return (
    <DatedRow
      date={row.date}
      tone={row.kind === "history" ? "muted" : "brand"}
      menu={row.kind === "released" && (
        <OptionsMenu label={`Options for ${row.name}`} title={row.name} disabled={busy} options={[{ label: "Cancel transfer", icon: X, onSelect: onCancel, danger: true }]} />
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-56 text-sm">
          <p className={`break-words text-base font-semibold text-ink ${row.kind === "released" ? MENU_ROOM : ""}`}>{row.name}</p>
          {row.detail && <p className="text-xs text-muted">{row.detail}</p>}
          <p className="mt-1 text-body">{row.move}</p>
          {row.waiting && <p className="font-medium text-warning">{row.waiting}</p>}
          {row.reason && <p className="break-words text-muted">“{row.reason}”</p>}
          {row.ended && (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
              <span className={`badge ${row.ended.tone}`}>{row.ended.label}</span>
              {row.decisionReason && <span className="break-words">{row.decisionReason}</span>}
            </p>
          )}
          {small && <p className="mt-1 text-xs text-muted">{small}</p>}
        </div>
        {asks && (
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={row.kind === "release" ? onApprove : onAdmit} className="btn btn-primary">{row.kind === "release" ? "Approve" : "Admit"}</button>
            <button type="button" disabled={busy} onClick={onReject} className="btn btn-secondary">Reject</button>
          </div>
        )}
      </div>
    </DatedRow>
  );
}
