"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, CalendarPlus } from "lucide-react";
import PublicShareButton from "@/components/public/PublicShareButton";
import TrainingCountdown from "@/components/freeTraining/TrainingCountdown";
import TrainingPoster from "@/components/freeTraining/TrainingPoster";
import useNow from "@/components/freeTraining/useNow";
import { readJson } from "@/lib/client/readJson";
import { calendarLink, digits, FREE_TRAINING_PATH, phaseAt, trainingWords } from "@/lib/freeTraining/training";

async function call(method = "GET") {
  const response = await fetch("/api/free-training", { method, cache: "no-store" });
  const body = await readJson(response);
  if (!response.ok) throw new Error(body?.message || "Something went wrong. Please try again.");
  return body.data;
}

/** What this person can do now. */
export function TrainingAction({ phase, role, place, busy, language = "en", onRegister, onLeave }) {
  const mine = place?.mine;
  const words = trainingWords(language);
  if (mine) {
    return (
      <div className="rounded-card bg-success-soft p-4 text-center">
        <p className="text-lg font-bold text-success">{mine.seat ? "You have a seat!" : `You are number ${mine.waiting} on the waiting list`}</p>
        <p className="mt-1 text-body">{mine.seat ? "See you on Monday, 4 January. The class link will be on this page." : "If someone gives their seat back, you move up by yourself. Check this page again."}</p>
        {place.classLink && <a href={place.classLink} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-3 w-full">Open the class</a>}
        {phase === "OPEN" && <button type="button" onClick={onLeave} disabled={busy} className="btn btn-ghost btn-sm mt-2">{mine.seat ? "Give my seat back" : "Leave the waiting list"}</button>}
      </div>
    );
  }
  if (phase === "STARTED" || phase === "OVER") return <p className="text-center font-semibold text-body">{words.closed}</p>;
  if (role === "STUDENT") {
    if (phase !== "OPEN") return <p className="text-center text-body">Come back here when it opens. The first 30 students get a seat.</p>;
    return (
      <button type="button" onClick={onRegister} disabled={busy || !place} className="btn btn-primary w-full">
        {busy ? "Please wait…" : place?.left === 0 ? "Join the waiting list" : "Grab my free seat"}
      </button>
    );
  }
  if (role === "PARENT") return <p className="text-center text-body">{words.parent}</p>;
  if (role) return <p className="text-center text-body">Students register from their own Praavyo account. Share this page with them.</p>;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Link href="/student/login?next=free-training" className="btn btn-primary w-full">Sign in as a student</Link>
      <Link href="/student/register" className="btn btn-secondary w-full">Join Praavyo</Link>
    </div>
  );
}

export default function FreeTrainingPage({ language = "en" }) {
  const words = trainingWords(language);
  const { data: session, status } = useSession();
  const now = useNow();
  const phase = now ? phaseAt(now) : null;
  const [place, setPlace] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (method) => {
    setBusy(true);
    setError("");
    try { setPlace(await call(method)); } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    if (status === "loading") return undefined;
    const timer = window.setTimeout(() => run("GET"), 0);
    return () => window.clearTimeout(timer);
  }, [status, run]);

  return (
    <main className="min-h-dvh bg-surface-2 px-4 py-4 text-ink sm:py-6">
      <div className="mx-auto max-w-xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-strong"><ArrowLeft aria-hidden /> Praavyo</Link>
          <PublicShareButton href={FREE_TRAINING_PATH} label={words.shareLabel} className="btn btn-secondary btn-sm" />
        </div>
        <article className="card overflow-hidden">
          <TrainingPoster as="h1" language={language} />
          <div className="space-y-4 p-4 sm:p-6">
            {phase && <TrainingCountdown phase={phase} now={now} language={language} />}
            {place && phase === "OPEN" && !place.mine && <p className="text-center font-bold text-danger">{place.left > 0 ? digits(words.left(place.left, place.seats), language) : words.full}</p>}
            {phase && status !== "loading" && (
              <TrainingAction phase={phase} role={session?.user?.role} place={place} language={language} busy={busy} onRegister={() => run("POST")} onLeave={() => run("DELETE")} />
            )}
            {error && <p role="alert" className="text-center font-semibold text-danger">{error}</p>}
            {(phase === "SOON" || phase === "OPEN") && (
              <a href={calendarLink(phase)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary w-full"><CalendarPlus aria-hidden /> {words.calendar}</a>
            )}
            <ul className="list-disc space-y-1 border-t border-line pl-5 pt-4 text-body">
              {words.facts.map((fact) => <li key={fact}>{fact}</li>)}
            </ul>
          </div>
        </article>
      </div>
    </main>
  );
}
