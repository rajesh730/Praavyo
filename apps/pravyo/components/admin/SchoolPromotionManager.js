"use client";

import { useEffect, useState } from "react";
import { School, Star, StarOff } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import useAccountFilter from "@/components/admin/useAccountFilter";
import { useNotification } from "@/components/notifications/NotificationSystem";
import { PlacementSwitch } from "@/components/school/PublishingTable";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { PLACEMENTS, spotlightChange, spotlightRows } from "@/lib/admin/spotlight";
import { sendJson } from "@/lib/client/sendJson";
import { plural } from "@/lib/shared/plural";

/** "1,840 views, 77 clicks": only what is not zero. */
const seen = ({ impressionCount: views, clickCount: clicks } = {}) =>
  [[views, "view"], [clicks, "click"]].filter(([count]) => count > 0).map(([count, word]) => plural(count, word).replace(count, count.toLocaleString("en-US"))).join(", ");

/** One school: its switch, and, while it is shown, how often. */
export function SpotlightRow({ row, busy = false, onChange }) {
  return (
    <li className="flex items-center gap-3 py-3 pl-4 pr-2">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold text-ink">{row.name}</span>
        <span className="block break-words text-xs text-muted">{[row.place, seen(row.record), row.often && "shown more often"].filter(Boolean).join("\u00a0· ")}</span>
      </span>
      <PlacementSwitch on={row.shown} busy={busy} label={`Show ${row.name}`} onToggle={() => onChange({ shown: !row.shown })} />
      {row.shown ? (
        <OptionsMenu
          label={`Options for ${row.name}`}
          title={row.name}
          disabled={busy}
          options={[row.often
            ? { label: "Show as often as others", icon: StarOff, onSelect: () => onChange({ often: false }) }
            : { label: "Show more often", icon: Star, onSelect: () => onChange({ often: true }) }]}
        />
      ) : <span aria-hidden className="w-10 shrink-0" />}
    </li>
  );
}

function SpotlightList({ data, placement, saved, onSaved }) {
  const { success, error: failed } = useNotification();
  const [busyId, setBusyId] = useState("");
  const [found, searchLine] = useAccountFilter(spotlightRows(data, placement, saved), "Search a school");
  const [shown, more] = useShowMore(found);

  const change = async (row, wanted) => {
    const { request, done } = spotlightChange(row, placement, wanted);
    setBusyId(row.id);
    try {
      onSaved((await sendJson(...request)).promotion);
      success(done);
    } catch (reason) {
      failed(reason.message);
    } finally {
      setBusyId("");
    }
  };

  if (data.schools.length === 0) return <div className="card"><EmptyState icon={School} title="No school has a public page yet" /></div>;
  return (
    <div className="space-y-4">
      {searchLine}
      {found.length === 0
        ? <div className="card"><EmptyState icon={School} title="No school found" description="Only schools with a public page are here." /></div>
        : <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">{shown.map((row) => <SpotlightRow key={row.id} row={row} busy={busyId === row.id} onChange={(wanted) => change(row, wanted)} />)}</ul>}
      {more}
    </div>
  );
}

/** Which schools stand on Praavyo's home page and on its Schools page. */
export default function SchoolPromotionManager() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState([]);
  const [placement, setPlacement] = useState(PLACEMENTS[0][0]);

  useEffect(() => {
    sendJson("GET", "/api/admin/school-promotions").then(setData, (reason) => setError(reason.message));
  }, []);

  return (
    <div className="space-y-4">
      <h1>School Spotlight</h1>
      <div role="tablist" aria-label="Where schools are shown" className="tabs tabs-fill">
        {PLACEMENTS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={placement === key} onClick={() => setPlacement(key)} className="tab">{label}</button>
        ))}
      </div>
      {error && <AlertBanner type="error" message={error} />}
      {!data && !error && <LoadingState title="Loading schools" message="" />}
      {data && <SpotlightList key={placement} data={data} placement={placement} saved={saved} onSaved={(record) => setSaved((now) => [...now, record])} />}
    </div>
  );
}
