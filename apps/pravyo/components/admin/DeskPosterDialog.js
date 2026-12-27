"use client";

import { useId, useState } from "react";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import DeskPoster from "@/components/desk/DeskPoster";
import { DESK_LOOKS } from "@/lib/desk/deskPlan";
import { READY_SCENES } from "@/lib/desk/readyScenes";

/** Writes a new poster, or changes one. `saveLabel`: what Save does. `onSave` throws its reason when it could not be saved. */
export default function DeskPosterDialog({ poster, saveLabel, onClose, onSave }) {
  const id = useId();
  const [form, setForm] = useState({ en: poster?.en || "", ne: poster?.ne || "", look: poster?.look || Object.keys(DESK_LOOKS)[0] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const one = (key) => ({ value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }), className: "input w-full" });

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({ ...form, kind: "poster" });
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={poster ? "Edit poster" : "New poster"}
      size="lg"
      keepOpen
      onClose={onClose}
      footer={(
        <>
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost">Cancel</button>
          <button type="submit" form={id} disabled={busy} className="btn btn-primary">{busy ? "Saving…" : saveLabel}</button>
        </>
      )}
    >
      <form id={id} onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {error && <AlertBanner type="error" message={error} className="sm:col-span-2" />}
        <div className="space-y-3">
          <label className="block"><span className="label">English</span><textarea rows={3} maxLength={120} required {...one("en")} /></label>
          <label className="block"><span className="label">Nepali <span className="font-normal text-muted">(optional)</span></span><textarea rows={3} maxLength={160} lang="ne" {...one("ne")} /></label>
          <label className="block"><span className="label">Picture</span><select {...one("look")}>{[["Moving", READY_SCENES], ["Still", DESK_LOOKS]].map(([label, pictures]) => <optgroup key={label} label={label}>{Object.entries(pictures).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</optgroup>)}</select></label>
        </div>
        <DeskPoster post={{ ...form, title: "Poster" }} />
      </form>
    </Modal>
  );
}
