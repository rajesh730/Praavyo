"use client";

import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import Input from "@/components/ui/Input";

async function call(body) {
  const response = await fetch("/api/student/recovery-email", {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Something went wrong. Try again.");
  return payload;
}

/**
 * The student's recovery email: confirmed with a code, then "Forgot password"
 * can send a reset link there. It matters most after they leave the school,
 * when there is no school office to reset the password.
 */
export default function RecoveryEmailCard({ suggestedEmail = "" }) {
  const [state, setState] = useState(null);
  const [email, setEmail] = useState(suggestedEmail);
  const [code, setCode] = useState("");
  const [step, setStep] = useState("view"); // view | email | code
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    let live = true;
    call().then((payload) => live && setState(payload.data)).catch(() => live && setState({ recoveryEmail: "", verified: false }));
    return () => { live = false; };
  }, []);

  const run = async (body, after) => {
    setBusy(true);
    setMessage({ type: "", text: "" });
    try {
      const payload = await call(body);
      setState(payload.data);
      setMessage({ type: "success", text: payload.message });
      after?.();
    } catch (reason) {
      setMessage({ type: "error", text: reason.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-4">
      <h2 className="flex items-center gap-2 font-semibold text-ink">
        <MailCheck className="text-brand-strong" aria-hidden /> Recovery email
      </h2>
      <p className="mt-1 text-sm text-muted">
        If you forget your password, we send a reset link here. Use an email you will keep after school.
      </p>

      {!state && <p className="mt-3 text-sm text-muted">Loading…</p>}

      {state && step === "view" && (
        <div className="mt-3 space-y-2">
          {state.verified ? (
            <p className="text-sm font-semibold text-ink">{state.recoveryEmail} <span className="badge badge-success ml-1 text-xs">Confirmed</span></p>
          ) : (
            <p className="text-sm font-semibold text-warning">No recovery email yet.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => { setStep("email"); setMessage({ type: "", text: "" }); }}>
              {state.verified ? "Change email" : "Add recovery email"}
            </button>
            {state.verified && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run({ action: "remove" })}>Remove</button>
            )}
          </div>
        </div>
      )}

      {step === "email" && (
        <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); run({ action: "send", email }, () => setStep("code")); }}>
          <Input label="Email" name="recovery-email" type="email" value={email} required disabled={busy} autoComplete="email"
            onChange={(event) => setEmail(event.target.value)} />
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? "Sending..." : "Send code"}</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setStep("view")}>Cancel</button>
          </div>
        </form>
      )}

      {step === "code" && (
        <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); run({ action: "confirm", code }, () => { setStep("view"); setCode(""); }); }}>
          <Input label="Six-digit code from the email" name="recovery-code" value={code} required disabled={busy} inputMode="numeric"
            autoComplete="one-time-code" maxLength={6} onChange={(event) => setCode(event.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? "Checking..." : "Confirm"}</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run({ action: "send", email })}>Send again</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setStep("view")}>Cancel</button>
          </div>
        </form>
      )}

      {message.text && (
        <p className={`mt-3 text-sm ${message.type === "error" ? "text-danger" : "text-success"}`} role={message.type === "error" ? "alert" : undefined}>
          {message.text}
        </p>
      )}
    </section>
  );
}
