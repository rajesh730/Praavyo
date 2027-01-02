"use client";

import { useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { readJson } from "@/lib/client/readJson";
import { FREE_TRAINING_PATH } from "@/lib/freeTraining/training";
import { STUDENT_KHOJ_PATH } from "@/lib/khoj/khoj";
import useHydrated from "@/lib/client/useHydrated";
import { SignedInNow, leaveAccount } from "@/components/auth/AlreadySignedIn";
import AuthShell from "@/components/auth/AuthShell";
import Button from "@/components/ui/Button";
import Input, { PasswordInput } from "@/components/ui/Input";
import AlertBanner from "@/components/ui/AlertBanner";

export default function StudentLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [canJoin, setCanJoin] = useState(false);
  const ready = useHydrated();
  const { data: session, status } = useSession();

  // Joining without a school is offered only while Praavyo has it open.
  useEffect(() => {
    let live = true;
    fetch("/api/student/register", { cache: "no-store" })
      .then((response) => (response.ok ? readJson(response) : null))
      .then((payload) => live && setCanJoin(payload?.data?.open === true))
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await leaveAccount(status);
      const result = await signIn("credentials", {
        email: username.trim(),
        password,
        // Students only: an IEMIS number, Praavyo ID or email is never tried
        // against staff accounts.
        loginScope: "student",
        redirect: false,
      });

      if (result?.error) {
        setError(result.error);
      } else {
        // Back to where they came from; any other address is ignored.
        const next = new URLSearchParams(window.location.search).get("next");
        // "person-<id>": from Follow on a public profile.
        const person = next?.match(/^person-([a-f0-9]{24})$/)?.[1];
        window.location.assign({ "free-training": FREE_TRAINING_PATH, khoj: STUDENT_KHOJ_PATH }[next] || (person ? `/people/${person}` : "/student/school-wall"));
      }
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Student sign in"
      footer={
        <div className="space-y-2 text-center text-sm text-muted">
          {canJoin && (
            <p>
              No account yet?{" "}
              <Link href="/student/register" className="font-semibold text-brand hover:underline">
                Create your student account
              </Link>
            </p>
          )}
          <p>
            <Link href="/forgot-password?as=student" className="font-semibold text-brand hover:underline">
              Forgot your password?
            </Link>
          </p>
          <p>
            <Link href="/login" className="font-semibold text-brand hover:underline">← Not a student? Choose again</Link>
          </p>
        </div>
      }
    >
      {status === "authenticated" && !loading && <SignedInNow user={session?.user} />}
      {error && (
        <div className="mb-4">
          <AlertBanner type="error" title="Login failed" message={error} />
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <Input
          label="IEMIS number, Praavyo ID or email"
          id="username"
          name="username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          disabled={loading}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="iemis-hint"
        />
        <p id="iemis-hint" className="-mt-2 text-xs text-muted">
          Your IEMIS number is on your report card. Your old username still works.
        </p>
        <PasswordInput
          label="Password"
          id="password"
          name="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          showPassword={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
          required
          disabled={loading}
          autoComplete="current-password"
        />
        <Button type="submit" fullWidth disabled={loading || !ready}>
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>

    </AuthShell>
  );
}
