"use client";

import { useEffect, useRef, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import AlertBanner from "@/components/ui/AlertBanner";
import { leaveAccount } from "@/components/auth/AlreadySignedIn";
import { readJson } from "@/lib/client/readJson";
import { homeOfRole } from "@/lib/auth/roleHome";

/**
 * The "Sign in" button of a "Forgot password" email: /login/email#<key>. The key
 * stands after the #, which browsers never send, so no server log holds it.
 */
export default function EmailSignIn() {
  const { status } = useSession();
  const [problem, setProblem] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (status === "loading" || started.current) return;
    started.current = true;
    const emailedToken = window.location.hash.slice(1);
    const enter = async () => {
      try {
        if (!emailedToken) throw new Error("This sign-in button is not complete. Open it from the email again.");
        await leaveAccount(status);
        const result = await signIn("credentials", { emailedToken, redirect: false });
        if (result?.error) throw new Error(result.error);
        const session = await readJson(await fetch("/api/auth/session"));
        window.location.replace(homeOfRole(session?.user?.role));
      } catch (reason) {
        setProblem(reason.message === "AUTH_SERVICE_UNAVAILABLE" ? "Sign-in is temporarily unavailable. Open the email again shortly." : reason.message);
      }
    };
    enter();
  }, [status]);

  return (
    <AuthShell title={problem ? "Not signed in" : "Signing you in…"}>
      {problem ? (
        <div className="space-y-3">
          <AlertBanner type="error" message={problem} />
          <Link href="/login" className="btn btn-primary w-full">Sign in with your password</Link>
          <Link href="/forgot-password" className="btn btn-secondary w-full">Get a new password</Link>
        </div>
      ) : (
        <p role="status" className="text-center text-sm text-muted">One moment.</p>
      )}
    </AuthShell>
  );
}
