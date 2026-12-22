"use client";

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { deviceRingsForPush } from "@pravyo/ui/devicePush";
import { useNotification } from "@/components/notifications/NotificationSystem";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import { installNotificationSoundUnlock, playNewNotificationSound } from "@/lib/client/notificationSound";
import { reloadWorkIndicators } from "@/lib/client/workIndicatorsStore";

/** Sent to the window when a new inquiry arrives (the open inbox reloads). */
export const INQUIRY_EVENT = "praavyo:new-inquiry";

const POLL_MS = 60000;

/**
 * Alerts an open school tab the moment an inquiry or admission application
 * arrives, on every /school page (app/school/layout.js): a message on screen,
 * a sound, and the Inquiries badge. Renders nothing.
 *
 * It hears about one from the realtime channel or from the device push, and
 * checks every minute in case both were missed. The exam pages have no
 * dashboard realtime connection, so there it relies on the push and the minute.
 */
export default function SchoolInquiryAlert() {
  const { data: session } = useSession();
  const pathname = usePathname() || "";
  const school = session?.user?.role === "SCHOOL_ADMIN" && !session?.error ? String(session.user.id || "") : "";
  const enabled = Boolean(school) && pathname !== "/school/suspended" && !pathname.endsWith("/print");
  const realtime = !/^\/school\/(cas|internal-exam)(\/|$)/.test(pathname);
  return enabled ? <InquiryWatcher key={school} realtime={realtime} /> : null;
}

function InquiryWatcher({ realtime }) {
  const { info } = useNotification();
  // When the newest inquiry already known to this tab arrived; null = not loaded yet.
  const knownRef = useRef(null);
  const busyRef = useRef(false);
  // A signal that lands during a check runs one more check afterwards.
  const againRef = useRef(false);

  const check = useCallback(async () => {
    if (busyRef.current) {
      againRef.current = true;
      return;
    }
    busyRef.current = true;
    try {
      do {
        againRef.current = false;
        const response = await fetch("/api/school/inquiries/latest", { cache: "no-store" });
        if (!response.ok) return;
        const { latest } = (await readJson(response)).data || {};
        const at = latest ? new Date(latest.createdAt).getTime() : 0;
        const known = knownRef.current;
        knownRef.current = Math.max(at, known ?? 0);
        // The first answer is only the starting point.
        if (known === null || at <= known) continue;

        info(`${latest.type === "ADMISSION" ? "New admission application" : "New inquiry"} from ${latest.name}`, 8000);
        window.dispatchEvent(new Event(INQUIRY_EVENT));
        void reloadWorkIndicators({ silent: true });
        // With push on, the device's own notification already rings (sw.js).
        if (!(await deviceRingsForPush().catch(() => false))) await playNewNotificationSound();
      } while (againRef.current);
    } catch {
      // Offline or signed out: the next check tries again.
    } finally {
      busyRef.current = false;
    }
  }, [info]);

  useEffect(() => installNotificationSoundUnlock(), []);

  useEffect(() => {
    void check();
    const timer = setInterval(() => void check(), POLL_MS);
    return () => clearInterval(timer);
  }, [check]);

  useRealtimeChannel("school-notifications", check, { enabled: realtime });

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    const onMessage = (event) => {
      if (event.data?.type === "PRAVYO_PUSH_NOTIFICATION") void check();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [check]);

  return null;
}
