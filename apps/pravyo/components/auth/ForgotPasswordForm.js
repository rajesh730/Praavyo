"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import AlertBanner from "@/components/ui/AlertBanner";

/**
 * "Forgot password" for students (IEMIS number, Praavyo ID or email → their
 * confirmed recovery email) and teachers (email or username → the email on their account).
 * The answer never says whether an account exists.
 */
export default function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const [scope, setScope] = useState(searchParams.get("as") === "teacher" ? "teacher" : "student");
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
      if (!response.ok) throw new Error(payload.message || "The link could not be sent. Try again.");
      setSent(payload.message);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const isStudent = scope === "student";
  return (
    <AuthShell
      title="Forgot your password?"
      description="We email you a link to choose a new one."
      footer={
        <div className="space-y-2 text-center text-sm text-muted">
          <p>
            {isStudent
              ? "No confirmed email yet? If your school gave you your login, its office can reset your password. You can confirm an email in Settings."
              : "No email on your account? Ask your school office to reset your password."}
          </p>
          <p>
            <Link href={isStudent ? "/student/login" : "/login?as=teacher"} className="font-semibold text-brand hover:underline">
              ← Back to sign in
            </Link>
          </p>
        </div>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="I am a">
        {[["student", "Student"], ["teacher", "Teacher"]].map(([value, label]) => (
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
            label={isStudent ? "IEMIS number, Praavyo ID or email" : "Email or username"}
            name="identifier"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder={isStudent ? "The one you sign in with" : "The one you sign in with"}
            required
            disabled={busy}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
          <Button type="submit" fullWidth disabled={busy}>
            {busy ? "Sending..." : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
