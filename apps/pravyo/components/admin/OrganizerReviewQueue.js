"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, CircleCheck, Presentation, Search, UserRound } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import EmptyState from "@/components/shared/EmptyState";
import AppDate from "@/components/common/AppDate";
import { describeAudience } from "@/lib/location/nepalLocations";

/**
 * Everything organisations sent for approval, longest waiting first. Schools
 * hear about an offer only when it is approved here; a rejected one goes back
 * to the organisation with the reason.
 */
const KIND = {
  EVENT: { label: "Event", icon: CalendarDays },
  TRAINING: { label: "Training", icon: Presentation },
  OPPORTUNITY: { label: "Opportunity", icon: Search },
  INTRODUCTION: { label: "Asks to meet a student", icon: UserRound },
};
const keyOf = (offer) => `${offer.kind}:${offer.id}`;

function facts(offer) {
  const introduction = offer.kind === "INTRODUCTION";
  const grades = offer.grades.length ? offer.grades.join(", ") : "every grade";
  return [
    introduction
      ? ["Student", `${offer.grades[0] || "Grade not set"} (name hidden)`]
      : ["For", offer.audience === "TEACHERS" ? "Teachers" : `Students, ${grades}`],
    introduction
      ? ["School", offer.schoolNames[0] || "Left school"]
      : ["Schools", offer.targeting?.reachType === "SELECTED_SCHOOLS" ? offer.schoolNames.join(", ") : describeAudience(offer.targeting || {})],
    offer.openToIndependents && ["Also open to", "Students without a school, from anywhere"],
    offer.talent && ["Talent", offer.talent],
    offer.date && ["Date", <AppDate key="date" value={offer.date} />],
    offer.duration && ["Length", offer.duration],
    offer.registrationDeadline && ["Register by", <AppDate key="deadline" value={offer.registrationDeadline} />],
    ["Contact", [offer.organizer.phone, offer.organizer.email].filter(Boolean).join(", ") || "Not given"],
  ].filter(Boolean);
}

export default function OrganizerReviewQueue() {
  const [state, setState] = useState({ loading: true, offers: [], error: "" });
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState("");
  const [rejecting, setRejecting] = useState("");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/organizer-reviews", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Please try again.");
      setState({ loading: false, offers: json.data?.reviews || [], error: "" });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message }));
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function decide(offer, decision) {
    setBusy(keyOf(offer));
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/organizer-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: offer.kind, id: offer.id, decision, reason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Please try again.");
      setFeedback({
        type: "success",
        title: decision === "APPROVE" ? "Approved" : "Sent back",
        message:
          decision !== "APPROVE"
            ? `${offer.organizer.name} was told why.`
            : offer.kind === "INTRODUCTION"
              ? "The request was passed on for the school and student to decide."
              : "The matching schools have been told and can join now.",
      });
      setRejecting("");
      setReason("");
    } catch (error) {
      setFeedback({ type: "error", title: "That did not work", message: error.message });
    } finally {
      await load();
      setBusy("");
    }
  }

  return (
    <section aria-labelledby="organizer-offers" className="space-y-3">
      <div>
        <h2 id="organizer-offers">From organisations {state.offers.length > 0 && <span className="badge badge-warning align-middle">{state.offers.length}</span>}</h2>
        <p className="mt-1 text-sm text-muted">Schools hear about these only after you approve.</p>
      </div>
      {feedback && <AlertBanner type={feedback.type} title={feedback.title} message={feedback.message} />}
      {state.error && <AlertBanner type="error" title="Offers could not be loaded" message={state.error} />}
      {state.loading ? (
        <div className="card space-y-2 p-4"><div className="skeleton h-4 w-1/3" /><div className="skeleton h-3 w-2/3" /></div>
      ) : state.offers.length === 0 ? (
        !state.error && <div className="card p-4"><EmptyState icon={CircleCheck} title="Nothing waiting" description="Events, trainings and opportunities from organisations appear here first." /></div>
      ) : (
        state.offers.map((offer) => {
          const kind = KIND[offer.kind];
          const key = keyOf(offer);
          const open = rejecting === key;
          return (
            <article key={key} className="card grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-6">
              <div className="min-w-0">
                <span className="badge badge-brand"><kind.icon aria-hidden /> {kind.label}</span>
                <h3 className="mt-1.5 break-words text-base">{offer.title}</h3>
                <p className="text-sm text-muted">{offer.organizer.name}, sent <AppDate value={offer.submittedAt} /></p>
                {offer.description && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{offer.description}</p>}
                <dl className="m-0 mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                  {facts(offer).map(([name, value]) => (
                    <div key={name} className="flex gap-2">
                      <dt className="w-24 shrink-0 text-muted">{name}</dt>
                      <dd className="m-0 min-w-0 break-words font-medium text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              {open ? (
                <div className="lg:w-72">
                  <label htmlFor={`reason-${offer.id}`} className="label">What should they correct?</label>
                  <textarea id={`reason-${offer.id}`} className="input w-full" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} autoFocus />
                  <div className="mt-2 flex gap-2">
                    <button type="button" disabled={Boolean(busy) || reason.trim().length < 3} onClick={() => decide(offer, "REJECT")} className="btn btn-danger flex-1">{busy === key ? "Sending..." : "Reject"}</button>
                    <button type="button" disabled={Boolean(busy)} onClick={() => setRejecting("")} className="btn btn-secondary">Back</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 lg:w-52 lg:flex-col">
                  <button type="button" disabled={Boolean(busy)} onClick={() => decide(offer, "APPROVE")} className="btn btn-primary max-lg:w-full">
                    {busy === key ? "Approving..." : offer.kind === "INTRODUCTION" ? "Approve" : "Approve and tell schools"}
                  </button>
                  <button type="button" disabled={Boolean(busy)} onClick={() => { setRejecting(key); setReason(""); }} className="btn btn-secondary max-lg:flex-1">Reject</button>
                </div>
              )}
            </article>
          );
        })
      )}
    </section>
  );
}
