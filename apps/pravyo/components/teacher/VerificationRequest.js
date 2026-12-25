import { ExternalLink } from "lucide-react";
import { formatMonthYear } from "@/lib/shared/nepaliDate";
import { portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";
import AppDate from "@/components/common/AppDate";

/** One portfolio entry a student asked this teacher to verify. */
export default function VerificationRequest({ request, calendar, busy = false, onVerify, onDecline }) {
  const start = formatMonthYear(request.startDate, calendar);
  const end = formatMonthYear(request.endDate, calendar);
  const period = start && end && start !== end ? `${start} – ${end}` : start || end;
  const from = [request.studentName, request.studentGrade, request.schoolName].filter(Boolean).join("\u00a0· ");

  return (
    <li className="card p-4">
      <p className="font-semibold text-ink [overflow-wrap:anywhere]">{request.title}</p>
      <p className="text-sm text-muted">{[portfolioKindLabel(request), request.organisation, period].filter(Boolean).join("\u00a0· ")}</p>
      {request.description && <p className="mt-2 whitespace-pre-line text-sm text-body [overflow-wrap:anywhere]">{request.description}</p>}
      {request.link && (
        <a href={request.link} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-strong">
          <ExternalLink aria-hidden size={16} /> Open link
        </a>
      )}
      <p className="mt-2 text-sm text-body">{from}{request.requestedAt && <span className="text-muted">, asked <AppDate value={request.requestedAt} /></span>}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onVerify} disabled={busy} className="btn btn-primary max-sm:flex-1">Verify</button>
        <button type="button" onClick={onDecline} disabled={busy} className="btn btn-secondary max-sm:flex-1">Decline</button>
      </div>
    </li>
  );
}
