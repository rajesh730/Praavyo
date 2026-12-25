"use client";

import { useCallback, useEffect, useState } from "react";
import AlertBanner from "@/components/ui/AlertBanner";
import AddedTalentRow from "@/components/admin/AddedTalentRow";
import useShowMore from "@pravyo/ui/showMore";
import { askConfirm } from "@pravyo/ui/dialogs";

/**
 * Super admin: talents organisers added to the shared catalogue. Hiding one
 * removes it from every picker; profiles and opportunities that already use
 * it keep it.
 */
export default function AddedTalentsPanel() {
  const [talents, setTalents] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState(null);
  const [shown, more] = useShowMore(talents || []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/talent-items", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Added talents could not load");
      setTalents(data.data?.talents || []);
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    }
  }, []);

  useEffect(() => {
    // Loading is an external request; keep the lifecycle call explicit.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const setStatus = async (talent, status) => {
    if (status === "HIDDEN" && !(await askConfirm({
      title: `Hide “${talent.label}”?`,
      message: "It disappears from every talent list. Records that already use it keep it.",
      confirmLabel: "Hide",
      tone: "warning",
    }))) return;
    setBusyId(talent.id);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/talent-items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: talent.id, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Talent could not be updated");
      setMessage({ type: "success", message: data.message });
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusyId("");
    }
  };

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-semibold text-ink">Talents added by organisers</h2>
        <p className="text-sm text-muted">Hide one that is misspelled or added twice.</p>
      </div>
      {message && <AlertBanner type={message.type} message={message.message} />}
      {talents === null ? (
        !message && <p className="card p-4 text-sm text-muted">Loading…</p>
      ) : talents.length === 0 ? (
        <p className="card p-4 text-sm text-muted">No organiser has added a talent yet.</p>
      ) : (
        <>
          <ul className="list m-0 list-none p-0">
            {shown.map((talent) => <AddedTalentRow key={talent.id} talent={talent} busy={busyId === talent.id} onStatus={setStatus} />)}
          </ul>
          {more}
        </>
      )}
    </section>
  );
}
