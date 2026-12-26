"use client";

import Link from "next/link";
import { ChevronRight, CircleCheck } from "lucide-react";
import { number } from "@/components/admin/PeriodChart";
import { day, pagesText, Tile } from "@/components/admin/SearchParts";
import { indexReport } from "@/lib/googleSearch/indexReasons";
import { auditReport } from "@/lib/googleSearch/pageAudit";
import { pageName } from "@/lib/googleSearch/ranges";

const HOME = "/admin/google-search";
const ONLY_THERE = [["Who links to Praavyo", "links"], ["Penalties from Google", "manual-actions"], ["Security warnings", "security-issues"], ["Speed for real visitors", "core-web-vitals"], ["Removed pages", "removals"]];

/** What someone has to do, the most urgent first: [{ title, page, more, tone, href }]; `page` names it when there is only one. */
export function searchTasks(pages) {
  const { groups } = indexReport(pages);
  const { problems } = auditReport(pages.filter(({ audit }) => audit).map(({ audit, alone }) => ({ ...audit, alone })));
  const lost = pages.filter(({ lostAt }) => lostAt);
  const task = (title, list, tone, tab) => ({ title, page: list.length === 1 ? pageName(list[0].url) : "", more: pagesText(list.length), tone, href: `${HOME}?tab=${tab}` });
  return [
    ...(lost.length ? [task("Fell out of Google", lost, "danger", "pages")] : []),
    ...problems.filter(({ first }) => first).map(({ title, pages: list }) => task(title, list, "danger", "audit")),
    ...groups.filter(({ fix }) => fix).map(({ title, pages: list }) => task(title, list, "danger", "pages")),
    ...problems.filter(({ first }) => !first).map(({ title, pages: list }) => task(title, list, "warning", "audit")),
  ];
}

export function SitemapCard({ sitemap, calendar }) {
  const text = !sitemap
    ? "Google does not have it yet. In Search Console, open Sitemaps and submit https://www.praavyo.com/sitemap.xml"
    : sitemap.readAt ? `Google read ${pagesText(sitemap.pages)} on ${day(sitemap.readAt, calendar)}: ${number(sitemap.errors)} errors, ${number(sitemap.warnings)} warnings.` : "It is sent. Google has not read it yet.";
  return <section className="card p-4 text-sm" aria-label="Sitemap"><h2 className="text-base font-semibold text-ink">Sitemap{(!sitemap || sitemap.errors > 0) && <span className="badge badge-danger ml-2">Needs work</span>}</h2><p className="mt-1 break-words text-body">{text}</p></section>;
}

/** Super Admin → Google Search: how it stands, and what to do next. */
export default function SearchOverview({ pages, site, numbers, calendar }) {
  const { found, missing, groups } = indexReport(pages);
  const audited = pages.filter(({ audit }) => audit);
  const { good } = auditReport(audited.map(({ audit, alone }) => ({ ...audit, alone })));
  const tasks = searchTasks(pages);
  const waiting = groups.filter(({ fix }) => !fix).reduce((sum, { pages: list }) => sum + list.length, 0);
  return (
    <div className="flex flex-col gap-4">
      <dl className="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile name="Pages in Google" value={`${number(found.length)} of ${number(pages.length)}`}>{missing > 0 && waiting > 0 && `${number(waiting)} waiting for Google`}</Tile>
        <Tile name="Pages with nothing to fix" value={`${number(good)} of ${number(audited.length)}`} />
        <Tile name="Seen in 28 days" value={numbers ? number(numbers.total.impressions) : "–"}>{numbers && `Before: ${number(numbers.before.impressions)}`}</Tile>
        <Tile name="Clicked in 28 days" value={numbers ? number(numbers.total.clicks) : "–"}>{numbers && `Before: ${number(numbers.before.clicks)}`}</Tile>
      </dl>
      <section className="space-y-3" aria-label="What to do">
        <h2 className="text-base font-semibold text-ink">What to do</h2>
        {tasks.length ? (
          <ul className="list m-0 list-none divide-y divide-line p-0">
            {tasks.map(({ title, page, more, tone, href }) => (
              <li key={title}><Link href={href} className="list-row"><span className="min-w-0 flex-1"><span className="block font-medium text-ink">{title}</span>{page && <span className="block break-all text-sm text-muted">{page}</span>}</span><span className={`badge shrink-0 badge-${tone}`}>{more}</span><ChevronRight aria-hidden /></Link></li>
            ))}
          </ul>
        ) : <p className="card flex items-center gap-2 p-4 text-sm font-medium text-ink"><CircleCheck size={20} className="shrink-0 text-success" aria-hidden /> Nothing to do now.</p>}
      </section>
      {numbers && <SitemapCard sitemap={numbers.sitemap} calendar={calendar} />}
      {site && (
        <section className="card p-4 text-sm" aria-label="Only in Search Console">
          <h2 className="text-base font-semibold text-ink">Only in Search Console</h2>
          <p className="mt-1 text-body">Google shows these only on its own page.</p>
          <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
            {ONLY_THERE.map(([name, part]) => <li key={part}><a className="btn btn-secondary btn-sm" target="_blank" rel="noreferrer" href={`https://search.google.com/search-console/${part}?resource_id=${encodeURIComponent(site)}`}>{name}</a></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
