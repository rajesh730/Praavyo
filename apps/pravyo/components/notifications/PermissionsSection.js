"use client";

import { Bell } from "lucide-react";
import DevicePushBanner from "@/components/notifications/DevicePushBanner";

/**
 * "Notifications" in every role's settings: turn this phone or laptop's
 * alerts on or off, and send a test.
 *
 * Pass `children` to show a role's own control instead (parents use theirs,
 * which enforces the shared-phone rule).
 */
export default function PermissionsSection({ role, title = "Notifications", description, children, className = "" }) {
  return (
    <section className={className} aria-labelledby="settings-permissions-title">
      <h2 id="settings-permissions-title" className="flex items-center gap-2 font-semibold text-ink">
        <Bell size={18} className="text-brand" aria-hidden />
        {title}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {description || "Set separately on each phone or laptop."}
      </p>
      <div className="mt-3">
        {children ?? <DevicePushBanner role={role} variant="card" />}
      </div>
    </section>
  );
}
