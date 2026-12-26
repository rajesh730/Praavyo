"use client";

import { useState } from "react";
import { day, PageRow } from "@/components/admin/SearchParts";
import AlertBanner from "@/components/ui/AlertBanner";
import { sendJson } from "@/lib/client/sendJson";
import { pageName } from "@/lib/googleSearch/ranges";

const TONES = { good: ["success", "Good"], middle: ["warning", "Can be better"], poor: ["danger", "Slow"] };
const DEVICES = { phone: "Phone", computer: "Computer" };

function Times({ title, rows }) {
  return (
    <section className="card p-4" aria-label={title}>
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      <dl className="m-0 mt-2 divide-y divide-line text-sm">
        {rows.map(({ name, value, state }) => (
          <div key={name} className="flex items-center justify-between gap-3 py-2">
            <dt className="text-body">{name}</dt>
            <dd className="m-0 flex shrink-0 items-center gap-2 font-semibold tabular-nums text-ink">{value} <span className={`badge badge-${TONES[state][0]}`}>{TONES[state][1]}</span></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function SpeedResult({ result: { scores, times, real, improve, at }, calendar }) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {scores.map(({ name, value, state }) => (
          <div key={name} className="card p-4">
            <dt className="text-sm text-muted">{name}</dt>
            <dd className={`m-0 text-2xl font-bold tabular-nums text-${TONES[state][0]}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid items-start gap-3 md:grid-cols-2">
        <Times title="Measured by Google" rows={times} />
        {real.length > 0
          ? <Times title="What real visitors get" rows={real} />
          : <section className="card p-4"><h2 className="text-base font-semibold text-ink">What real visitors get</h2><p className="mt-2 text-sm text-body">Google shows this when enough people visit the page. There are not enough yet.</p></section>}
      </div>
      {improve.length > 0 && (
        <section className="card p-4 text-sm" aria-label="What can be better">
          <h2 className="text-base font-semibold text-ink">What can be better</h2>
          <ul className="m-0 mt-2 list-none divide-y divide-line p-0">{improve.map(({ title, more }) => <li key={title} className="py-2 text-body">{title}{more && <span className="block text-muted">{more}</span>}</li>)}</ul>
        </section>
      )}
      <p className="text-sm text-muted">Measured {day(at, calendar)}. 100 is the best.</p>
    </div>
  );
}

export function SpeedSetup() {
  return (
    <section className="card p-6 text-center">
      <h2 className="text-lg font-semibold text-ink">Speed needs a key from Google</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-body">Enable “PageSpeed Insights API” in Google Cloud, create an API key, add it in Vercel as PAGESPEED_API_KEY and redeploy. It is free.</p>
    </section>
  );
}

/** Super Admin → Google Search → Speed: one page at a time, because Google takes up to a minute. */
export default function SearchSpeed({ pages, canMeasure, put, calendar }) {
  const [url, setUrl] = useState(pages[0]?.url);
  const [device, setDevice] = useState("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!canMeasure) return <SpeedSetup />;
  const result = pages.find((page) => page.url === url)?.speed?.[device];
  const measured = pages.filter(({ speed }) => speed);
  const measure = async () => {
    setBusy(true);
    setError("");
    try {
      put({ url, speed: (await sendJson("POST", "/api/admin/google-search/speed", { url, device })).speed });
    } catch (reason) {
      setError(reason.message);
    }
    setBusy(false);
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="card grid gap-3 p-4 sm:grid-cols-[1fr_10rem_auto]">
        <select aria-label="Page" value={url} disabled={busy} onChange={(event) => setUrl(event.target.value)}>{pages.map((page) => <option key={page.url} value={page.url}>{page.audit?.title || pageName(page.url)}</option>)}</select>
        <select aria-label="Device" value={device} disabled={busy} onChange={(event) => setDevice(event.target.value)}>{Object.entries(DEVICES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={measure}>{busy ? "Measuring…" : result ? "Measure again" : "Measure"}</button>
      </div>
      {error && <AlertBanner type="error" message={error} />}
      {busy && <p className="text-sm text-body" role="status">Google is opening the page. This takes up to a minute.</p>}
      {result && <SpeedResult result={result} calendar={calendar} />}
      {measured.length > 0 && (
        <section className="card p-4 text-sm" aria-label="Measured pages">
          <h2 className="text-base font-semibold text-ink">Measured pages</h2>
          <ul className="m-0 list-none divide-y divide-line p-0">
            {measured.map((page) => <PageRow key={page.url} url={page.url} title={page.audit?.title}><p className="text-muted">{Object.entries(DEVICES).filter(([key]) => page.speed[key]).map(([key, name]) => `${name} ${page.speed[key].scores[0].value}`).join(", ")}</p></PageRow>)}
          </ul>
        </section>
      )}
    </div>
  );
}
