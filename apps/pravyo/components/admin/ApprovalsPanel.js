"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, CircleCheck, Phone, Presentation, Search, UserRound } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import { useNotification } from "@/components/notifications/NotificationSystem";
import { EmailLink, PhoneLink, WebLink } from "@/components/shared/ContactLink";
import EmptyState from "@/components/shared/EmptyState";
import FactList from "@/components/shared/FactList";
import AlertBanner from "@/components/ui/AlertBanner";
import { SCHOOLS } from "@/lib/admin/accounts";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { sendJson } from "@/lib/client/sendJson";
import { describeAudience } from "@/lib/location/nepalLocations";
import useAccountActions from "./useAccountActions";

const OFFERS = "/api/admin/organizer-reviews";
const KIND = {
  EVENT: { label: "Event", icon: CalendarDays },
  TRAINING: { label: "Training", icon: Presentation },
  OPPORTUNITY: { label: "Opportunity", icon: Search },
  INTRODUCTION: { label: "Asks to meet a student", icon: UserRound },
};
const keyOf = (offer) => `${offer.kind}:${offer.id}`;

function offerFacts(offer) {
  const introduction = offer.kind === "INTRODUCTION";
  const { phone, email } = offer.organizer;
  return [
    introduction
      ? ["Student", `${offer.grades[0] || "Grade not set"} (name hidden)`]
      : ["For", offer.audience === "TEACHERS" ? "Teachers" : `Students, ${gradeRangeText(offer.grades) || "every grade"}`],
    introduction
      ? ["School", offer.schoolNames[0] || "Left school"]
      : ["Schools", offer.targeting?.reachType === "SELECTED_SCHOOLS" ? offer.schoolNames.join(", ") : describeAudience(offer.targeting || {})],
    offer.openToIndependents && ["Also open to", "Students without a school, from anywhere"],
    ["Talent", offer.talent],
    offer.date && ["Date", <AppDate key="date" value={offer.date} />],
    ["Length", offer.duration],
    offer.registrationDeadline && ["Register by", <AppDate key="deadline" value={offer.registrationDeadline} />],
    ["Phone", phone && <PhoneLink phone={phone} />],
    ["Email", email && <EmailLink email={email} />],
  ];
}

function Waiting({ title, count, children }) {
  return (
    <section className="space-y-3">
      <h2>{title} <span className="badge badge-warning align-middle">{count}</span></h2>
      {children}
    </section>
  );
}

/** A school that asks to join. Without a phone number it cannot be approved, so that is asked for first. */
function SchoolRequest({ school, onAsk, onAddPhone }) {
  const { name, person, phone, email, place } = SCHOOLS.read(school);
  return (
    <article className="card p-4">
      <h3 className="break-words text-base">{name}</h3>
      <p className="text-sm text-muted">{place && `${place}, `}sent <AppDate value={school.createdAt} /></p>
      <FactList
        className="mt-3"
        facts={[
          ["Principal", person],
          ["Phone", phone ? <PhoneLink phone={phone} /> : <span className="badge badge-danger">Missing</span>],
          ["Email", <EmailLink key="email" email={email} />],
          ["Website", school.website && <WebLink url={school.website} />],
          ["Address", school.schoolLocation],
          ["Since", school.establishedYear],
        ]}
      />
      <div className="mt-3 flex gap-2 max-sm:[&>.btn]:flex-1">
        {phone
          ? <button type="button" onClick={() => onAsk("APPROVE")} className="btn btn-primary">Approve</button>
          : <button type="button" onClick={onAddPhone} className="btn btn-primary"><Phone aria-hidden /> Add phone</button>}
        <button type="button" onClick={() => onAsk("REJECT")} className="btn btn-secondary">Reject</button>
      </div>
    </article>
  );
}

