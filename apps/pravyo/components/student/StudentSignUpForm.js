"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { readJson } from "@/lib/client/readJson";
import useHydrated from "@/lib/client/useHydrated";
import AuthShell from "@/components/auth/AuthShell";
import AlertBanner from "@/components/ui/AlertBanner";
import Button from "@/components/ui/Button";
import Input, { PasswordInput } from "@/components/ui/Input";
import { EMPTY_DETAILS, NameAndGradeFields, OptionalFields } from "@/components/student/StudentDetailsFields";

/** A student joins Praavyo without a school, then goes straight to the Wall. */
export default function StudentSignUpForm() {
  const [form, setForm] = useState({ ...EMPTY_DETAILS, email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/student/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await readJson(response);
      if (!response.ok) throw new Error(payload.message || "Your account could not be created. Try again.");
      const result = await signIn("credentials", { email: form.email.trim(), password: form.password, loginScope: "student", redirect: false });
      window.location.assign(result?.error ? "/student/login" : "/student/school-wall");
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your student account"
      description="Join events, earn certificates and build your own portfolio. It stays yours when you change school."
      footer={
        <div className="text-center text-sm text-muted">
          <p>Already have an account? <Link href="/student/login" className="font-semibold text-brand hover:underline">Sign in</Link></p>
          <p className="mt-2"><Link href="/register" className="font-semibold text-brand hover:underline">← Not a student? Choose again</Link></p>
        </div>
      }
    >
      <p className="mb-4 rounded-card bg-surface-2 px-4 py-3 text-sm text-muted">
        Did your school already give you a login?{" "}
        <Link href="/student/login" className="font-semibold text-brand hover:underline">Use that one</Link>, so you keep one account.
      </p>
      {error && <div className="mb-4"><AlertBanner type="error" title="Account not created" message={error} /></div>}
      <form onSubmit={submit} className="space-y-4">
        <NameAndGradeFields form={form} onChange={change} disabled={busy} />
        <Input label="Email" name="email" type="email" value={form.email} onChange={change} required disabled={busy} autoComplete="email" autoCapitalize="none" spellCheck={false} />
        <div>
          <PasswordInput label="Password" name="password" value={form.password} onChange={change} showPassword={showPassword}
            onToggleShow={() => setShowPassword((shown) => !shown)} required disabled={busy} minLength={8} autoComplete="new-password" aria-describedby="password-hint" />
          <p id="password-hint" className="mt-1 text-xs text-muted">At least 8 characters.</p>
        </div>
        <OptionalFields form={form} onChange={change} disabled={busy} />
        <p className="text-xs leading-5 text-muted">
          We use your details only for learning, events, certificates and your portfolio. Everyone signed in to Praavyo can see your profile. You can close it at any time.{" "}
          <Link href="/privacy" target="_blank" className="font-semibold text-brand hover:underline">How we protect your information</Link>
        </p>
        <Button type="submit" fullWidth disabled={busy || !ready}>{busy ? "Creating your account..." : "Create account"}</Button>
      </form>
    </AuthShell>
  );
}
