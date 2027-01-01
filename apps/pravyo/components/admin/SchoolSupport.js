"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import AppDate from "@/components/common/AppDate";
import { PhoneLink } from "@/components/shared/ContactLink";
import FactList from "@/components/shared/FactList";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import { sendJson } from "@/lib/client/sendJson";
import useCalendarPreference from "@/lib/client/useCalendarPreference";

const EMPTY = { title: "", notes: "", owner: "", status: "OPEN", followUp: "" };
const STATUS = { OPEN: ["Open", "warning"], IN_PROGRESS: ["In progress", "brand"], RESOLVED: ["Resolved", "success"] };
const FEEDBACK = { NEW: "New", REVIEWED: "Reviewed" };

/** One school for Praavyo's team: when it was last here, and what Praavyo promised to do for it. */
export default function SchoolSupport({ school, summary, onClose, onSaved }) {
  const { calendar } = useCalendarPreference();
  const url = `/api/admin/school-support/${school.id}`;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => sendJson("GET", url)
    .then((reply) => { setData(reply.data); setError(""); })
    .catch((reason) => setError(reason.message)), [url]);
  useEffect(() => { load(); }, [load]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await sendJson(draft.id ? "PATCH" : "POST", url, draft);
      setDraft(null);
      await load();
      onSaved?.();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }

  const field = (key) => ({ value: draft[key], onChange: (event) => setDraft((current) => ({ ...current, [key]: event.target.value })) });
  const edit = ({ _id, revision, title, notes, owner, status, followUp }) => setDraft({ id: _id, revision, title, notes: notes || "", owner: owner || "", status, followUp: followUp || "" });

  return (
    <Modal title={school.name} onClose={onClose} keepOpen={Boolean(draft)} size="lg"
      footer={<><Link href={`/admin/activity?tab=sign-ins&school=${school.id}`}>Sign-ins</Link><Link href={`/admin/activity?school=${school.id}`}>Activity</Link></>}>
      <div className="space-y-5">
        <FactList facts={[
          ["IEMIS", school.iemisNumber || "Not set"],
          ["Contact", school.person || "Not set"],
          ["Phone", school.phone ? <PhoneLink phone={school.phone} /> : "Not set"],
          ["School signed in", <AppDate key="signin" value={summary?.signins?.lastSignIn} mode="dateTime" fallback="Never" />],
          ["Somebody last here", <AppDate key="visit" value={summary?.visits?.lastActivity} mode="dateTime" fallback="Not in the last 30 days" />],
        ]} />
        {error && <AlertBanner type="error" title={error} />}
        {draft ? (
          <form onSubmit={save} className="space-y-3">
            <h3>{draft.id ? "Change follow-up" : "New follow-up"}</h3>
            <label className="block"><span className="label">What is it about?</span><input className="input" required maxLength={160} {...field("title")} /></label>
            <label className="block"><span className="label">Notes, without private student details</span><textarea className="input" rows={3} maxLength={3000} {...field("notes")} /></label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block"><span className="label">Status</span><select className="input" {...field("status")}>{Object.entries(STATUS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}</select></label>
              <label className="block"><span className="label">Who does it?</span><input className="input" maxLength={100} {...field("owner")} /></label>
              <div><label className="label" htmlFor="support-day">Next step on</label><DatePickerField id="support-day" value={draft.followUp} calendar={calendar} onChange={(followUp) => setDraft((current) => ({ ...current, followUp }))} /></div>
            </div>
            <div className="flex gap-2"><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setDraft(null)}>Cancel</button></div>
          </form>
        ) : data && (
          <section>
            <div className="mb-2 flex items-center justify-between gap-3"><h3>Follow-ups</h3><button type="button" className="btn btn-secondary btn-sm" onClick={() => setDraft({ ...EMPTY })}>Add</button></div>
            {!data.cases.length && <p className="text-sm text-muted">Nothing to follow up.</p>}
            {data.cases.length > 0 && (
              <ul className="list m-0 list-none divide-y divide-line p-0">
                {data.cases.map((item) => (
                  <li key={item._id}>
                    <button type="button" className="list-row w-full text-left" onClick={() => edit(item)}>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-semibold text-ink">{item.title}</span>
                        {item.notes && <span className="block whitespace-pre-wrap break-words text-sm">{item.notes}</span>}
                        {item.owner && <span className="block text-sm text-muted">{item.owner}</span>}
                        {item.followUp && <span className="block text-sm text-muted">Next step: <AppDate value={item.followUp} /></span>}
                      </span>
                      <span className={`badge badge-${STATUS[item.status][1]}`}>{STATUS[item.status][0]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {!draft && data?.feedback.length > 0 && (
          <section>
            <div className="mb-2 flex items-center justify-between gap-3"><h3>Feedback from this school</h3><Link href="/admin/feedback" className="text-sm font-semibold">Open all</Link></div>
            <ul className="list m-0 list-none divide-y divide-line p-0">
              {data.feedback.map((item) => <li key={item._id} className="list-row"><span className="min-w-0 flex-1 break-words text-ink">{item.title}</span><span className="text-sm text-muted">{FEEDBACK[item.status] || "Archived"}</span></li>)}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  );
}
