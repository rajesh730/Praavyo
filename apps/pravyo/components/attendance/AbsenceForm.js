"use client";

import { useState } from "react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import Modal from "@/components/shared/Modal";
import { addDays } from "@/lib/attendance/absenceWords";

const Chip = ({ on, children, ...rest }) => (
  <button type="button" aria-pressed={on} {...rest} className={`min-h-11 rounded-full border px-4 py-2 font-medium transition-colors ${on ? "border-brand bg-brand text-white" : "border-line-strong bg-surface text-ink hover:bg-surface-2"}`}>{children}</button>
);

/** When, why, and a few words. `send(body)` throws the reason when it is refused. */
export default function AbsenceForm({ today, calendar, words, next, send, onClose }) {
  const [when, setWhen] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = when === "TODAY" ? today : when === "TOMORROW" ? addDays(today, 1) : from;
  const last = when === "DAYS" ? to || from : first;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await send({ from: first, to: last, reason, note });
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={words.title} size="md" keepOpen={busy} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <fieldset disabled={busy}>
          <legend className="label">{words.when}</legend>
          <div className="flex flex-wrap gap-2">
            {["TODAY", "TOMORROW", "DAYS"].map((key) => <Chip key={key} on={when === key} onClick={() => setWhen(key)}>{words[key]}</Chip>)}
          </div>
          {when === "DAYS" && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="absent-from">{words.from}</label><DatePickerField id="absent-from" value={from} calendar={calendar} clearable={false} onChange={setFrom} /></div>
              <div><label className="label" htmlFor="absent-to">{words.to}</label><DatePickerField id="absent-to" value={to || from} calendar={calendar} clearable={false} onChange={setTo} /></div>
            </div>
          )}
        </fieldset>
        <fieldset disabled={busy}>
          <legend className="label">{words.why}</legend>
          <div className="flex flex-wrap gap-2">
            {["SICK", "FAMILY", "FESTIVAL", "OTHER"].map((key) => <Chip key={key} on={reason === key} onClick={() => setReason(key)}>{words[key]}</Chip>)}
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="absent-note">{reason === "OTHER" ? words.writeWhy : words.more}</label>
          <textarea id="absent-note" className="input w-full" rows={2} maxLength={300} value={note} disabled={busy} onChange={(event) => setNote(event.target.value)} />
        </div>
        <p className="text-sm text-muted">{next}</p>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={busy || !first || !reason}>{busy ? words.sending : words.send}</button>
      </form>
    </Modal>
  );
}
