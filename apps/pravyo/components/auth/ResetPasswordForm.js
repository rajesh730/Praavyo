"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import Button from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/Input";
import AlertBanner from "@/components/ui/AlertBanner";

/** The page an emailed reset link opens: choose a new password, once. */
export default function ResetPasswordForm({ token }) {
  const [state, setState] = useState("checking"); // checking | valid | invalid | done
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signInHref, setSignInHref] = useState("/login");

  useEffect(() => {
    let live = true;
    fetch(`/api/password-reset/confirm?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then((response) => readJson(response))
      .then((payload) => {
        if (!live) return;
        setState(payload?.data?.valid ? "valid" : "invalid");
        if (payload?.data?.accountType === "STUDENT") setSignInHref("/student/login");
        if (payload?.data?.accountType === "TEACHER") setSignInHref("/login?as=teacher");
      })
      .catch(() => live && setState("invalid"));
    return () => { live = false; };
  }, [token]);

  const submit = async (event) => {
    event.preventDefault();
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "The password could not be changed.");
      if (payload.data?.signInHref) setSignInHref(payload.data.signInHref);
      setState("done");
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Choose a new password" description="Use at least 8 characters you do not use anywhere else.">
      {state === "checking" && <p className="text-center text-sm text-muted">Checking your link…</p>}
      {state === "invalid" && (
        <div className="space-y-3">
          <AlertBanner type="error" title="Link expired" message="This link has expired or was already used. Ask for a new one." />
          <Link href="/forgot-password" className="btn btn-primary w-full">Get a new link</Link>
        </div>
      )}
      {state === "done" && (
        <div className="space-y-3">
          <AlertBanner type="success" title="Password changed" message="Sign in with your new password." />
          <Link href={signInHref} className="btn btn-primary w-full">Sign in</Link>
        </div>
      )}
      {state === "valid" && (
        <form onSubmit={submit} className="space-y-4">
          {error && <AlertBanner type="error" title="Not changed" message={error} />}
          <PasswordInput label="New password" id="new-password" name="new-password" value={password} minLength={8} required
            onChange={(event) => setPassword(event.target.value)} showPassword={show} onToggleShow={() => setShow((v) => !v)}
            disabled={busy} autoComplete="new-password" />
          <PasswordInput label="New password again" id="confirm-password" name="confirm-password" value={confirm} minLength={8} required
            onChange={(event) => setConfirm(event.target.value)} showPassword={show} onToggleShow={() => setShow((v) => !v)}
            disabled={busy} autoComplete="new-password" />
          <Button type="submit" fullWidth disabled={busy}>{busy ? "Saving..." : "Save new password"}</Button>
        </form>
      )}
    </AuthShell>
  );
}
