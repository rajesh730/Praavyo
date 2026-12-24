"use client";

import PravyoLogo from "@/components/brand/PravyoLogo";
import ChangePasswordCard from "@/components/teacher/workspace/ChangePasswordCard";
import { signOutAndForgetDevice } from "@pravyo/ui/signOutDevice";

/** The only page an organisation can open until it has its own password (proxy.js). */
export default function OrganizerNewPasswordPage() {
  const signIn = () => signOutAndForgetDevice({ callbackUrl: "/login?as=organizer" });
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4 py-8">
      <PravyoLogo variant="icon" compact withSurface />
      <div>
        <h1>Choose your own password</h1>
        <p className="mt-1 text-sm text-muted">You can open families&apos; phone numbers, so only you should know it. Then sign in again.</p>
      </div>
      <ChangePasswordCard
        endpoint="/api/organizer/password"
        note="The current password is the one Praavyo gave you."
        onChanged={signIn}
      />
      <button type="button" className="btn btn-ghost" onClick={signIn}>Sign out</button>
    </main>
  );
}
