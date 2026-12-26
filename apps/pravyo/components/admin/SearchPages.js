"use client";

import { number } from "@/components/admin/PeriodChart";
import { day, PageGroup, PageRow, Tile } from "@/components/admin/SearchParts";
import { indexReport } from "@/lib/googleSearch/indexReasons";
import { pageName } from "@/lib/googleSearch/ranges";

function Row({ page: { url, google, audit, lostAt }, calendar }) {
  return (
    <PageRow url={url} title={audit?.title}>
      <p className="text-muted">{google.visitedAt ? `Google visited ${day(google.visitedAt, calendar)}` : "Google has not visited"}</p>
      {lostAt && <p className="font-medium text-danger">Google had it before {day(lostAt, calendar)}</p>}
      {google.instead && <p className="break-all text-warning">Google shows {pageName(google.instead)} instead</p>}
      {google.gave && !google.instead && <p className="text-muted">Google still has an older version. It reads the page again by itself.</p>}
      {google.faults?.map((fault) => <p key={fault} className="text-warning">{fault}</p>)}
      {google.link && <a href={google.link} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center font-semibold text-brand hover:underline">{google.found ? "Open in Search Console" : "Ask Google to visit"}</a>}
    </PageRow>
  );
}

/** Super Admin → Google Search → Pages: which pages Google has, and why not the others. */
export default function SearchPages({ pages, calendar }) {
  const { found, missing, unasked, groups } = indexReport(pages);
  const row = (page) => <Row key={page.url} page={page} calendar={calendar} />;
  const parts = [["Needs work", groups.filter(({ fix }) => fix)], ["Google needs time", groups.filter(({ fix }) => !fix)]];
  return (
    <div className="flex flex-col gap-4">
      <dl className="m-0 grid grid-cols-2 gap-3">
        <Tile name="In Google" value={`${number(found.length)} of ${number(pages.length)}`} />
        <Tile name="Not in Google" value={number(missing)}>{unasked > 0 && `${number(unasked)} not checked yet`}</Tile>
      </dl>
      {parts.map(([name, list]) => list.length > 0 && (
        <section key={name} className="space-y-3" aria-label={name}>
          <h2 className="text-base font-semibold text-ink">{name}</h2>
          {list.map((group) => <PageGroup key={group.name} title={group.title} tone={group.fix ? "danger" : "warning"} text={group.why} todo={group.todo} pages={group.pages}>{row}</PageGroup>)}
        </section>
      ))}
      {missing > 0 && <p className="text-sm text-muted">“Ask Google to visit” opens Search Console: press Request indexing there. Google allows only a few each day.</p>}
      {found.length > 0 && <PageGroup title="In Google" tone="success" pages={found}>{row}</PageGroup>}
    </div>
  );
}
