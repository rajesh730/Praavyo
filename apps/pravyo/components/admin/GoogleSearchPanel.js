"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { askConfirm } from "@pravyo/ui/dialogs";
import useShowMore from "@pravyo/ui/showMore";
import { Meter, PeriodBars, number } from "@/components/admin/PeriodChart";
import { AuditReport, LiveSiteChecks } from "@/components/admin/PageAudit";
import SearchOverview from "@/components/admin/SearchOverview";
import SearchPages from "@/components/admin/SearchPages";
import { CheckLine, Loading } from "@/components/admin/SearchParts";
import SearchSpeed from "@/components/admin/SearchSpeed";
import AlertBanner from "@/components/ui/AlertBanner";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import useSearchPages from "@/lib/client/useSearchPages";
import { SEARCH_RANGES } from "@/lib/googleSearch/ranges";
import { spanName } from "@/lib/shared/periods";

const PROBLEMS = {
  refused: "Google was not connected, because it was not allowed on Google's page.",
  unticked: "Google did not give permission to read the numbers. Connect again and tick the Search Console box.",
  "no-site": "That Google account does not have praavyo.com in Search Console. Connect again with the account that owns it.",
  failed: "Google could not be connected. Please try again.",
};
const percent = (value) => `${(value * 100).toFixed(1)}%`;
const place = (value) => (value === null ? "–" : value.toFixed(1));

/** Before the first connection, or when Google no longer accepts the old one. */
export function ConnectGoogle({ state }) {
  return (
    <section className="card p-6 text-center">
      <h2 className="text-lg font-semibold text-ink">{state === "expired" ? "Connect Google again" : "Connect Google"}</h2>
      {state === "off" ? (
        <p className="mx-auto mt-2 max-w-lg text-sm text-body">The server does not have GOOGLE_SEARCH_CLIENT_ID and GOOGLE_SEARCH_CLIENT_SECRET yet. Add both in Vercel and redeploy.</p>
      ) : (
        <>
          <p className="mx-auto mt-2 max-w-lg text-sm text-body">Sign in with the Google account that owns praavyo.com in Search Console. Praavyo can only read the numbers.</p>
          {/* A full page load: this address answers with a redirect to Google. */}
          <a href="/api/admin/google-search/connect" className="btn btn-primary mt-4">Connect Google</a>
        </>
      )}
    </section>
  );
}

function Total({ name, value, before, hint }) {
  return (
    <div className="card p-4">
      <dt className="text-sm text-muted">{name}</dt>
      <dd className="m-0 text-2xl font-bold tabular-nums text-ink">{value}</dd>
      <dd className="m-0 text-sm text-muted">Before: {before}</dd>
      {hint && <dd className="m-0 text-xs text-muted">{hint}</dd>}
    </div>
  );
}

