"use client";

import { useId, useState } from "react";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import { DESK_COLUMNS } from "@/lib/desk/deskPlan";

const EMPTY = { column: DESK_COLUMNS[0], title: "", en: "", ne: "", task: { en: "", ne: "" }, answer: { en: "", ne: "" } };

function Field({ label, optional = false, rows = 0, ...input }) {
  const Tag = rows ? "textarea" : "input";
  return (
    <label className="block">
      <span className="label">{label} {optional && <span className="font-normal text-muted">(optional)</span>}</span>
      <Tag {...input} {...(rows ? { rows } : {})} required={!optional} className="input w-full" />
    </label>
  );
}

/** Writes a new Praavyo Desk post, or changes one. `onSave` throws its reason when it could not be saved. */
export default function DeskPostDialog({ post, onClose, onSave }) {
  const id = useId();
  const [form, setForm] = useState(() => ({ ...EMPTY, ...post }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (patch) => setForm((now) => ({ ...now, ...patch }));
  const one = (key) => ({ value: form[key], onChange: (event) => set({ [key]: event.target.value }) });
  const half = (key, lang) => ({ value: form[key]?.[lang] || "", maxLength: 300, onChange: (event) => set({ [key]: { ...form[key], [lang]: event.target.value } }) });

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave(form);
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={post ? "Edit post" : "New post"}
      size="lg"
      keepOpen
      onClose={onClose}
      footer={(
        <>
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost">Cancel</button>
          <button type="submit" form={id} disabled={busy} className="btn btn-primary">{busy ? "Saving…" : "Save"}</button>
        </>
      )}
    >
      <form id={id} onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        {error && <AlertBanner type="error" message={error} className="sm:col-span-2" />}
        <label className="block">
          <span className="label">Column</span>
          <select {...one("column")} className="input w-full">{DESK_COLUMNS.map((column) => <option key={column}>{column}</option>)}</select>
        </label>
        <Field label="Title" maxLength={120} {...one("title")} />
        <Field label="English" rows={6} maxLength={1500} {...one("en")} />
        <Field label="Nepali" optional rows={6} maxLength={1500} lang="ne" {...one("ne")} />
        <Field label="Task for students, English" optional {...half("task", "en")} />
        <Field label="Task for students, Nepali" optional lang="ne" {...half("task", "ne")} />
        <Field label="Riddle answer, English" optional {...half("answer", "en")} />
        <Field label="Riddle answer, Nepali" optional lang="ne" {...half("answer", "ne")} />
      </form>
    </Modal>
  );
}
