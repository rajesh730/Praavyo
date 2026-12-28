"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { isInstalledApp } from "@pravyo/ui/installApp";
import { SIGNAL_EVERY_MS, visitorNumber } from "@/lib/client/visitSignal";

/**
 * Tells Praavyo that this screen is open, for the numbers in Super Admin's
 * Updates: at once, every few minutes while it is in sight, and when it is
 * left with pages not yet told. Draws nothing.
 */
export default function VisitSignal() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const role = session?.user?.role || "";
  const pages = useRef(0);

  useEffect(() => { pages.current += 1; }, [pathname]);

  useEffect(() => {
    // A page in the dashboard's viewer belongs to the screen around it.
    if (process.env.NODE_ENV !== "production" || status === "loading" || window.self !== window.top) return undefined;
    let last = 0;
    const send = (app = isInstalledApp()) => {
      const visitor = visitorNumber(role, window.localStorage);
      if (!visitor) return;
      last = Date.now();
      const body = JSON.stringify({ visitor, pages: pages.current, app });
      pages.current = 0;
      fetch("/api/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    };
    const inSight = () => document.visibilityState === "visible";
    const onChange = () => { if (inSight() ? Date.now() - last >= SIGNAL_EVERY_MS : pages.current > 0) send(); };
    if (inSight()) send();
    const timer = setInterval(() => inSight() && send(), SIGNAL_EVERY_MS);
    // Installed just now, before it was ever opened as an app.
    const onInstalled = () => send(true);
    document.addEventListener("visibilitychange", onChange);
    window.addEventListener("appinstalled", onInstalled);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onChange); window.removeEventListener("appinstalled", onInstalled); };
  }, [role, status]);

  return null;
}
