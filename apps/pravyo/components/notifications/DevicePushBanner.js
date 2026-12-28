"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, BellOff } from "lucide-react";
import {
  forgetThisDevice,
  isPushSupported,
  loadPushStatus,
  needsHomeScreenInstall,
  ALERTS_LATER_KEY,
  sendTestNotification,
  subscribeThisDevice,
} from "@pravyo/ui/devicePush";
import AlertsPopup, { asksForAlerts } from "@/components/notifications/AlertsPopup";
import { isTurnedOff, rememberTurnedOff } from "@/lib/client/alertsTurnedOff";

function readDismissed() {
  try {
    return window.sessionStorage.getItem(ALERTS_LATER_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Turns on phone/laptop notifications for the signed-in account (owner,
 * 2026-11-22: every notice must ring the device and stay in its tray).
 *
 * - Permission already granted: silently (re)binds this device on every load.
 * - Not asked yet: a popup on the first screen after signing in. "Not now"
 *   hides it until the next sign-in, or until Praavyo is opened again.
 * - Blocked: how to allow it again in the browser's site settings.
 * - iPhone Safari: Add to Home Screen first, the only way iOS allows it. The
 *   popup about the app says how (components/pwa/InstallPopup.js).
 *
 * - Turned off in Settings: stays off until turned on again there.
 *
 * `variant="card"` is the always-visible version for the Notifications section
 * of every role's settings (components/notifications/PermissionsSection.js),
 * with a test button so anyone can check their device really rings.
 */
export default function DevicePushBanner({ role, variant = "banner", t }) {
  const [state, setState] = useState({ phase: "loading", message: "", busy: false, reason: "" });
  // Nothing renders until the status loads, so reading storage here cannot
  // make the server and browser markup differ.
  const [dismissed, setDismissed] = useState(() => typeof window !== "undefined" && readDismissed());
  const [publicKey, setPublicKey] = useState("");

  const set = (patch) => setState((current) => ({ ...current, ...patch }));

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isPushSupported()) {
        if (active) set({ phase: needsHomeScreenInstall() ? "ios" : "unsupported" });
        return;
      }
      try {
        const status = await loadPushStatus(role);
        if (!active) return;
        // Shared family phones never get push (parent privacy rule).
        if (!status.enabled || status.allowedOnDevice === false) {
          return set({ phase: "unconfigured", reason: status.allowedOnDevice === false ? "shared" : "off" });
        }
        setPublicKey(status.publicKey || "");
        if (Notification.permission === "denied") return set({ phase: "blocked" });
        if (isTurnedOff(role)) return set({ phase: "off" });
        if (Notification.permission === "granted") {
          await subscribeThisDevice(role, status.publicKey);
          if (active) set({ phase: "on" });
          return;
        }
        set({ phase: "ask" });
      } catch (error) {
        if (active) set({ phase: "error", message: error.message });
      }
    })();
    return () => {
      active = false;
    };
  }, [role]);

  const turnOn = useCallback(async () => {
    set({ busy: true, message: "" });
    try {
      const permission = await Notification.requestPermission();
      if (permission === "denied") return set({ phase: "blocked", busy: false });
      if (permission !== "granted") return set({ busy: false });
      await subscribeThisDevice(role, publicKey);
      rememberTurnedOff(role, false);
      const message = await sendTestNotification().catch(() => "");
      set({ phase: "on", busy: false, message: message ? "Notifications are on. A test notification was sent to this device." : "" });
    } catch (error) {
      set({ busy: false, message: error.message });
    }
  }, [publicKey, role]);

  const turnOff = useCallback(async () => {
    set({ busy: true, message: "" });
    try {
      await forgetThisDevice();
      rememberTurnedOff(role, true);
      set({ phase: "off", busy: false });
    } catch (error) {
      set({ busy: false, message: error.message });
    }
  }, [role]);

  const test = useCallback(async () => {
    set({ busy: true, message: "" });
    try {
      set({ busy: false, message: await sendTestNotification() });
    } catch (error) {
      set({ busy: false, message: error.message });
    }
  }, []);

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(ALERTS_LATER_KEY, "1");
    } catch {
      // Private mode: hidden for this page view only.
    }
    setDismissed(true);
  };

  const { phase, message, busy, reason } = state;
  // The banner stays silent when push is unavailable; settings explain why.
  if (phase === "loading" || (phase === "unconfigured" && variant === "banner")) return null;

  if (variant === "banner") {
    if (!asksForAlerts({ phase, dismissed })) return null;
    return <AlertsPopup phase={phase} busy={busy} error={message} onAllow={turnOn} onClose={dismiss} t={t} />;
  }

  const copy = {
    ask: {
      icon: BellRing,
      title: "Alerts are off on this device",
      text: "Turn them on so this phone or laptop rings for every new Praavyo alert.",
    },
    on: {
      icon: BellRing,
      title: "Notifications are on for this device",
      text: "Every new Praavyo alert rings this device and stays in its notifications until you open it.",
    },
    off: {
      icon: BellOff,
      title: "Notifications are off on this device",
      text: "New alerts still appear in the bell inside Praavyo.",
    },
    blocked: {
      icon: BellOff,
      title: "Notifications are blocked in this browser",
      text: "Tap the lock icon next to the web address, set Notifications to Allow, then reload the page.",
    },
    ios: {
      icon: BellRing,
      title: "Add Praavyo to your Home Screen for notifications",
      text: "On iPhone and iPad, tap Share, then Add to Home Screen, open Praavyo from there and turn notifications on.",
    },
    unconfigured: {
      icon: BellOff,
      title: "Notifications are not available here",
      text: reason === "shared"
        ? "This is a shared family phone, so notifications stay off on it."
        : "Device notifications are not switched on for Praavyo yet.",
    },
    unsupported: {
      icon: BellOff,
      title: "This browser cannot show notifications",
      text: "Open Praavyo in Chrome, Edge or Firefox to get notifications on this device.",
    },
    error: {
      icon: BellOff,
      title: "Notifications could not be checked",
      text: message || "Reload the page to try again.",
    },
  }[phase];
  const Icon = copy.icon;

  return (
    <div>
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-strong">
          <Icon size={18} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{copy.title}</p>
          <p className="mt-0.5 text-sm text-muted">{copy.text}</p>
          {message && phase !== "error" && <p className="mt-1 text-sm font-semibold text-brand-strong">{message}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {(phase === "ask" || phase === "off") && (
            <button type="button" onClick={turnOn} disabled={busy} className="btn btn-primary btn-sm">
              {busy ? "Turning on…" : "Turn on"}
            </button>
          )}
          {phase === "on" && (
            <button type="button" onClick={test} disabled={busy} className="btn btn-secondary btn-sm">
              {busy ? "Please wait…" : "Send a test"}
            </button>
          )}
          {phase === "on" && (
            <button type="button" onClick={turnOff} disabled={busy} className="btn btn-ghost btn-sm">
              Turn off
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
