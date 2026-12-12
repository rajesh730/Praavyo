"use client";

import { useCallback, useEffect, useState } from "react";
import AlertBanner from "@/components/ui/AlertBanner";
import AppDate from "@/components/common/AppDate";

/**
 * Super admin: talents organisers added to the shared catalogue. Hiding one
 * removes it from every picker; profiles and opportunities that already use
 * it keep it.
 */
export default function AddedTalentsPanel() {
  const [talents, setTalents] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/talent-items", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Added talents could not load");
      setTalents(data.data?.talents || []);
    } catch (error) {
      setTalents([]);
      setMessage({ type: "error", message: error.message });
    }
  }, []);

  useEffect(() => {
    // Loading is an external request; keep the lifecycle call explicit.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const setStatus = async (talent, status) => {
    if (status === "HIDDEN" && !window.confirm(`Hide "${talent.label}"? It disappears from every talent list; records that already use it keep it.`)) return;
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
    <section className="card overflow-hidden">
      <div className="border-b border-line p-4">
        <h2 className="font-semibold text-ink">Talents added by organisers</h2>
        <p className="mt-1 text-sm text-muted">
          Organisers can add a talent the built-in list does not have. Hide anything misspelled, duplicated or unsuitable.
        </p>
      </div>
      {message && (
        <div className="p-4 pb-0">
          <AlertBanner type={message.type} message={message.message} />
        </div>
      )}
      {talents === null ? (
        <p className="p-4 text-sm text-muted">Loading added talents...</p>
      ) : talents.length === 0 ? (
        <p className="p-4 text-sm text-muted">No organiser has added a talent yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs uppercase text-subtle">
              <tr>
                <th className="p-3">Talent</th>
                <th className="p-3">Category</th>
                <th className="p-3">Added by</th>
                <th className="p-3">Used by</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {talents.map((talent) => (
                <tr key={talent.id} className="border-b border-line">
                  <td className="p-3 font-medium text-ink">{talent.label}</td>
                  <td className="p-3">{talent.categoryLabel}</td>
                  <td className="p-3">
                    {talent.addedBy}
                    <span className="block text-xs text-muted">
                      <AppDate value={talent.createdAt} />
                    </span>
                  </td>
                  <td className="p-3 text-muted">
                    {talent.studentProfiles} student profile{talent.studentProfiles === 1 ? "" : "s"} · {talent.opportunities} opportunit{talent.opportunities === 1 ? "y" : "ies"}
                  </td>
                  <td className="p-3">
                    <span className={`badge ${talent.status === "ACTIVE" ? "badge-success" : "badge-neutral"}`}>
                      {talent.status === "ACTIVE" ? "In lists" : "Hidden"}
                    </span>
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      disabled={busyId === talent.id}
                      onClick={() => setStatus(talent, talent.status === "ACTIVE" ? "HIDDEN" : "ACTIVE")}
                      className={`btn btn-sm whitespace-nowrap ${talent.status === "ACTIVE" ? "btn-secondary" : "btn-primary"}`}
                    >
                      {busyId === talent.id ? "Saving..." : talent.status === "ACTIVE" ? "Hide" : "Restore"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
