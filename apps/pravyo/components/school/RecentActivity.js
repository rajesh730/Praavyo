"use client";

import { useEffect, useState } from "react";
import AppDate from "@/components/common/AppDate";
import { readJson } from "@/lib/client/readJson";

/** What was added or changed lately: students, teachers and events. */
export default function RecentActivity() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    fetch("/api/school/dashboard/stats", { cache: "no-store" })
      .then((response) => (response.ok ? readJson(response) : null))
      .then((json) => live && setRows(json?.data?.recentActivity || []))
      .catch(() => {});
    return () => { live = false; };
  }, []);
  if (!rows.length) return null;
  return (
    <section className="card overflow-hidden">
      <h2 className="p-4">Recent activity</h2>
      <ul className="divide-y divide-line border-t border-line">
        {rows.map((row) => (
          <li key={`${row.type}-${row.id}`} className="flex items-center gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{row.description}</span>
              <span className="block truncate text-xs text-muted">{row.title}</span>
            </span>
            <span className="shrink-0 text-xs text-muted"><AppDate value={row.createdAt} /></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
