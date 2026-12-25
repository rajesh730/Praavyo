"use client";

import AuthShell from "@/components/auth/AuthShell";
import Button, { ButtonLink } from "@/components/ui/Button";
import { homeOfRole } from "@/lib/auth/roleHome";
import { signOutAndForgetDevice } from "@pravyo/ui/signOutDevice";

const ROLE = { SUPER_ADMIN: "Praavyo admin", SCHOOL_ADMIN: "School", TEACHER: "Teacher", STUDENT: "Student", PARENT: "Parent", ORGANIZER: "Club / organiser" };

/** A sign-in page opened by someone who is signed in on this device. */
export default function AlreadySignedIn({ user = {} }) {
  return (
    <AuthShell title="Already signed in">
      <div className="rounded-card bg-surface-2 p-4 text-center">
        <p className="font-semibold text-ink">{user.name || user.email || "Your account"}</p>
        {ROLE[user.role] && <p className="text-sm text-muted">{ROLE[user.role]}</p>}
      </div>
      <div className="mt-4 space-y-3">
        <ButtonLink fullWidth href={homeOfRole(user.role)}>Continue with this account</ButtonLink>
        <Button fullWidth variant="secondary" onClick={() => signOutAndForgetDevice({ callbackUrl: "/login" })}>Use another account</Button>
      </div>
    </AuthShell>
  );
}
