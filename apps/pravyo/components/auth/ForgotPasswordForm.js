"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import AlertBanner from "@/components/ui/AlertBanner";

// What each signs in with, where they go back to, and who helps when there is no email.
const PEOPLE = {
  student: ["Student", "IEMIS number, Praavyo ID or email", "/student/login"],
  teacher: ["Teacher", "Email or username", "/login?as=teacher"],
  school: ["School", "Email of the school", "/login?as=school"],
  organizer: ["Organiser", "Email", "/login?as=organizer"],
};

/**
 * "Forgot password": a new password goes to the email on the account.
 * The answer never says whether an account exists.
 */
export default function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const [scope, setScope] = useState(Object.hasOwn(PEOPLE, searchParams.get("as") || "") ? searchParams.get("as") : "student");
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, identifier }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "The password could not be sent. Try again.");
      setSent(payload.message);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const [, field, signInHref] = PEOPLE[scope];
  const hasSchool = scope === "student" || scope === "teacher";
  return (
    <AuthShell
      title="Forgot your password?"
      description="We email you a new one."
      footer={
        <div className="space-y-2 text-center text-sm text-muted">
          <p>
            No email in your account?{" "}
            {hasSchool ? "Ask your school office for a new password." : <Link href="/contact" className="font-semibold text-brand hover:underline">Contact Praavyo</Link>}
          </p>
          <p>
            <Link href={signInHref} className="font-semibold text-brand hover:underline">
              ← Back to sign in
            </Link>
          </p>
        </div>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="I am a">
        {Object.entries(PEOPLE).map(([value, [label]]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={scope === value}
            onClick={() => { setScope(value); setSent(""); setError(""); }}
            className={`btn btn-sm ${scope === value ? "btn-primary" : "btn-secondary"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {sent ? (
        <AlertBanner type="success" title="Check your email" message={sent} />
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <AlertBanner type="error" title="Could not send" message={error} />}
          <Input
            label={field}
            name="identifier"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="The one you sign in with"
            required
            disabled={busy}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
          <Button type="submit" fullWidth disabled={busy}>
            {busy ? "Sending..." : "Send me a new password"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
