"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { askConfirm } from "@pravyo/ui/dialogs";
import { formatDate } from "@pravyo/core/nepaliDate";
import { Meter, PeriodBars, number } from "@/components/admin/PeriodChart";
import AlertBanner from "@/components/ui/AlertBanner";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { pageName, SEARCH_RANGES } from "@/lib/googleSearch/ranges";
import { spanName } from "@/lib/shared/periods";

const PROBLEMS = {
  refused: "Google was not connected, because it was not allowed on Google's page.",
  unticked: "Google did not give permission to read the numbers. Connect again and tick the Search Console box.",
  "no-site": "That Google account does not have praavyo.com in Search Console. Connect again with the account that owns it.",
  failed: "Google could not be connected. Please try again.",
};
const percent = (value) => `${(value * 100).toFixed(1)}%`;
const place = (value) => (value === null ? "–" : value.toFixed(1));
const day = (value, calendar) => formatDate(new Date(value.length === 10 ? `${value}T12:00:00` : value), calendar);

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
function Ranking({ title, rows, empty }) {
  const sorted = [...rows].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
  const most = Math.max(...rows.map(({ impressions }) => impressions), 1);
  return (
    <section className="card p-4" aria-label={title}>
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {!rows.length && <p className="mt-2 text-sm text-muted">{empty}</p>}
      <ul className="m-0 mt-3 list-none space-y-3 p-0 text-sm">
        {sorted.map(({ name, clicks, impressions, position }) => (
          <li key={name}>
            <p className="break-words font-medium text-ink">{name}</p>
            <p className="text-muted">{number(clicks)} clicked&nbsp;· seen {number(impressions)}&nbsp;· place {place(position)}</p>
            <Meter value={impressions} most={most} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SitemapLine({ sitemap, calendar }) {
  if (!sitemap) return <AlertBanner type="warning" title="Google does not have the sitemap yet" message="In Search Console, open Sitemaps and submit https://www.praavyo.com/sitemap.xml" />;
  if (sitemap.errors) return <AlertBanner type="warning" title={`Google found ${number(sitemap.errors)} errors in the sitemap`} message="Search Console shows them under Sitemaps." />;
  return <p className="text-sm text-muted">{sitemap.readAt ? `Google read the sitemap on ${day(sitemap.readAt, calendar)}: ${number(sitemap.pages)} pages.` : "The sitemap is sent. Google has not read it yet."}</p>;
}

export function SearchNumbers({ tab, data, calendar }) {
  const range = SEARCH_RANGES[tab];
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
        <Ranking title="What people searched" rows={data.searches} empty="No searches yet. Google hides searches made by very few people." />
        <Ranking title="Pages people found" rows={data.pages} empty="No pages yet." />
        <Ranking title="Countries" rows={data.countries} empty="No countries yet." />
        <Ranking title="Devices" rows={data.devices} empty="No devices yet." />
      </div>
      <SitemapLine sitemap={data.sitemap} calendar={calendar} />
    </div>
  );
}

/** One page, and what Google says of it once asked. */
export function PageLine({ url, answer, calendar }) {
  return (
    <li className="flex items-start justify-between gap-3 p-4 text-sm">
      <div className="min-w-0">
        <p className="break-all font-medium text-ink">{pageName(url)}</p>
        {answer?.words && <p className="text-muted">{answer.words}{answer.visitedAt && `\u00a0· Google visited ${day(answer.visitedAt, calendar)}`}</p>}
        {answer?.error && <p className="text-danger">{answer.error}</p>}
      </div>
      {answer && !answer.error && <span className={`badge shrink-0 ${answer.found ? "badge-success" : "badge-warning"}`}>{answer.found ? "In Google" : "Not yet"}</span>}
      {!answer && <span className="skeleton h-6 w-16 shrink-0" />}
    </li>
  );
}

const FIRST = 20;

/** Google is asked about one page at a time, so a few at once and more only when wanted. */
function PagesInGoogle({ pages, calendar }) {
  const [count, setCount] = useState(FIRST);
  const [answers, setAnswers] = useState({});
  useEffect(() => {
    let live = true;
    const waiting = pages.slice(count - FIRST, count);
    const worker = async () => {
      while (live && waiting.length) {
        const url = waiting.shift();
        const answer = await sendJson("GET", `/api/admin/google-search/pages?page=${encodeURIComponent(url)}`).catch((reason) => ({ error: reason.message }));
        if (live) setAnswers((now) => ({ ...now, [url]: answer }));
      }
    };
    for (let at = 0; at < 4; at += 1) worker();
    return () => { live = false; };
  }, [pages, count]);
  const asked = Object.values(answers).filter(({ error }) => !error);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-body" aria-live="polite"><strong className="text-ink">{asked.filter(({ found }) => found).length} of {asked.length}</strong> checked pages are in Google. Praavyo has {number(pages.length)} public pages.</p>
      <ul className="card m-0 list-none divide-y divide-line p-0">
        {pages.slice(0, count).map((url) => <PageLine key={url} url={url} answer={answers[url]} calendar={calendar} />)}
      </ul>
      {count < pages.length && <button type="button" className="btn btn-secondary w-full" onClick={() => setCount(count + FIRST)}>Check {Math.min(FIRST, pages.length - count)} more</button>}
    </div>
  );
}

/** Super Admin → Google Search: `tab` is a key of SEARCH_RANGES, or "pages". */
export default function GoogleSearchPanel({ tab, problem }) {
  const router = useRouter();
  const { calendar } = useCalendarPreference();
  const { answer, error, again } = useAnswer(tab === "pages" ? "/api/admin/google-search/pages" : `/api/admin/google-search?tab=${tab}`);
  const [failed, setFailed] = useState("");
  const leave = async () => {
    if (!(await askConfirm({ title: "Disconnect Google?", message: "Praavyo stops showing the numbers from Google. You can connect again later.", confirmLabel: "Disconnect" }))) return;
    try {
      await sendJson("DELETE", "/api/admin/google-search");
      router.replace("/admin/google-search");
      again();
    } catch (reason) {
      setFailed(reason.message);
    }
  };
  const ready = answer?.state === "ready";
  return (
    <div className="space-y-4">
      <h1 className="sr-only">Google Search</h1>
      {problem && !ready && <AlertBanner type="error" message={PROBLEMS[problem] || PROBLEMS.failed} />}
      {(error || failed) && <AlertBanner type="error" message={error || failed} action={error && <button type="button" className="btn btn-secondary btn-sm" onClick={again}>Try again</button>} />}
      {!answer && !error && <div className="card space-y-3 p-4">{[1, 2, 3, 4].map((line) => <div key={line} className="skeleton h-10 w-full" />)}</div>}
      {answer && !ready && <ConnectGoogle state={answer.state} />}
      {ready && (tab === "pages" ? <PagesInGoogle pages={answer.pages} calendar={calendar} /> : <SearchNumbers tab={tab} data={answer} calendar={calendar} />)}
      {ready && <p className="text-center"><button type="button" className="btn btn-ghost btn-sm" onClick={leave}>Disconnect Google</button></p>}
    </div>
  );
}
