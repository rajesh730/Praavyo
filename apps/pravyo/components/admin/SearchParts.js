"use client";

import { RefreshCw } from "lucide-react";
import { formatDate } from "@pravyo/core/nepaliDate";
import useShowMore from "@pravyo/ui/showMore";
import { number } from "@/components/admin/PeriodChart";
import AlertBanner from "@/components/ui/AlertBanner";
import { pageName } from "@/lib/googleSearch/ranges";

/** Small parts that the tabs of Super Admin → Google Search share. */
export const day = (value, calendar) => formatDate(new Date(value.length === 10 ? `${value}T12:00:00` : value), calendar);
export const pagesText = (count) => `${number(count)} ${count === 1 ? "page" : "pages"}`;

export function Tile({ name, value, children }) {
  return (
    <div className="card p-4">
      <dt className="text-sm text-muted">{name}</dt>
      <dd className="m-0 text-2xl font-bold tabular-nums text-ink">{value}</dd>
      {children && <dd className="m-0 text-sm text-muted">{children}</dd>}
    </div>
  );
}

/** One page in a list: its title, its address, and what there is to say of it. */
export function PageRow({ url, title, children }) {
  return (
    <li className="py-3">
      <p className="break-words font-medium text-ink">{title || pageName(url)}</p>
      {title && <p className="break-all text-muted">{pageName(url)}</p>}
      {children}
    </li>
  );
}

/** Pages with the same thing to say of them, folded. */
export function PageGroup({ title, tone, text, todo, pages, children }) {
  const [shown, more] = useShowMore(pages);
  return (
    <details className="card p-4 text-sm">
      <summary className="cursor-pointer">
        <span className="font-semibold text-ink">{title}</span>{" "}
        <span className={`badge badge-${tone}`}>{pagesText(pages.length)}</span>
        {text && <span className="mt-1 block text-body">{text}</span>}
        {todo && <span className="mt-1 block text-body"><strong className="text-ink">What to do:</strong> {todo}</span>}
      </summary>
      <ul className="m-0 mt-3 list-none divide-y divide-line border-t border-line p-0">{shown.map(children)}</ul>
      {more}
    </details>
  );
}

/** How far the check is, and the button to check everything now. */
export function CheckLine({ pages, left, error, again }) {
  return (
    <>
      {error && <AlertBanner type="error" message={error} />}
      {left > 0
        ? <p className="card p-4 text-sm text-body" role="status">Checking the public pages: {number(left)} left…</p>
        : pages.length > 0 && <div><button type="button" className="btn btn-secondary" onClick={again}><RefreshCw size={16} aria-hidden /> Check again</button></div>}
    </>
  );
}

export const Loading = () => <div className="card space-y-3 p-4">{[1, 2, 3, 4].map((line) => <div key={line} className="skeleton h-10 w-full" />)}</div>;
