"use client";

import { useState } from "react";
import AppDate from "@/components/common/AppDate";
import { EmailLink, PhoneLink, WebLink } from "@/components/shared/ContactLink";
import FactList from "@/components/shared/FactList";
import AlertBanner from "@/components/ui/AlertBanner";
import { sendJson } from "@/lib/client/sendJson";

/** One organisation that asks to join. Approving gives it a starting password; declining needs the reason, which it gets by email. */
function Application({ application, onReviewed }) {
  const [decision, setDecision] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const approving = decision === "APPROVE";
  const start = (next) => { setDecision(next); setText(""); setError(""); };

  const review = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const reply = await sendJson("PATCH", `/api/admin/talent-organizer-applications/${application.id}`, approving ? { decision, password: text } : { decision, note: text });
      onReviewed(application.id, reply.message);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <article className="card p-4">
      <div className="flex items-start gap-3">
        {application.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={application.logoUrl} alt={`Logo of ${application.organizationName}`} className="h-16 w-16 shrink-0 rounded-control border border-line bg-white object-contain p-1" />
        )}
        <div className="min-w-0">
          <h3 className="break-words text-base">{application.organizationName}</h3>
          <p className="text-sm text-muted">{[application.organizationType, application.district].filter(Boolean).join(", ")}, sent <AppDate value={application.createdAt} /></p>
        </div>
      </div>
      {application.purpose && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{application.purpose}</p>}
      <FactList
        className="mt-3"
        facts={[
          ["Contact", application.contactName],
          ["Phone", application.phone && <PhoneLink phone={application.phone} />],
          ["Email", application.email && <EmailLink email={application.email} />],
          ["Looks for", application.interests.map(({ item }) => item).join(", ")],
          ["Website", application.website && <WebLink url={application.website} />],
          ["Evidence", application.evidenceUrl && <WebLink url={application.evidenceUrl} />],
        ]}
      />
      {error && <AlertBanner type="error" message={error} className="mt-3" />}
      {decision ? (
        <form onSubmit={review} className="mt-3 max-w-xl">
          <label className="block">
            <span className="label">{approving ? "Starting password" : "Why not? They get this by email."}</span>
            {approving
              ? <input className="input w-full" autoComplete="off" value={text} onChange={(event) => setText(event.target.value)} placeholder="Blank = password@123" />
              : <textarea className="input w-full" rows={2} maxLength={500} required minLength={3} value={text} onChange={(event) => setText(event.target.value)} />}
          </label>
          <div className="mt-3 flex gap-2 max-sm:[&>.btn]:flex-1">
            <button type="submit" disabled={busy} className={`btn ${approving ? "btn-primary" : "btn-danger"}`}>{busy ? "Saving…" : approving ? "Approve" : "Decline"}</button>
            <button type="button" disabled={busy} onClick={() => start("")} className="btn btn-ghost">Cancel</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex gap-2 max-sm:[&>.btn]:flex-1">
          <button type="button" onClick={() => start("APPROVE")} className="btn btn-primary">Approve</button>
          <button type="button" onClick={() => start("DECLINE")} className="btn btn-secondary">Decline</button>
        </div>
      )}
    </article>
  );
}

/** Organisations that filled in the form to join. `onReviewed(id, message)`: what was decided, and whether the email went out. */
export default function OrganizerApplications({ applications, onReviewed }) {
  if (applications.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2>Want to join <span className="badge badge-warning align-middle">{applications.length}</span></h2>
      {applications.map((application) => <Application key={application.id} application={application} onReviewed={onReviewed} />)}
    </section>
  );
}
