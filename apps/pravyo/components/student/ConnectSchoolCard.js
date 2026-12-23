"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { School } from "lucide-react";
import { readJson } from "@/lib/client/readJson";
import AlertBanner from "@/components/ui/AlertBanner";
import AppDate from "@/components/common/AppDate";
import { CONNECT_CODE_DAYS } from "@pravyo/core/independentStudents";

async function call(method = "GET") {
  const response = await fetch("/api/student/connect-code", { method, cache: "no-store" });
  const payload = await readJson(response);
  if (!response.ok) throw Object.assign(new Error(payload.message || "Something went wrong. Try again."), { code: payload.code });
  return payload.data;
}

/** The one-time code a student gives their school, so it connects this account. */
export default function ConnectSchoolCard() {
  const { update } = useSession();
  const router = useRouter();
  const [state, setState] = useState(null); // { code?, expiresAt }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    call().then((data) => live && setState(data)).catch((reason) => {
      if (!live) return;
      // The school has just connected the account: open the full app.
      if (reason.code === "SCHOOL_MANAGED") update().then(() => router.refresh());
      else setError(reason.message);
    });
    return () => { live = false; };
    // Once, when Home opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (method) => {
    setBusy(true);
    setError("");
    try {
      setState(await call(method));
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const waiting = Boolean(state?.expiresAt);
  return (
    <section className="card p-4" aria-labelledby="connect-school">
      <h2 id="connect-school" className="flex items-center gap-2 font-semibold text-ink">
        <School className="text-brand-strong" aria-hidden="true" /> Connect my school
      </h2>
      <p className="mt-1 text-sm text-muted">
        Get a code and give it to your school. You keep this account and everything in it.
      </p>
      {error && <div className="mt-3"><AlertBanner type="error" title="Connect my school" message={error} /></div>}

      {state?.code && (
        <div className="mt-3 rounded-card bg-brand-soft p-4 text-center" role="status">
          <p className="text-sm text-muted">Your code</p>
          <p className="mt-1 select-all text-2xl font-bold tracking-widest text-ink">{state.code}</p>
          <p className="mt-2 text-sm text-muted">Write it down now: we show it only once. Give it to your school office only.</p>
        </div>
      )}
      {waiting && (
        <p className="mt-3 text-sm text-ink">
          {state.code ? "It works" : "You have a code that works"} until <AppDate value={state.expiresAt} />.{" "}
          {!state.code && "Lost it? Get a new one, and the old one stops working."}
        </p>
      )}

      {state && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={`btn btn-sm ${waiting ? "btn-secondary" : "btn-primary"}`} disabled={busy} onClick={() => run("POST")}>
            {waiting ? "Get a new code" : "Get my code"}
          </button>
          {waiting && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run("DELETE")}>Cancel code</button>}
        </div>
      )}
      {!waiting && state && <p className="mt-2 text-xs text-muted">The code works once, for {CONNECT_CODE_DAYS} days.</p>}
    </section>
  );
}
