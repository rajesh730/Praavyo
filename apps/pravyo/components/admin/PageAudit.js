"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { number } from "@/components/admin/PeriodChart";
import { PageGroup, PageRow, Tile } from "@/components/admin/SearchParts";
import AlertBanner from "@/components/ui/AlertBanner";
import useAnswer from "@/lib/client/useAnswer";
import { auditReport } from "@/lib/googleSearch/pageAudit";
import { pageName } from "@/lib/googleSearch/ranges";

/** `pages`: what auditPage says of each, with `alone`. */
export function AuditReport({ pages }) {
  const { good, problems, passed, checks } = auditReport(pages);
  const parts = [["Fix first", problems.filter(({ first }) => first)], ["Can be better", problems.filter(({ first }) => !first)]];
  return (
    <div className="flex flex-col gap-4">
      <dl className="m-0 grid grid-cols-2 gap-3">
        <Tile name="Pages with nothing to fix" value={`${number(good)} of ${number(pages.length)}`} />
        <Tile name="Checks all pages pass" value={`${number(passed)} of ${number(checks)}`} />
      </dl>
      {!problems.length && <p className="card flex items-center gap-2 p-4 text-sm font-medium text-ink"><CircleCheck size={20} className="shrink-0 text-success" aria-hidden /> Every page is ready for Google.</p>}
      {parts.map(([name, found]) => found.length > 0 && (
        <section key={name} className="space-y-3" aria-label={name}>
          <h2 className="text-base font-semibold text-ink">{name}</h2>
          {found.map(({ name: problem, title, fix, first, pages: list }) => (
            <PageGroup key={problem} title={title} tone={first ? "danger" : "warning"} text={fix} pages={list}>
              {(page) => <PageRow key={page.url} url={page.url} title={page.title}>{page.about && <p className="line-clamp-2 text-muted">{page.about}</p>}</PageRow>}
            </PageGroup>
          ))}
        </section>
      ))}
    </div>
  );
}

export function SiteChecks({ checks, links }) {
  return (
    <section className="space-y-3" aria-label="The whole site">
      <h2 className="text-base font-semibold text-ink">The whole site</h2>
      <ul className="card m-0 list-none divide-y divide-line p-0 text-sm">
        {checks.map(({ name, ok, fix }) => (
          <li key={name} className="flex items-start gap-3 p-4">
            {ok ? <CircleCheck size={20} className="shrink-0 text-success" aria-label="Good" /> : <CircleX size={20} className="shrink-0 text-danger" aria-label="Not good" />}
            <span className="min-w-0"><span className="font-medium text-ink">{name}</span>{!ok && <span className="block text-body">{fix}</span>}</span>
          </li>
        ))}
        {links.map(({ link, from }) => <li key={link} className="p-4"><p className="break-all font-medium text-danger">{link}</p><p className="break-all text-muted">On {from.map(pageName).join(", ")}</p></li>)}
      </ul>
    </section>
  );
}

/** Asked when the pages are read, because it follows the links found on them. */
export function LiveSiteChecks() {
  const { answer, error } = useAnswer("/api/admin/google-search/site");
  if (error) return <AlertBanner type="error" message={error} />;
  return answer ? <SiteChecks {...answer} /> : <p className="card p-4 text-sm text-body" role="status">Checking the whole site…</p>;
}
