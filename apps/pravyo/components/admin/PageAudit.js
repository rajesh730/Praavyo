"use client";

import { useEffect, useState } from "react";
import { CircleCheck, RefreshCw } from "lucide-react";
import { number } from "@/components/admin/PeriodChart";
import AlertBanner from "@/components/ui/AlertBanner";
import { sendJson } from "@/lib/client/sendJson";
import { auditReport } from "@/lib/googleSearch/pageAudit";
import { pageName } from "@/lib/googleSearch/ranges";

function Problem({ problem: { title, fix, first, pages } }) {
  return (
    <details className="card p-4 text-sm">
      <summary className="cursor-pointer">
        <span className="font-semibold text-ink">{title}</span>{" "}
        <span className={`badge ${first ? "badge-danger" : "badge-warning"}`}>{number(pages.length)} {pages.length === 1 ? "page" : "pages"}</span>
        <span className="mt-1 block text-body">{fix}</span>
      </summary>
      <ul className="m-0 mt-3 list-none divide-y divide-line border-t border-line p-0">
        {pages.map(({ url, title: name, about }) => (
          <li key={url} className="py-2">
            <p className="break-words font-medium text-ink">{name || pageName(url)}</p>
            <p className="break-all text-muted">{pageName(url)}</p>
            {about && <p className="line-clamp-2 text-muted">{about}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function AuditReport({ pages }) {
  const { good, problems, passed, checks } = auditReport(pages);
  const parts = [["Fix first", problems.filter(({ first }) => first)], ["Can be better", problems.filter(({ first }) => !first)]];
  return (
    <div className="flex flex-col gap-4">
      <dl className="m-0 grid grid-cols-2 gap-3">
        <div className="card p-4"><dt className="text-sm text-muted">Pages with nothing to fix</dt><dd className="m-0 text-2xl font-bold tabular-nums text-ink">{number(good)} of {number(pages.length)}</dd></div>
        <div className="card p-4"><dt className="text-sm text-muted">Checks all pages pass</dt><dd className="m-0 text-2xl font-bold tabular-nums text-ink">{number(passed)} of {number(checks)}</dd></div>
      </dl>
      {!problems.length && <p className="card flex items-center gap-2 p-4 text-sm font-medium text-ink"><CircleCheck size={20} className="shrink-0 text-success" aria-hidden /> Every page is ready for Google.</p>}
      {parts.map(([name, found]) => found.length > 0 && (
        <section key={name} className="space-y-3" aria-label={name}>
          <h2 className="text-base font-semibold text-ink">{name}</h2>
          {found.map((problem) => <Problem key={problem.name} problem={problem} />)}
        </section>
      ))}
    </div>
  );
}

/** Super Admin → Google Search → Audit: opens every public page and says what to improve. */
export default function PageAudit() {
  const [round, setRound] = useState(0);
  const [{ pages, total, done, error }, setState] = useState({ pages: [], total: 0 });
  useEffect(() => {
    let live = true;
    (async () => {
      let found = [];
      try {
        for (let more = true; more && live;) {
          const answer = await sendJson("GET", `/api/admin/google-search/audit?from=${found.length}`);
          found = [...found, ...answer.pages];
          more = answer.pages.length > 0 && found.length < answer.total;
          if (live) setState({ pages: found, total: answer.total, done: !more });
        }
      } catch (reason) {
        if (live) setState({ pages: found, total: found.length, error: reason.message });
      }
    })();
    return () => { live = false; };
  }, [round]);
  const again = () => { setState({ pages: [], total: 0 }); setRound(round + 1); };
  return (
    <div className="space-y-4">
      <h1 className="sr-only">Audit</h1>
      {error && <AlertBanner type="error" message={error} />}
      {!done && !error && <p className="card p-4 text-sm text-body" role="status">Checking the public pages{total > 0 && `: ${number(pages.length)} of ${number(total)}`}…</p>}
      {done && <AuditReport pages={pages} />}
      {(done || error) && <button type="button" className="btn btn-secondary" onClick={again}><RefreshCw size={16} aria-hidden /> Check again</button>}
    </div>
  );
}
