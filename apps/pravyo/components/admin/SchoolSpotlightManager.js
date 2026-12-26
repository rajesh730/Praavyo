"use client";

import { useEffect, useState } from "react";
import { School } from "lucide-react";
import useShowMore from "@pravyo/ui/showMore";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import { sendJson } from "@/lib/client/sendJson";

/** One school: its place, its points and where they come from. */
export function SpotlightRow({ school, rank, button, busy = false, onPress }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      {rank && <span className="w-6 shrink-0 text-center text-lg font-semibold tabular-nums text-muted">{rank}</span>}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold text-ink">{school.name}</span>
        {school.place && <span className="block break-words text-xs text-muted">{school.place}</span>}
        <span className="mt-1 block text-xs text-body">{school.parts.map(({ label, points, most }) => `${label} ${points}/${most}`).join("\u00a0· ")}</span>
      </span>
      <span className="shrink-0 text-right"><strong className="block text-lg tabular-nums text-ink">{school.points}</strong><span className="block text-2xs text-muted">points</span></span>
      {button && <button type="button" disabled={busy} onClick={onPress} aria-label={`${button} ${school.name}`} className="btn btn-secondary btn-sm shrink-0">{button}</button>}
    </li>
  );
}

const LIST = "card m-0 list-none divide-y divide-line overflow-hidden p-0";

/** The schools of the home page in the order their points give. Super Admin can only take one off, or let it back in. */
export default function SchoolSpotlightManager() {
  const { success, error: failed } = useNotification();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [shown, more] = useShowMore(data?.ranked || []);

  useEffect(() => {
    sendJson("GET", "/api/admin/spotlight").then((reply) => setData(reply.data), (reason) => setError(reason.message));
  }, []);

  const change = async ({ id }, hidden) => {
    setBusyId(id);
    try {
      const reply = await sendJson("POST", "/api/admin/spotlight", { schoolId: id, hidden });
      setData(reply.data);
      success(reply.message);
    } catch (reason) {
      failed(reason.message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="School Spotlight" />
      {error && <AlertBanner type="error" message={error} />}
      {!data && !error && <LoadingState title="Loading schools" message="" />}
      {data && (shown.length > 0
        ? <ol className={LIST}>{shown.map((school, at) => <SpotlightRow key={school.id} school={school} rank={at + 1} button="Hide" busy={busyId === school.id} onPress={() => change(school, true)} />)}</ol>
        : <div className="card"><EmptyState icon={School} title="No school is on the home page yet" /></div>)}
      {more}
      {data?.hidden.length > 0 && <section><h2 className="mb-2">Hidden</h2><ul className={LIST}>{data.hidden.map((school) => <SpotlightRow key={school.id} school={school} button="Show again" busy={busyId === school.id} onPress={() => change(school, false)} />)}</ul></section>}
      {data?.unlisted.length > 0 && <section><h2 className="mb-2">No public page yet</h2><ul className={LIST}>{data.unlisted.map((school) => <SpotlightRow key={school.id} school={school} />)}</ul></section>}
    </div>
  );
}
