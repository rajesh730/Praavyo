"use client";

import { useEffect, useState } from "react";
import { ChevronDown, CircleCheck, LoaderCircle, RefreshCw, TriangleAlert } from "lucide-react";
import FactList from "@/components/shared/FactList";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { useNotification } from "@/components/notifications/NotificationSystem";
import { TEST_CHANNELS, healthChecks, technicalFacts } from "@/lib/admin/diagnostics";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import { formatTime } from "@/lib/shared/nepaliDate";

const CHANNELS = TEST_CHANNELS.map(([channel]) => channel);
/** A test that has not come back by then is not coming. */
const TEST_LASTS = 10_000;

export function HealthChecks({ checks }) {
  return (
    <ul className="card list-none divide-y divide-line overflow-hidden p-0">
      {checks.map(({ name, ok, about }) => {
        const Icon = ok ? CircleCheck : ok === null ? LoaderCircle : TriangleAlert;
        return (
          <li key={name} className="flex items-start gap-3 p-3.5 sm:p-4">
            <Icon className={`mt-0.5 shrink-0 ${ok ? "text-success" : ok === null ? "animate-spin text-muted" : "text-warning"}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{name}</p>
              {ok === false && <p className="break-words text-sm text-muted">{about}</p>}
            </div>
            {ok === null
              ? <span className="text-sm text-muted">Connecting…</span>
              : <span className={`badge ${ok ? "badge-success" : "badge-warning"}`}>{ok ? "Working" : "Attention"}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** `stage`: "" before the first test, "waiting", then "over". `received`: when it arrived at each place. */
export function LiveTest({ stage, received, calendar, onTest }) {
  const answer = (channel) => {
    if (received[channel]) return <span className="text-success">Received {formatTime(received[channel], calendar)}</span>;
    if (stage === "waiting") return <span className="text-muted">Waiting…</span>;
    return stage === "over" && <span className="text-warning">Did not arrive</span>;
  };
  return (
    <div className="space-y-3">
      <ul className="list-none divide-y divide-line p-0">
        {TEST_CHANNELS.map(([channel, name]) => (
          <li key={channel} className="flex min-h-10 items-center justify-between gap-3 text-sm text-ink">{name} {answer(channel)}</li>
        ))}
      </ul>
      <button type="button" disabled={stage === "waiting"} onClick={onTest} className="btn btn-secondary max-sm:w-full">{stage === "waiting" ? "Testing…" : "Send a test"}</button>
    </div>
  );
}

function Folded({ title, children }) {
  return (
    <details className="card group overflow-hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {title} <ChevronDown className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-4 pt-1">{children}</div>
    </details>
  );
}

/** Super Admin → Diagnostics: is everything working, and what is wrong if not. */
export default function AdminDiagnosticsPanel() {
  const say = useNotification();
  const { calendar } = useCalendarPreference();
  const { answer: report, error, loading, again } = useAnswer("/api/admin/diagnostics");
  const [link, setLink] = useState("");
  const [stage, setStage] = useState("");
  const [received, setReceived] = useState({});

  useRealtimeChannel(CHANNELS, ({ channel, payload, timestamp }) => {
    if (payload?.kind === "diagnostic-ping") setReceived((current) => ({ ...current, [channel]: timestamp || payload.sentAt }));
  }, { onStatusChange: ({ status }) => setLink(status) });

  useEffect(() => {
    if (stage !== "waiting") return undefined;
    const timer = setTimeout(() => setStage("over"), TEST_LASTS);
    return () => clearTimeout(timer);
  }, [stage]);

  const test = async () => {
    setReceived({});
    setStage("waiting");
    try {
      await Promise.all(CHANNELS.map((channel) => sendJson("POST", "/api/admin/diagnostics/ping", { channel })));
    } catch (failure) {
      setStage("over");
      say.error(failure.message);
    }
  };
  const testing = stage === "waiting" && CHANNELS.every((channel) => received[channel]) ? "over" : stage;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1>Diagnostics</h1>
        <button type="button" className="btn-icon" aria-label="Refresh" title="Refresh" disabled={loading} onClick={again}><RefreshCw aria-hidden /></button>
      </div>
      {error && <AlertBanner type="error" title="Praavyo's server did not answer" message={error} />}
      {report ? (
        <>
          <HealthChecks checks={healthChecks(report, link)} />
          <Folded title="Test live updates"><LiveTest stage={testing} received={received} calendar={calendar} onTest={test} /></Folded>
          <Folded title="Technical details"><FactList facts={technicalFacts(report, calendar)} /></Folded>
        </>
      ) : !error && <LoadingState title="Checking" message="" />}
    </div>
  );
}