/** One list, with the most seen first. */
function Ranking({ title, hint, rows, empty }) {
  const sorted = [...rows].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
  const [shown, more] = useShowMore(sorted);
  const most = Math.max(...rows.map(({ impressions }) => impressions), 1);
  return (
    <section className="card p-4" aria-label={title}>
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {hint && <p className="mt-1 text-sm text-body">{hint}</p>}
      {!rows.length && <p className="mt-2 text-sm text-muted">{empty}</p>}
      <ul className="m-0 mt-3 list-none space-y-3 p-0 text-sm">
        {shown.map(({ name, clicks, impressions, position, was }) => (
          <li key={name}>
            <p className="break-words font-medium text-ink">{name}</p>
            <p className="text-muted">{number(clicks)} clicked&nbsp;· seen {number(impressions)}&nbsp;· place {place(position)}{was ? ` (before ${place(was)})` : ""}</p>
            <Meter value={impressions} most={most} />
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}

export function SearchNumbers({ range: chosenRange, data, calendar }) {
  const range = SEARCH_RANGES[chosenRange];
  const [measure, setMeasure] = useState("impressions");
  const [picked, setPicked] = useState(null);
  const { total, before, spans } = data;
  const chosen = spans.find(({ start }) => start === picked) || spans.at(-1);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{spanName("week", data, calendar)}. Google sends its numbers about 3 days late.</p>
      <dl className="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Total name="Clicked" value={number(total.clicks)} before={number(before.clicks)} />
        <Total name="Seen in Google" value={number(total.impressions)} before={number(before.impressions)} />
        <Total name="Clicked when seen" value={percent(total.ctr)} before={percent(before.ctr)} />
        <Total name="Average place" value={place(total.position)} before={place(before.position)} hint="1 is the top" />
      </dl>
      <section className="card space-y-4 p-4" aria-label={range.bar === "week" ? "Each week" : "Each day"}>
        <select aria-label="What to show" className="w-64 max-sm:w-full" value={measure} onChange={(event) => setMeasure(event.target.value)}>
          <option value="impressions">Seen in Google</option>
          <option value="clicks">Clicked</option>
        </select>
        <PeriodBars kind={range.bar} spans={spans.map((span) => ({ ...span, value: span[measure] }))} name={measure === "clicks" ? "Clicked" : "Seen in Google"} chosen={chosen.start} onChoose={setPicked} calendar={calendar} />
      </section>
      <div className="grid items-start gap-3 md:grid-cols-2">
        {data.close.length > 0 && <Ranking title="Close to the top" hint="Praavyo is on the first two pages for these. A better title and more text can move it up." rows={data.close} />}
        {data.unclicked.length > 0 && <Ranking title="Seen, but not clicked" hint="Write a title and an introduction that make people want to open these." rows={data.unclicked} />}
        <Ranking title="What people searched" rows={data.searches} empty="No searches yet. Google hides searches made by very few people." />
        <Ranking title="Pages people found" rows={data.pages} empty="No pages yet." />
        <Ranking title="Countries" rows={data.countries} empty="No countries yet." />
        <Ranking title="Devices" rows={data.devices} empty="No devices yet." />
      </div>
    </div>
  );
}

function Performance({ calendar }) {
  const [range, setRange] = useState("month");
  const { answer, error, again } = useAnswer(`/api/admin/google-search?range=${range}`);
  return (
    <div className="flex flex-col gap-4">
      <select aria-label="Which time" className="w-64 max-sm:w-full" value={range} onChange={(event) => setRange(event.target.value)}>
        {Object.entries(SEARCH_RANGES).map(([key, { label }]) => <option key={key} value={key}>Last {label}</option>)}
      </select>
      {error && <AlertBanner type="error" message={error} action={<button type="button" className="btn btn-secondary btn-sm" onClick={again}>Try again</button>} />}
      {!answer && !error && <Loading />}
      {answer?.state === "ready" && <SearchNumbers key={answer.start} range={answer.range} data={answer} calendar={calendar} />}
      {answer && answer.state !== "ready" && <ConnectGoogle state={answer.state} />}
    </div>
  );
}

function Overview({ pages, site, calendar }) {
  const { answer, error } = useAnswer("/api/admin/google-search?range=month");
  return (
    <>
      {error && <AlertBanner type="error" message={error} />}
      <SearchOverview pages={pages} site={site} numbers={answer?.state === "ready" ? answer : null} calendar={calendar} />
    </>
  );
}

/** Overview, Pages, Audit and Speed all speak of the same checked pages. */
function Checked({ tab, calendar }) {
  const { answer, left, error, again, put } = useSearchPages();
  if (!answer) return error ? <AlertBanner type="error" message={error} /> : <Loading />;
  const { state, site, canMeasure, pages } = answer;
  if (state !== "ready" && (tab === "overview" || tab === "pages")) return <ConnectGoogle state={state} />;
  if (tab === "speed") return <SearchSpeed pages={pages} canMeasure={canMeasure} put={put} calendar={calendar} />;
  const audited = pages.filter(({ audit }) => audit);
  return (
    <div className="flex flex-col gap-4">
      <CheckLine pages={pages} left={left} error={error} again={again} />
      {tab === "overview" && <Overview pages={pages} site={site} calendar={calendar} />}
      {tab === "pages" && <SearchPages pages={pages} calendar={calendar} />}
      {tab === "audit" && audited.length > 0 && <AuditReport pages={audited.map(({ audit, alone }) => ({ ...audit, alone }))} />}
      {tab === "audit" && !left && <LiveSiteChecks />}
    </div>
  );
}

/** Super Admin → Google Search. `tab`: see searchTab in lib/googleSearch/ranges.js. */
export default function GoogleSearchPanel({ tab, problem }) {
  const router = useRouter();
  const { calendar } = useCalendarPreference();
  const [failed, setFailed] = useState("");
  const [round, setRound] = useState(0);
  const leave = async () => {
    if (!(await askConfirm({ title: "Disconnect Google?", message: "Praavyo stops showing the numbers from Google. You can connect again later.", confirmLabel: "Disconnect" }))) return;
    try {
      await sendJson("DELETE", "/api/admin/google-search");
      router.replace("/admin/google-search");
      setRound(round + 1);
    } catch (reason) {
      setFailed(reason.message);
    }
  };
  return (
    <div className="space-y-4">
      <h1 className="sr-only">Google Search</h1>
      {problem && <AlertBanner type="error" message={PROBLEMS[problem] || PROBLEMS.failed} />}
      {failed && <AlertBanner type="error" message={failed} />}
      {tab === "performance" ? <Performance key={round} calendar={calendar} /> : <Checked key={round} tab={tab} calendar={calendar} />}
      {tab === "overview" && <p className="text-center"><button type="button" className="btn btn-ghost btn-sm" onClick={leave}>Disconnect Google</button></p>}
    </div>
  );
}
