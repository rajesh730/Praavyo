"use client";

import { Phone } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import PrintButton from "@/components/school/PrintButton";
import { relationshipLabel } from "@/components/school/GuardianCard";
import { sortGrades } from "@pravyo/core/gradeLevels";
import useShowMore from "@pravyo/ui/showMore";

const parents = (count) => `${count} parent${count === 1 ? "" : "s"}`;

/** The families to tell, by grade, so a class teacher can take their own part. */
export function followUpGroups(rows) {
  const byGrade = new Map();
  for (const row of rows) byGrade.set(row.grade || "No grade", [...(byGrade.get(row.grade || "No grade") || []), row]);
  const order = sortGrades([...byGrade.keys()]);
  return [...byGrade].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
}

/** Sending again rings every parent, not only those who have not read it. */
export function sendAgainQuestion({ guardians, opened }) {
  const everyone = guardians === 1 ? "1 parent gets" : `All ${parents(guardians)} get`;
  return {
    title: "Send this notice again?",
    message: `${everyone} the alert again${opened > 0 ? `, also the ${opened} who ${opened === 1 ? "has" : "have"} read it` : ""}.`,
    confirmLabel: "Send again",
    tone: "warning",
  };
}

/**
 * Who has read a notice, and the families the school has to tell by phone or
 * paper. Every number is counted from what parents really opened.
 */
export default function NoticeDelivery({ notice, metrics, followUp, busy = false, busyKey = "", onSend, onPaper }) {
  const { guardians, opened } = metrics;
  const share = guardians > 0 ? Math.round((opened / guardians) * 100) : 0;
  const answers = [
    notice.requiresAcknowledgement && metrics.acknowledged > 0 && `${metrics.acknowledged} confirmed`,
    notice.requiresConsent && metrics.consentYes > 0 && `${metrics.consentYes} said yes`,
    notice.requiresConsent && metrics.consentNo > 0 && `${metrics.consentNo} said no`,
    metrics.digitalUnread > 0 && `${metrics.digitalUnread} have the app but have not opened it`,
  ].filter(Boolean);
  const groups = followUpGroups(followUp);
  const [shown, more] = useShowMore(groups.flatMap(([, rows]) => rows));
  const onScreen = new Set(shown);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-40">
          <h1 className="text-lg font-semibold text-ink">{notice.title}</h1>
          <p className="text-sm text-muted">Sent <AppDate value={notice.publishedAt} />{notice.priority === "URGENT" && "\u00a0· Urgent"}</p>
        </div>
        {guardians > 0 && (
          <button type="button" onClick={onSend} disabled={busy} className="btn btn-secondary no-print">{busy ? "Sending…" : "Send again"}</button>
        )}
      </header>

      <section className="card no-print p-4">
        <p className="font-semibold text-ink">
          {guardians > 0 ? `${opened} of ${parents(guardians)} ${opened === 1 ? "has" : "have"} read it` : "No parent of these students is connected yet"}
        </p>
        {guardians > 0 && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-success" style={{ width: `${share}%` }} />
          </div>
        )}
        {answers.length > 0 && <p className="mt-2 text-sm text-muted">{answers.join("\u00a0· ")}</p>}
      </section>

      <section>
        <div className="mb-2 flex min-h-10 items-center justify-between gap-3">
          <h2 className="font-semibold text-ink">Tell by phone or paper</h2>
          {followUp.length > 0 && <PrintButton label="Print list" />}
        </div>
        {followUp.length === 0 ? (
          <p className="card px-4 py-5 text-sm text-muted">Nobody is left to tell by phone or paper.</p>
        ) : (
          <>
            <p className="no-print mb-3 text-sm text-muted">These parents do not use the app. “Paper given” does not count as read.</p>
            <div className="space-y-4">
              {groups.map(([grade, rows]) => (
                <div key={grade} className={rows.some((row) => onScreen.has(row)) ? "" : "hidden print:block"}>
                  <h3 className="mb-1.5 text-sm font-semibold text-ink">{grade} <span className="font-medium text-muted">{rows.length}</span></h3>
                  <ul className="list m-0 list-none p-0">
                    {rows.map((row) => (
                      <li key={row.receiptKey} className={`list-row ${onScreen.has(row) ? "" : "hidden print:flex"}`}>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-ink">{row.studentName}</span>
                          <span className="block text-sm text-muted">{[row.guardianName, relationshipLabel(row.relationshipType)].join(", ")}</span>
                          {row.phone && <a href={`tel:${row.phone}`} className="inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-brand-strong"><Phone aria-hidden className="h-4 w-4" /> {row.phone}</a>}
                        </span>
                        <button type="button" onClick={() => onPaper(row)} disabled={Boolean(busyKey)} className="btn btn-secondary btn-sm no-print shrink-0">
                          {busyKey === row.receiptKey ? "Saving…" : "Paper given"}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="no-print">{more}</div>
          </>
        )}
      </section>
    </div>
  );
}
