"use client";

import { useId, useState } from "react";
import { UserPlus } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import { useNotification } from "@/components/notifications/NotificationSystem";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";

const isActive = ({ status }) => status !== "UNSUBSCRIBED";
const nameOf = ({ name, email }) => name || email;

/** Everyone who can sign in as Super Admin. `me` is the one who is looking, who cannot close their own door. */
export function AdminList({ admins, me, onAsk }) {
  return (
    <ul className="card list-none divide-y divide-line overflow-hidden p-0">
      {admins.map((admin) => (
        <li key={admin.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
          <div className="min-w-0 flex-1 basis-56">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
              <span className="min-w-0 break-words">{nameOf(admin)}</span>
              {admin.id === me && <span className="badge badge-brand">You</span>}
            </p>
            {admin.name && <p className="break-words text-sm text-muted">{admin.email}</p>}
            {!isActive(admin) && <span className="badge badge-neutral my-1">Not active</span>}
            <p className="text-sm text-muted">Added <AppDate value={admin.createdAt} /></p>
          </div>
          {admin.id !== me && (
            <button type="button" onClick={() => onAsk(admin)} className="btn btn-secondary btn-sm">{isActive(admin) ? "Deactivate" : "Reactivate"}</button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Sends one change and keeps the box open when it is refused. */
function useChange(onDone) {
  const [state, setState] = useState({ busy: false, error: "" });
  const send = async (method, address, body, done) => {
    setState({ busy: true, error: "" });
    try {
      await sendJson(method, address, body);
      onDone(done);
    } catch (failure) {
      setState({ busy: false, error: failure.message });
    }
  };
  return { ...state, send };
}

/** Closes or opens someone's access, with the password of the one who does it. */
export function AccessDialog({ admin, onClose, onDone }) {
  const [password, setPassword] = useState("");
  const { busy, error, send } = useChange(onDone);
  const closing = isActive(admin);
  const name = nameOf(admin);
  return (
    <ConfirmDialog
      open
      title={`${closing ? "Deactivate" : "Reactivate"} ${name}?`}
      message={closing ? "They cannot sign in until you reactivate them." : "They can sign in and manage Praavyo again."}
      confirmLabel={closing ? "Deactivate" : "Reactivate"}
      tone={closing ? "danger" : "info"}
      busy={busy}
      confirmDisabled={!password}
      onClose={onClose}
      onConfirm={() => send("PATCH", `/api/admin/users/${admin.id}`, { action: closing ? "deactivate" : "reactivate", currentPassword: password }, `${name} ${closing ? "can no longer sign in." : "can sign in again."}`)}
    >
      <label className="mt-3 block">
        <span className="label">Your password</span>
        <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="input w-full" />
      </label>
      {error && <AlertBanner type="error" message={error} className="mt-3" />}
    </ConfirmDialog>
  );
}

const FIELDS = [
  ["name", "Name", { autoComplete: "off" }],
  ["email", "Email", { type: "email", autoComplete: "off" }],
  // Shown while typing: whoever adds the admin has to pass it on.
  ["password", "Starting password", { autoComplete: "off", minLength: 8 }],
  ["currentPassword", "Your password", { type: "password", autoComplete: "current-password" }],
];

export function AddAdminDialog({ onClose, onDone }) {
  const id = useId();
  const [form, setForm] = useState({ name: "", email: "", password: "", currentPassword: "" });
  const { busy, error, send } = useChange(onDone);
  const add = (event) => {
    event.preventDefault();
    send("POST", "/api/admin/users", form, `${form.name.trim()} can sign in as Super Admin now.`);
  };
  return (
    <Modal
      title="Add admin"
      size="sm"
      keepOpen
      onClose={onClose}
      footer={(
        <>
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost">Cancel</button>
          <button type="submit" form={id} disabled={busy} className="btn btn-primary">{busy ? "Adding…" : "Add admin"}</button>
        </>
      )}
    >
      <form id={id} onSubmit={add} className="grid gap-3">
        {error && <AlertBanner type="error" message={error} />}
        {FIELDS.map(([key, label, props]) => (
          <label key={key}>
            <span className="label">{label}</span>
            <input {...props} required value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="input w-full" />
            {key === "password" && <span className="mt-1 block text-xs text-muted">At least 8 characters, with a letter and a number</span>}
          </label>
        ))}
      </form>
    </Modal>
  );
}

/** Settings → Admin Accounts: who can sign in as Super Admin. */
export default function AdminAccounts() {
  const say = useNotification();
  const { answer, error, again } = useAnswer("/api/admin/users");
  const [open, setOpen] = useState(null);
  const { admins = [], currentAdminId } = answer?.data || {};
  const close = () => setOpen(null);
  const done = (message) => {
    close();
    say.success(message);
    again();
  };
  return (
    <section className="space-y-4">
      {error && <AlertBanner type="error" message={error} />}
      {answer && admins.filter(isActive).length < 2 && <p className="text-sm text-warning">Add a second admin, so losing one login never locks Praavyo.</p>}
      <button type="button" onClick={() => setOpen("ADD")} className="btn btn-primary max-sm:w-full"><UserPlus aria-hidden /> Add admin</button>
      {answer ? <AdminList admins={admins} me={currentAdminId} onAsk={setOpen} /> : !error && <LoadingState title="Loading admins" message="" />}
      {open === "ADD" && <AddAdminDialog onClose={close} onDone={done} />}
      {open?.id && <AccessDialog admin={open} onClose={close} onDone={done} />}
    </section>
  );
}
