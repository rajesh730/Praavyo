"use client";

import DashboardLayout from "@/components/DashboardLayout";
import ChangePasswordCard from "@/components/teacher/workspace/ChangePasswordCard";

export default function OrganizerSettingsPage() {
  return (
    <DashboardLayout>
      <main className="mx-auto max-w-3xl space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-strong">Account</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">Settings</h1>
          <p className="mt-1 text-sm text-muted">Keep your organiser account secure and update your password whenever you need.</p>
        </div>
        <ChangePasswordCard
          endpoint="/api/organizer/password"
          note="If a Super Admin reset your account, sign in with password@123 first, then choose a private password here."
        />
      </main>
    </DashboardLayout>
  );
}