/** What an organisation sent. Schools hear about it only when it is approved here; rejected, it goes back with the reason. */
function Offer({ offer, busy, onDecide }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const { label, icon: Icon } = KIND[offer.kind];
  const working = busy === keyOf(offer);
  return (
    <article className="card p-4">
      <span className="badge badge-brand"><Icon aria-hidden /> {label}</span>
      <h3 className="mt-1.5 break-words text-base">{offer.title}</h3>
      <p className="text-sm text-muted">{offer.organizer.name}, sent <AppDate value={offer.submittedAt} /></p>
      {offer.description && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{offer.description}</p>}
      <FactList className="mt-3" facts={offerFacts(offer)} />
      {rejecting && (
        <label className="mt-3 block max-w-xl">
          <span className="label">What should they correct?</span>
          <textarea className="input w-full" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} autoFocus />
        </label>
      )}
      <div className="mt-3 flex gap-2 max-sm:[&>.btn]:flex-1">
        {rejecting ? (
          <>
            <button type="button" disabled={Boolean(busy) || reason.trim().length < 3} onClick={() => onDecide(offer, "REJECT", reason)} className="btn btn-danger">{working ? "Sending…" : "Send back"}</button>
            <button type="button" disabled={Boolean(busy)} onClick={() => setRejecting(false)} className="btn btn-ghost">Cancel</button>
          </>
        ) : (
          <>
            <button type="button" disabled={Boolean(busy)} onClick={() => onDecide(offer, "APPROVE")} className="btn btn-primary">
              {working ? "Approving…" : offer.kind === "INTRODUCTION" ? "Approve" : "Approve and tell schools"}
            </button>
            <button type="button" disabled={Boolean(busy)} onClick={() => setRejecting(true)} className="btn btn-secondary">Reject</button>
          </>
        )}
      </div>
    </article>
  );
}

/** Everything that waits for a yes: schools first, then organisations. */
export function ApprovalsList({ schools, offers, busy = "", onAskSchool, onAddPhone, onDecide }) {
  if (schools.length + offers.length === 0) return <div className="card"><EmptyState icon={CircleCheck} title="Nothing waiting" /></div>;
  return (
    <div className="space-y-6">
      {schools.length > 0 && (
        <Waiting title="Schools that want to join" count={schools.length}>
          {schools.map((school) => (
            <SchoolRequest key={school._id} school={school} onAsk={(action) => onAskSchool(school, action)} onAddPhone={() => onAddPhone(school)} />
          ))}
        </Waiting>
      )}
      {offers.length > 0 && (
        <Waiting title="From organisations" count={offers.length}>
          {offers.map((offer) => <Offer key={keyOf(offer)} offer={offer} busy={busy} onDecide={onDecide} />)}
        </Waiting>
      )}
    </div>
  );
}

/** What was decided, for the one who decided it. */
function decided(offer, decision) {
  if (decision === "REJECT") return `Sent back. ${offer.organizer.name} was told why.`;
  return offer.kind === "INTRODUCTION" ? "Approved. The school and the student decide next." : "Approved. The schools were told and can join now.";
}

/** `schools`: the pending ones. What changes on one comes back through `onSaved(id, patch)`. */
export default function ApprovalsPanel({ schools, onSaved }) {
  const say = useNotification();
  const [offers, setOffers] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const { ask, edit, boxes } = useAccountActions(SCHOOLS, { onSaved });

  const load = useCallback(() => sendJson("GET", OFFERS)
    .then((reply) => { setOffers(reply.data?.reviews || []); setError(""); })
    .catch((failure) => { setOffers((current) => current || []); setError(failure.message); }), []);

  useEffect(() => { load(); }, [load]);

  const decide = async (offer, decision, reason = "") => {
    setBusy(keyOf(offer));
    try {
      await sendJson("POST", OFFERS, { kind: offer.kind, id: offer.id, decision, reason });
      say.success(decided(offer, decision));
    } catch (failure) {
      say.error(failure.message);
    }
    await load();
    setBusy("");
  };

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" title="What organisations sent could not be loaded" message={error} />}
      {offers === null ? (
        <div className="card space-y-2 p-4"><div className="skeleton h-4 w-1/3" /><div className="skeleton h-3 w-2/3" /></div>
      ) : !(error && schools.length === 0) && (
        <ApprovalsList schools={schools} offers={offers} busy={busy} onAskSchool={(school, action) => ask(action, SCHOOLS.read(school))} onAddPhone={edit} onDecide={decide} />
      )}
      {boxes}
    </div>
  );
}
