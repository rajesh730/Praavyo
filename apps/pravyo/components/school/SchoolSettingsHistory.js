"use client";

import { useEffect, useState } from "react";
import { History } from "lucide-react";
import useShowMore from "@pravyo/ui/showMore";
import AlertBanner from "@/components/ui/AlertBanner";
import AppDate from "@/components/common/AppDate";
import EmptyState from "@/components/shared/EmptyState";
import { readJson } from "@/lib/client/readJson";
import { historyRows } from "@/lib/settings/schoolHistory";

async function read(url) {
  const response = await fetch(url, { cache: "no-store" });
  const json = await readJson(response);
  if (!response.ok) throw new Error(json.message || "The history could not be loaded.");
  return json.data;
}

/** Settings → History: what was added or changed in the school lately, the newest first. */
export default function SchoolSettingsHistory() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [shown, more] = useShowMore(rows || [], 15);

  useEffect(() => {
    let live = true;
    Promise.all([read("/api/school/settings/audit"), read("/api/school/dashboard/stats")])
      .then(([settings, stats]) => live && setRows(historyRows(settings || [], stats?.recentActivity || [])))
      .catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, []);

  if (error) return <AlertBanner type="error" message={error} />;
  if (!rows) return <div className="card space-y-3 p-4">{[1, 2, 3].map((row) => <div key={row} className="skeleton h-10 w-full" />)}</div>;
  if (!rows.length) return <EmptyState icon={History} title="Nothing has changed yet" />;
  return (
    <section>
      <h1 className="sr-only">History</h1>
      <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
        {shown.map((row) => (
          <li key={row.id} className="flex items-start gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-semibold text-ink">{row.what}</span>
              <span className="block break-words text-xs text-muted">{row.about}</span>
            </span>
            <span className="shrink-0 pt-0.5 text-xs text-muted"><AppDate value={row.at} /></span>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}
