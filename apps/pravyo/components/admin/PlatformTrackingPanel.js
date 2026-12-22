"use client";

import { readJson } from "@/lib/client/readJson";
import PhoneFilters from "@/components/common/PhoneFilters";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, CircleAlert, LogIn, RefreshCw, Users } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import StatTile from "@/components/ui/StatTile";
import { formatNepalDateTime, formatTimeAgo } from "@/lib/shared/nepalTime";
import {
  ACCOUNT_TYPE_LABELS,
  PLATFORM_ACTIVITY_ACTIONS,
  PLATFORM_ACTIVITY_GROUPS,
  accountTypeLabel,
  activityLabel,
} from "@pravyo/core/platformActivityActions";

const TABS = [
  { key: "activity", label: "Activity" },
  { key: "sign-ins", label: "Sign-ins" },
];

const ACTION_TONE = {
  Schools: "badge-brand",
  Results: "badge-success",
  Events: "badge-neutral",
};

const EMPTY_FILTERS = {
  q: "",
  school: "",
  from: "",
  to: "",
  group: "",
  action: "",
  accountType: "",
  result: "all",
  view: "log",
  inactiveDays: "",
};

/** One exact time with its age beneath, the format every row uses. */
function When({ value }) {
  return (
    <time dateTime={value || undefined} className="block whitespace-nowrap">
      <span className="font-medium text-ink">{formatNepalDateTime(value)}</span>
      <span className="block text-xs text-muted">{formatTimeAgo(value)}</span>
    </time>
  );
}

function Pager({ page, pages, total, onPage }) {
  if (pages <= 1) return <p className="p-3 text-xs text-muted">{total} record{total === 1 ? "" : "s"}</p>;
  return (
    <div className="flex items-center justify-between gap-3 p-3 text-sm">
      <span className="text-muted">{total} records · page {page} of {pages}</span>
      <div className="flex gap-2">
        <button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Newer</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Older</button>
      </div>
    </div>
  );
}

