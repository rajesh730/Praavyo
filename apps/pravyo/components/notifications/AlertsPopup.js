"use client";

import Modal from "@/components/shared/Modal";

const WORDS = {
  "alerts.popupTitle": "Turn on notifications",
  "alerts.popupAsk": "So this device rings when there is something new for you.",
  "alerts.popupBlocked": "They are blocked on this device. Open your browser's site settings for Praavyo, set Notifications to Allow, then open Praavyo again.",
  "alerts.popupIos": "On an iPhone or iPad, tap Share, then Add to Home Screen. Open Praavyo from there and sign in.",
  "alerts.allow": "Allow notifications",
  "alerts.notNow": "Not now",
  "alerts.wait": "Please wait…",
};

const TEXT = { ask: "alerts.popupAsk", blocked: "alerts.popupBlocked", ios: "alerts.popupIos" };

/** Whether the popup opens: alerts can ring here but do not yet. */
export function asksForAlerts({ phase, dismissed = false }) {
  return phase in TEXT && !dismissed;
}

/**
 * Asks to allow notifications after signing in (owner, 2026-12-27). A browser
 * shows its own question only after a tap, so this one comes first. `error`:
 * why turning them on failed. `t`: the parents' own words.
 */
export default function AlertsPopup({ phase, busy = false, error = "", onAllow, onClose, t = (key) => WORDS[key] }) {
  return (
    <Modal
      size="sm"
      onClose={onClose}
      title={t("alerts.popupTitle")}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-ghost">{t("alerts.notNow")}</button>
          {phase === "ask" && (
            <button type="button" onClick={onAllow} disabled={busy} className="btn btn-primary">
              {t(busy ? "alerts.wait" : "alerts.allow")}
            </button>
          )}
        </>
      }
    >
      <p className="text-ink">{t(TEXT[phase])}</p>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{error}</p>}
    </Modal>
  );
}
