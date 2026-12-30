"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpenText, Plus } from "lucide-react";
import { askConfirm } from "@pravyo/ui/dialogs";
import KhojHero from "@/components/khoj/KhojHero";
import KhojLevels from "@/components/khoj/KhojLevels";
import WordCard from "@/components/khoj/WordCard";
import WordForm from "@/components/khoj/WordForm";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import { POINTS } from "@/lib/khoj/khoj";
import { plural } from "@/lib/shared/plural";

/** The camp: the form and one's own numbers for a student (`student`), and everyone's words for all. */
export default function KhojFeed({ student = false, startMine = false, children }) {
  const { success, error: failed } = useNotification();
  const [mine, setMine] = useState(startMine);
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // The words come first; the form opens with the button.
  const [writing, setWriting] = useState(false);

  const load = useCallback(async (next, own) => {
    try {
      const { data: reply } = await sendJson("GET", `/api/khoj?page=${next}${own ? "&mine=1" : ""}`);
      setData(reply);
      // A word saved meanwhile moves the pages on: nothing is shown twice.
      setRows((now) => (next === 1 ? reply.list : [...now, ...reply.list.filter(({ id }) => !now.some((row) => row.id === id))]));
      setPage(next);
      setError("");
    } catch (reason) {
      setError(reason.message);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => load(1, mine), 0);
    return () => window.clearTimeout(timer);
  }, [load, mine]);

  const onSaved = async ({ words, reached }) => {
    success(reached ? `${words} words! You are now ${reached}.` : `Saved. +${plural(POINTS, "point")}`);
    setSaved(true);
    await load(1, mine);
  };
  const act = async (work) => {
    try {
      success((await work()).message);
      await load(1, mine);
    } catch (reason) {
      failed(reason.message);
    }
  };
  const report = async (row) => {
    if (await askConfirm({ title: "Report this word?", message: "Praavyo will look at it. Nobody is told who reported it.", confirmLabel: "Report" })) await act(() => sendJson("POST", "/api/khoj/report", { id: row.id }));
  };
  const remove = async (row) => {
    if (await askConfirm({ title: "Delete your word?", message: `“${row.word}” goes away, and ${plural(POINTS, "point")} with it.`, confirmLabel: "Delete" })) await act(() => sendJson("DELETE", "/api/khoj", { id: row.id }));
  };

  if (!data) return error ? <AlertBanner type="error" message={error} /> : <LoadingState title="Loading Khoj" message="" />;
  const me = student ? data.me : null;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <KhojHero totals={data.totals} me={me} />
      {error && <AlertBanner type="error" message={error} />}
      {!data.on && <AlertBanner type="info" message={data.started ? "The camp is closed now. Every saved word stays here." : "The camp has not started yet."} />}
      {me?.pausedUntil && data.on && <AlertBanner type="warning" message={`You can post again at ${me.pausedUntil}. Your saved words and points are safe.`} />}
      {children}
      {me && <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Words" className="tabs">
          {[[false, "Everyone"], [true, "My words"]].map(([own, name]) => (
            <button key={name} type="button" role="tab" aria-selected={mine === own} onClick={() => { setSaved(false); setMine(own); }} className="tab">{name}</button>
          ))}
        </div>
        {data.on && !me.pausedUntil && !writing && <button type="button" onClick={() => setWriting(true)} className="btn btn-primary"><Plus aria-hidden /> Save a word</button>}
      </div>}
      {me && data.on && !me.pausedUntil && writing && <WordForm onSaved={onSaved} />}
      {me && mine && <KhojLevels me={me} />}
      {rows.length === 0
        ? <div className="card"><EmptyState icon={BookOpenText} title={mine ? "You have not saved a word yet" : "No words yet"} /></div>
        : <ul className="card m-0 list-none divide-y divide-line p-0">{rows.map((row, at) => <WordCard key={row.id} row={row} isNew={saved && at === 0} onReport={me && report} onDelete={me && remove} />)}</ul>}
      {data.more && <button type="button" onClick={() => load(page + 1, mine)} className="btn btn-secondary w-full">Show more</button>}
    </div>
  );
}