export default function PlatformTrackingPanel({ initialTab = "activity" }) {
  const [tab, setTab] = useState(TABS.some((item) => item.key === initialTab) ? initialTab : "activity");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const setFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page) });
      const keys = tab === "activity"
        ? ["q", "school", "from", "to", "group", "action"]
        : ["q", "school", "from", "to", "accountType", "result", "view", "inactiveDays"];
      keys.forEach((key) => {
        if (filters[key] && filters[key] !== "all") params.set(key, filters[key]);
      });
      const response = await fetch(`/api/admin/${tab === "activity" ? "activity" : "sign-ins"}?${params}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not load tracking data.");
      setData(payload);
    } catch (loadError) {
      setError(loadError.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [filters, page, tab]);

  useEffect(() => {
    // Fetching on filter change is this panel's whole job.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  useEffect(() => {
    fetch("/api/schools/list", { cache: "no-store" })
      .then((response) => (response.ok ? readJson(response) : { schools: [] }))
      .then((payload) => setSchools(payload.schools || []))
      .catch(() => setSchools([]));
  }, []);

  const switchTab = (key) => {
    setTab(key);
    setFilters(EMPTY_FILTERS);
    setSearchText("");
    setPage(1);
    setData(null);
  };

  const actionOptions = useMemo(
    () => Object.entries(PLATFORM_ACTIVITY_ACTIONS).filter(([, meta]) => !filters.group || meta.group === filters.group),
    [filters.group]
  );
  const filtered = Object.entries(filters).some(([key, value]) => value !== EMPTY_FILTERS[key] && key !== "view");
  const trackingSince = data?.summary?.trackingSince || data?.trackingSince;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="tabs" role="tablist" aria-label="Tracking views">
          {TABS.map((item) => (
            <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} className="tab" onClick={() => switchTab(item.key)}>
              {item.key === "activity" ? <Activity aria-hidden="true" size={15} /> : <LogIn aria-hidden="true" size={15} />}
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted">
          {trackingSince && <span>Recording since {formatNepalDateTime(trackingSince, { weekday: false })}</span>}
          <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
            <RefreshCw aria-hidden="true" size={14} /> Refresh
          </button>
        </div>
      </div>

      {tab === "sign-ins" && data?.summary && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile icon={LogIn} label="Successful sign-ins today" value={data.summary.todaySuccess} accent="emerald" />
          <StatTile icon={CircleAlert} label="Failed sign-ins today" value={data.summary.todayFailed} accent="amber" />
          <StatTile icon={Users} label="Accounts active in the last 7 days" value={data.summary.activeAccountsWeek} />
        </div>
      )}
      {tab === "activity" && data && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile icon={Activity} label="Actions recorded today" value={data.today} />
        </div>
      )}

      <section className="card overflow-hidden">
        <form
          className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:flex-wrap lg:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            setFilter("q", searchText);
          }}
        >
          <label className="block min-w-0 flex-1 lg:min-w-64">
            <span className="mb-1.5 block text-2xs font-semibold text-muted">Search</span>
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              onBlur={() => searchText !== filters.q && setFilter("q", searchText)}
              placeholder={tab === "activity" ? "Person, school, event or exam..." : "Name, email, IEMIS, school or IP..."}
              className="input w-full"
            />
          </label>
          <PhoneFilters active={Object.entries(filters).filter(([key, value]) => !["view", "q"].includes(key) && value !== EMPTY_FILTERS[key]).length}>
          <label className="block lg:w-56">
            <span className="mb-1.5 block text-2xs font-semibold text-muted">School</span>
            <select className="input w-full" value={filters.school} onChange={(event) => setFilter("school", event.target.value)}>
              <option value="">All schools</option>
              {schools.map((school) => <option key={school._id} value={school._id}>{school.schoolName || school.email}</option>)}
            </select>
          </label>
          {tab === "activity" ? (
            <>
              <label className="block lg:w-40">
                <span className="mb-1.5 block text-2xs font-semibold text-muted">Area</span>
                <select className="input w-full" value={filters.group} onChange={(event) => { setFilter("group", event.target.value); setFilter("action", ""); }}>
                  <option value="">Everything</option>
                  {PLATFORM_ACTIVITY_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
                </select>
              </label>
              <label className="block lg:w-56">
                <span className="mb-1.5 block text-2xs font-semibold text-muted">Action</span>
                <select className="input w-full" value={filters.action} onChange={(event) => setFilter("action", event.target.value)}>
                  <option value="">All actions</option>
                  {actionOptions.map(([code, meta]) => <option key={code} value={code}>{meta.label}</option>)}
                </select>
              </label>
            </>
          ) : (
            <>
              <label className="block lg:w-44">
                <span className="mb-1.5 block text-2xs font-semibold text-muted">Show</span>
                <select className="input w-full" value={filters.view} onChange={(event) => { setFilter("view", event.target.value); setFilter("result", "all"); setFilter("inactiveDays", ""); }}>
                  <option value="log">Every attempt</option>
                  <option value="accounts">Last sign-in by account</option>
                </select>
              </label>
              <label className="block lg:w-44">
                <span className="mb-1.5 block text-2xs font-semibold text-muted">Account type</span>
                <select className="input w-full" value={filters.accountType} onChange={(event) => setFilter("accountType", event.target.value)}>
                  <option value="">All accounts</option>
                  {Object.entries(ACCOUNT_TYPE_LABELS).filter(([code]) => code !== "UNKNOWN").map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                </select>
              </label>
              {filters.view === "log" ? (
                <label className="block lg:w-36">
                  <span className="mb-1.5 block text-2xs font-semibold text-muted">Result</span>
                  <select className="input w-full" value={filters.result} onChange={(event) => setFilter("result", event.target.value)}>
                    <option value="all">All</option>
                    <option value="success">Signed in</option>
                    <option value="failed">Failed</option>
                  </select>
                </label>
              ) : (
                <label className="block lg:w-44">
                  <span className="mb-1.5 block text-2xs font-semibold text-muted">Inactive</span>
                  <select className="input w-full" value={filters.inactiveDays} onChange={(event) => setFilter("inactiveDays", event.target.value)}>
                    <option value="">Anyone</option>
                    <option value="3">Not seen for 3+ days</option>
                    <option value="7">Not seen for 7+ days</option>
                    <option value="30">Not seen for 30+ days</option>
                  </select>
                </label>
              )}
            </>
          )}
          <label className="block lg:w-40">
            <span className="mb-1.5 block text-2xs font-semibold text-muted">From</span>
            <input type="date" className="input w-full" value={filters.from} onChange={(event) => setFilter("from", event.target.value)} />
          </label>
          <label className="block lg:w-40">
            <span className="mb-1.5 block text-2xs font-semibold text-muted">To</span>
            <input type="date" className="input w-full" value={filters.to} onChange={(event) => setFilter("to", event.target.value)} />
          </label>
          {filtered && (
            <button type="button" className="btn btn-secondary" onClick={() => { setFilters({ ...EMPTY_FILTERS, view: filters.view }); setSearchText(""); setPage(1); }}>
              Clear
            </button>
          )}
          </PhoneFilters>
        </form>

        {error && <div className="p-4"><AlertBanner type="error" message={error} /></div>}

        <div className="overflow-x-auto">
          {tab === "activity" && <ActivityTable items={data?.items || []} />}
          {tab === "sign-ins" && filters.view === "log" && <SignInLogTable items={data?.items || []} />}
          {tab === "sign-ins" && filters.view === "accounts" && <AccountTable items={data?.items || []} />}
          {loading && <p className="p-5 text-sm text-muted">Loading...</p>}
          {!loading && !error && data?.items?.length === 0 && (
            <p className="p-5 text-sm text-muted">
              {filtered ? "Nothing matches these filters." : "Nothing recorded yet. Entries appear here from the moment this update went live."}
            </p>
          )}
        </div>
        {data && data.total > 0 && <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </section>
    </div>
  );
}

function ActivityTable({ items }) {
  if (!items.length) return null;
  return (
    <table className="phone-rows w-full min-w-[900px] text-left text-sm text-ink">
      <thead className="bg-surface text-xs text-subtle">
        <tr><th className="p-3">When</th><th className="p-3">What happened</th><th className="p-3">Done by</th><th className="p-3">School</th></tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-b border-line align-top hover:bg-surface-2">
            <td data-label="When" className="p-3"><When value={item.createdAt} /></td>
            <td data-cell="main" className="p-3">
              <span className={`badge ${ACTION_TONE[PLATFORM_ACTIVITY_ACTIONS[item.action]?.group] || "badge-neutral"}`}>{activityLabel(item.action)}</span>
              <span className="mt-1 block">{item.summary}</span>
            </td>
            <td data-label="Done by" className="p-3">
              {item.actor.name || "Unknown"}
              <span className="block text-xs text-muted">{accountTypeLabel(item.actor.role)}{item.ip ? ` · ${item.ip}` : ""}</span>
            </td>
            <td data-label="School" className="p-3">{item.schoolName || <span className="text-muted">Platform</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SignInLogTable({ items }) {
  if (!items.length) return null;
  return (
    <table className="phone-rows w-full min-w-[1000px] text-left text-sm text-ink">
      <thead className="bg-surface text-xs text-subtle">
        <tr><th className="p-3">When</th><th className="p-3">Result</th><th className="p-3">Account</th><th className="p-3">Signed in with</th><th className="p-3">School</th><th className="p-3">Device</th></tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-b border-line align-top hover:bg-surface-2">
            <td data-label="When" className="p-3"><When value={item.createdAt} /></td>
            <td data-label="Result" className="p-3">
              {item.success
                ? <span className="badge badge-success">Signed in</span>
                : <><span className="badge badge-danger">Failed</span><span className="mt-1 block max-w-56 text-xs text-muted">{item.failureReason}</span></>}
            </td>
            <td data-cell="main" className="p-3">
              {item.name || <span className="text-muted">No matching account</span>}
              <span className="block text-xs text-muted">{accountTypeLabel(item.accountType)}</span>
            </td>
            <td data-label="Signed in with" className="p-3">
              <span className="break-all">{item.identifier || "-"}</span>
              <span className="block text-xs text-muted">{item.method}</span>
            </td>
            <td data-label="School" className="p-3">{item.schoolName || <span className="text-muted">-</span>}</td>
            <td data-label="Device" className="p-3">
              {item.device || "-"}
              <span className="block text-xs text-muted">{item.ip}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AccountTable({ items }) {
  if (!items.length) return null;
  return (
    <table className="phone-rows w-full min-w-[1000px] text-left text-sm text-ink">
      <thead className="bg-surface text-xs text-subtle">
        <tr><th className="p-3">Account</th><th className="p-3">School</th><th className="p-3">Last sign-in</th><th className="p-3">Sign-ins</th><th className="p-3">First seen</th><th className="p-3">Last device</th></tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-b border-line align-top hover:bg-surface-2">
            <td data-cell="main" className="p-3">
              {item.name || "Unnamed"}
              <span className="block text-xs text-muted">{accountTypeLabel(item.accountType)} · <span className="break-all">{item.identifier}</span></span>
            </td>
            <td data-label="School" className="p-3">{item.schoolName || <span className="text-muted">-</span>}</td>
            <td data-label="Last sign-in" className="p-3"><When value={item.lastAt} /></td>
            <td data-label="Sign-ins" className="p-3 tabular-nums">{item.count}</td>
            <td data-label="First seen" className="p-3"><When value={item.firstAt} /></td>
            <td data-label="Last device" className="p-3">
              {item.device || "-"}
              <span className="block text-xs text-muted">{item.ip}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
