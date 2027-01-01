"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpenText, Check, Flag, Trash2, Undo2 } from "lucide-react";
import { askConfirm } from "@pravyo/ui/dialogs";
import ListTabs from "@pravyo/ui/listTabs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import AppDate from "@/components/common/AppDate";
import TopicDesk from "@/components/khoj/TopicDesk";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import { REASONS } from "@/lib/khoj/khoj";
import { plural } from "@/lib/shared/plural";

const VIEWS = [["new", "Words"], ["reported", "Reported"], ["removed", "Removed"]];

/** Khoj for Praavyo: the camp of old words, and the research topics. */
export default function KhojManager({ startView = "new" }) {
  const [part, setPart] = useState(startView === "research" ? "research" : "words");
  return (
    <div className="space-y-4">
      <h1>Praavyo Khoj</h1>
      <div role="tablist" aria-label="Khoj" className="tabs">
        {[["words", "Old words"], ["research", "Research"]].map(([key, name]) => <button key={key} type="button" role="tab" aria-selected={part === key} onClick={() => setPart(key)} className="tab">{name}</button>)}
      </div>
      {part === "research" ? <TopicDesk role="SUPER_ADMIN" /> : <WordsManager startView={startView} />}
    </div>
  );
}

/** Praavyo's control of the camp: start and stop, and what to do with each word. */
function WordsManager({ startView = "new" }) {
  const { success, error: failed } = useNotification();
  const [view, setView] = useState(VIEWS.some(([key]) => key === startView) ? startView : "new");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);

  const address = `/api/admin/khoj?view=${view}&page=${page}`;
  const load = useCallback(() => sendJson("GET", address).then((reply) => { setData(reply.data); setError(""); }, (reason) => setError(reason.message)), [address]);
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const act = async (change) => {
    setBusy(true);
    try {
      const reply = await sendJson("POST", address, change);
      setData(reply.data);
      success(reply.message);
      setRemoving(null);
    } catch (reason) {
      failed(reason.message);
    } finally {
      setBusy(false);
    }
  };
  const toggle = async () => {
    const words = data.on
      ? { title: "Stop the camp?", message: "Nobody can add words. Every word, point and certificate stays.", confirmLabel: "Stop" }
      : { title: "Start the camp?", message: data.started ? "Students can add words again." : "Every student gets a notice now, with the rule in it.", confirmLabel: "Start" };
    if (await askConfirm(words)) await act({ action: data.on ? "stop" : "start" });
  };
  const optionsOf = (row) => (view === "removed"
    ? [{ label: "Put it back", icon: Undo2, disabled: busy, onSelect: () => act({ action: "restore", id: row.id }) }]
    : [
      row.reports > 0 && { label: "It is fine, keep it", icon: Check, disabled: busy, onSelect: () => act({ action: "keep", id: row.id }) },
      { label: "Remove", icon: Trash2, danger: true, disabled: busy, onSelect: () => setRemoving(row) },
    ]);

  if (!data) return error ? <AlertBanner type="error" message={error} /> : <LoadingState title="Loading Khoj" message="" />;
  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" message={error} />}
      <section className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-base">{data.on ? "Open" : "Closed"}</h2>
          <p className="text-sm text-muted">{data.on ? "Your phone rings for every new word." : "Students cannot add words."}</p>
        </div>
        <button type="button" disabled={busy} onClick={toggle} className={`btn shrink-0 ${data.on ? "btn-secondary" : "btn-primary"}`}>{data.on ? "Stop the camp" : "Start the camp"}</button>
      </section>
      {data.paused.length > 0 && (
        <section>
          <h2 className="mb-2 text-base">Paused students</h2>
          <ul className="card m-0 list-none divide-y divide-line p-0">
            {data.paused.map(({ id, name, until }) => (
              <li key={id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{name}</span><span className="block text-sm text-muted">Until {until}</span></span>
                <button type="button" disabled={busy} onClick={() => act({ action: "endPause", id })} className="btn btn-secondary btn-sm">End pause</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ListTabs label="Words" active={view} onChange={(key) => { setPage(1); setView(key); }} tabs={VIEWS.map(([key, label]) => ({ key, label, count: data.counts[key], dot: key === "reported" && data.counts.reported > 0 }))} />
      {data.list.length === 0 ? <div className="card"><EmptyState icon={BookOpenText} title="No words here" /></div> : (
        <ul className="card m-0 list-none divide-y divide-line p-0">
          {data.list.map((row) => (
            <li key={row.id} className="flex items-start gap-1 py-3 pl-4 pr-2">
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <p className="text-lg font-bold text-ink">{row.word}</p>
                <p className="text-body">{row.meaning}</p>
                <p className="mt-1 text-sm text-muted">{[row.name, row.grade, row.school || "No school yet"].filter(Boolean).join(", ")}{"\u00a0· "}<AppDate value={row.at} /></p>
                {row.reports > 0 && view !== "removed" && <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-danger"><Flag aria-hidden size={14} /> Reported by {plural(row.reports, "student")}</p>}
                {row.reason && <p className="mt-1 text-sm font-semibold text-danger">{row.reason}</p>}
              </div>
              <OptionsMenu label={`Options for ${row.word}`} title={row.word} options={optionsOf(row)} />
            </li>
          ))}
        </ul>
      )}
      {(page > 1 || data.more) && (
        <div className="flex justify-between gap-3">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="btn btn-secondary">Newer</button>
          <button type="button" disabled={!data.more} onClick={() => setPage(page + 1)} className="btn btn-secondary">Older</button>
        </div>
      )}
      {removing && (
        <Modal title={`Remove “${removing.word}”?`} about="The student is told the reason you choose." size="sm" onClose={() => setRemoving(null)}>
          <div className="grid gap-2">
            {REASONS.map((reason) => <button key={reason} type="button" disabled={busy} onClick={() => act({ action: "remove", id: removing.id, reason })} className="btn btn-secondary w-full">{reason}</button>)}
          </div>
        </Modal>
      )}
    </div>
  );
}
