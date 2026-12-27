"use client";

import { readJson } from "@/lib/client/readJson";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import Link from "next/link";
import AlreadySignedIn, { SignedInNow, leaveAccount } from "@/components/auth/AlreadySignedIn";
import AuthShell from "@/components/auth/AuthShell";
import Button from "@/components/ui/Button";
import Input, { PasswordInput } from "@/components/ui/Input";
import AlertBanner from "@/components/ui/AlertBanner";
import useHydrated from "@/lib/client/useHydrated";
import { FormLoading } from "@/components/public/PublicSkeletons";
import RoleChooser from "./RoleChooser";
import QrCardScanner from "@/components/parent/QrCardScanner";
import { readTeacherCard, readTeacherCardToken } from "@/lib/teachers/teacherCard";
import { authErrorMessage } from "@/lib/auth/authErrorMessage";
import { homeOfRole } from "@/lib/auth/roleHome";

export default function LoginPage() {
  return (
    <Suspense fallback={<><h1 className="sr-only">Sign in</h1><FormLoading /></>}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  // /login shows "who is signing in?" first. ?as=teacher and ?as=school jump
  // straight to the matching form. Both sign in through the same credentials
  // provider; only the wording and the login-card upload differ. Cards printed
  // before the Teacher tile existed link to ?as=school&user=…, so a link that
  // carries a username also opens the teacher form.
  const as = searchParams.get("as");
  const asTeacher = as === "teacher" || (as === "school" && Boolean(searchParams.get("user")));
  const showStaffForm = asTeacher || as === "school" || as === "organizer";

  // A Teacher Login Card's QR opens /login?as=teacher&card=<token> and signs
  // the teacher straight in; a photo of the card does the same. Username-only
  // cards (?user=) just fill the field and the password is typed.
  const cardToken = asTeacher ? readTeacherCardToken(searchParams.get("card")) : null;
  const [email, setEmail] = useState(() => searchParams.get("user") || "");
  const passwordRef = useRef(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const ready = useHydrated();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const cardAttempted = useRef(false);
  const { status, data: session } = useSession();

  // A scanned teacher card opens inside the installed app, which on a family
  // phone is usually still signed in as the parent. That session must not
  // swallow the card: drop it unless it is already this card's teacher.
  const cardUser = asTeacher && (searchParams.get("user") || cardToken);
  const sameCardTeacher = session?.user?.role === "TEACHER" &&
    (!cardToken || session.user.id === cardToken.split(".")[0]);
  const staleSession = Boolean(cardUser) && status === "authenticated" && !sameCardTeacher;
  useEffect(() => {
    if (!staleSession) return;
    signOut({ redirect: false }).finally(() => window.location.reload());
  }, [staleSession]);

  // This card's teacher is already signed in on this phone: just go in.
  const alreadyIn = Boolean(cardToken) && status === "authenticated" && sameCardTeacher;
  useEffect(() => {
    if (alreadyIn) window.location.replace(homeOfRole("TEACHER"));
  }, [alreadyIn]);

  const finishSignIn = async (credentials) => {
    if (loading) return;
    setError("");
    setLoading(true);

    try {
      await leaveAccount(status);
      const res = await Promise.race([
        signIn("credentials", { ...credentials, redirect: false }),
        new Promise((_, reject) =>
          window.setTimeout(
            () => reject(new Error("AUTH_REQUEST_TIMEOUT")),
            20000,
          ),
        ),
      ]);

      if (res.error) {
        setError(authErrorMessage(res.error));
        return;
      }

      const sessionRes = await fetch("/api/auth/session");
      const sessionData = await readJson(sessionRes);

      if (sessionData?.user) {
        window.location.assign(homeOfRole(sessionData.user.role));
      } else {
        window.location.assign("/school/dashboard");
      }
    } catch {
      setError("Sign-in is taking too long. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    finishSignIn({ email: email.trim(), password });
  };

  // Arriving from a scanned sign-in card: no form to fill, just sign in.
  useEffect(() => {
    if (!cardToken || status !== "unauthenticated" || cardAttempted.current) return;
    cardAttempted.current = true;
    finishSignIn({ teacherCard: cardToken });
    // finishSignIn is recreated every render; the ref makes this run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardToken, status]);

  const handleCardPhoto = (raw) => {
    const card = readTeacherCard(raw);
    if (!card) {
      setError("That QR code is not a Praavyo teacher card.");
      return;
    }
    if (card.card) {
      finishSignIn({ teacherCard: card.card });
      return;
    }
    setError("");
    setEmail(card.user);
    passwordRef.current?.focus();
  };

  if (staleSession || alreadyIn) return null;

  if (status === "authenticated" && !showStaffForm) {
    return <AlreadySignedIn user={session?.user} />;
  }

  // Everyone lands here first. Sending a parent straight to an email/password
  // form they can never complete was the single biggest sign-in dead end.
  if (!showStaffForm) {
    return (
      <AuthShell
        title="Sign in to Praavyo"
        footer={
          <p className="text-center text-sm text-muted">
            No account yet?{" "}
            <Link href="/register" className="font-semibold text-brand hover:underline">Register</Link>
          </p>
        }
      >
        <RoleChooser />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={asTeacher ? "Teacher sign in" : as === "organizer" ? "Club / organiser sign in" : "School sign in"}
      description={asTeacher ? "With the username or email your school gave you." : as === "organizer" ? "" : "For the school office."}
      footer={
        <div className="space-y-3 text-center text-sm text-muted">
          {asTeacher ? (
            <p>
              <Link href="/forgot-password?as=teacher" className="font-semibold text-brand hover:underline">
                Forgot your password?
              </Link>
            </p>
          ) : as === "organizer" ? (
            <>
            <p>
              <Link href="/forgot-password?as=organizer" className="font-semibold text-brand hover:underline">Forgot your password?</Link>
            </p>
            <p>
              No account yet? <Link href="/organizer/apply" className="font-semibold text-brand hover:underline">Apply as an organiser</Link>
            </p>
            </>
          ) : (
            <>
              <p>
                New school?{" "}
                <Link href="/register/school" className="font-semibold text-brand hover:underline">
                  Register your school
                </Link>
              </p>
              <p>
                <Link href="/forgot-password?as=school" className="font-semibold text-brand hover:underline">Forgot your password?</Link>
              </p>
            </>
          )}
          <p>
            <Link href="/login" className="font-semibold text-brand hover:underline">
              ← {asTeacher ? "Not a teacher?" : as === "organizer" ? "Not an organiser?" : "Not a school?"} Choose again
            </Link>
          </p>
        </div>
      }
    >
      {status === "authenticated" && !loading && <SignedInNow user={session?.user} />}
      {error && (
        <div className="mb-4">
          <AlertBanner type="error" message={error} />
        </div>
      )}

      {asTeacher && (
        <div className="mb-4 space-y-2">
          <QrCardScanner
            onDetected={handleCardPhoto}
            cameraLabel="Take a photo of your login card"
            label="Choose a photo of your login card"
            fallbackHint="type your username below"
          />
          <p className="text-center text-xs text-muted">
            {cardToken && loading ? "Signing you in with your card…" : "Your login card signs you in. Older cards fill in your username for you."}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email or username"
          id="email"
          name="email"
          type="text"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter email or username"
          required
          disabled={loading}
          autoComplete="username"
          // Phone keyboards capitalise and "correct" usernames otherwise.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <PasswordInput
          label="Password"
          id="password"
          name="password"
          ref={passwordRef}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          showPassword={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
          required
          disabled={loading}
          autoComplete="current-password"
          // Arriving from a scanned card, the password is the only thing left.
          autoFocus={Boolean(searchParams.get("user"))}
        />
        <Button type="submit" fullWidth disabled={loading || !ready}>
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </AuthShell>
  );
}
