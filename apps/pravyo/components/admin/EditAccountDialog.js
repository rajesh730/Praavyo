"use client";

import { useId, useState } from "react";
import { DistrictSelect, ProvinceSelect } from "@/components/location/NepalLocationFields";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import { changedFields } from "@/lib/admin/accounts";
import { sendJson } from "@/lib/client/sendJson";
import { provinceOfDistrict } from "@/lib/location/nepalLocations";

/** The details of a school or an organiser (`kind`: lib/admin/accounts.js), over its row. */
export default function EditAccountDialog({ kind, row, onClose, onSaved }) {
  const id = useId();
  const saved = kind.form(row);
  const [form, setForm] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (patch) => setForm((current) => ({ ...current, ...patch }));
  const { id: account, name } = kind.read(row);

  const save = async (event) => {
    event.preventDefault();
    const changes = changedFields(saved, form);
    if (Object.keys(changes).length === 0) return onClose();
    setBusy(true);
    setError("");
    try {
      onSaved(account, kind.saved(await sendJson(...kind.requests.edit(account), changes)));
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={name}
      size="md"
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
        {kind.fields.map(({ key, label, type = "text", required = false, wide = false }) => (
          <label key={key} className={wide ? "sm:col-span-2" : ""}>
            <span className="label">{label} {!required && <span className="font-normal text-muted">(optional)</span>}</span>
            <input type={type} value={form[key]} required={required} onChange={(event) => set({ [key]: event.target.value })} className="input w-full" />
          </label>
        ))}
        <label>
          <span className="label">Province</span>
          <ProvinceSelect
            value={form.province}
            onChange={(province) => set({ province, district: province && provinceOfDistrict(form.district) !== province ? "" : form.district })}
          />
        </label>
        <label>
          <span className="label">District</span>
          <DistrictSelect
            value={form.district}
            province={form.province}
            onChange={(district) => set({ district, province: provinceOfDistrict(district) || form.province })}
          />
        </label>
        <label className="sm:col-span-2">
          <span className="label">Municipality</span>
          <input value={form.municipality} onChange={(event) => set({ municipality: event.target.value })} className="input w-full" />
        </label>
      </form>
    </Modal>
  );
}
