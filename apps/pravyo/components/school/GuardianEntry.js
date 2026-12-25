"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts loading the card. */

import { useCallback, useEffect, useState } from "react";
import { askConfirm } from "@pravyo/ui/dialogs";
import { readJson } from "@/lib/client/readJson";
import AssistedAccessDialog from "./AssistedAccessDialog";
import GuardianCard from "./GuardianCard";
import MessageGuardianDialog from "./MessageGuardianDialog";
import ParentCardDialog from "./ParentCardDialog";

/**
 * One guardian with everything the school can do for them (§4, §58, §59).
 *
 * Three things stay separate, because mixing them is how a school removes the
 * wrong person:
 *   - removing them from THIS child keeps their other children (§44);
 *   - turning off app access signs them out of every child;
 *   - resetting the Parent ID stops only the old card.
 */
export default function GuardianEntry({ guardian, student, onUpdate, onChanged }) {
  const linkId = guardian.id;
  const [access, setAccess] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [box, setBox] = useState("");
  const [card, setCard] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/school/guardians/access?linkId=${encodeURIComponent(linkId)}`, { cache: "no-store" });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not load access");
      setAccess(json.data);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [linkId]);

  useEffect(() => {
    if (guardian.status === "ACTIVE") load();
  }, [guardian.status, load]);

  const send = async (method, body) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/school/guardians/access", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkId, ...body }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not update access");
      return json.data || {};
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  const change = async (action, extra) => {
    if (await send("PATCH", { action, ...extra }) === null) return;
    await load();
    onChanged?.();
  };
  // INITIAL gives the same card every time, so it is safe to open again and
  // again. REISSUE makes a new ID, and the old card stops working.
  const showCard = async (purpose) => {
    const issued = await send("POST", { purpose });
    if (issued) setCard(issued);
  };

  const does = {
    card: () => showCard("INITIAL"),
    reset: async () => {
      const sure = await askConfirm({
        title: `Reset ${guardian.name}'s Parent ID?`,
        message: "The current ID and QR code stop working at once. You will need to give them the new card.",
        confirmLabel: "Reset Parent ID",
        tone: "warning",
      });
      if (sure) showCard("REISSUE");
    },
    off: async () => {
      const sure = await askConfirm({
        title: `Turn off ${guardian.name}'s Parent App access?`,
        message: "They are signed out, and cannot sign in until you turn it on again.",
        confirmLabel: "Turn off",
      });
      if (sure) change("REVOKE_ACCESS");
    },
    on: () => change("RESTORE_ACCESS"),
    message: () => setBox("message"),
    assist: () => setBox("assist"),
    contact: () => setBox("contact"),
    remove: () => onUpdate({ linkId, action: "REVOKE" }),
    restore: () => onUpdate({ linkId, action: "REACTIVATE" }),
    change: (permissions) => onUpdate({ linkId, ...permissions }),
  };

  return (
    <>
      <GuardianCard guardian={guardian} studentName={student.name} access={access} error={error} busy={busy} onDo={(action, details) => does[action](details)}>
        {box === "contact" && (
          <ContactEditor
            contact={access?.contact || guardian}
            onSave={(contact) => { setBox(""); change("SET_CONTACT", contact); }}
            onCancel={() => setBox("")}
          />
        )}
      </GuardianCard>

      {box === "message" && (
        <MessageGuardianDialog linkId={linkId} guardianName={guardian.name} studentName={student.name} canReply={guardian.permissions.canMessageSchool} onClose={() => setBox("")} />
      )}
      {box === "assist" && (
        <AssistedAccessDialog studentId={student.id} studentName={student.name} linkId={linkId} guardianName={guardian.name} onClose={() => setBox("")} />
      )}
      {card && (
        <ParentCardDialog
          parentIdentifier={card.parentIdentifier}
          linkId={linkId}
          rotated={Boolean(card.rotated)}
          schoolName={card.schoolName || "Your school"}
          studentName={student.name || "your child"}
          guardianName={guardian.name}
          onClose={async () => {
            setCard(null);
            await load();
            onChanged?.();
          }}
        />
      )}
    </>
  );
}

/** Both are optional: a parent signs in with the card, not with an email. */
function ContactEditor({ contact, onSave, onCancel }) {
  const [form, setForm] = useState({ email: contact.email || "", phone: contact.phone || "" });
  return (
    <div className="mt-3 grid gap-3 rounded-control bg-surface-2 p-3 sm:grid-cols-2">
      <label>
        <span className="label">Phone (optional)</span>
        <input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="input" />
      </label>
      <label>
        <span className="label">Email (optional)</span>
        <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="input" />
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <button type="button" onClick={() => onSave(form)} className="btn btn-primary btn-sm">Save</button>
        <button type="button" onClick={onCancel} className="btn btn-ghost btn-sm">Cancel</button>
      </div>
    </div>
  );
}
