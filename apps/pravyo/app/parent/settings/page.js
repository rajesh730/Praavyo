"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { useParentApp } from "@/components/parent/ParentAppContext";
import { LOCALE_LABELS, SUPPORTED_LOCALES } from "@/lib/parents/parentI18n";
import ParentPushNotifications from "@/components/parent/ParentPushNotifications";
import { detachCurrentParentPushDevice } from "@/lib/client/parentPushSubscription";
import Glyph from "@/components/ui/Glyph";

const TABS = [
  ["display", "settings.display"],
  ["notifications", "settings.notifications"],
  ["school", "settings.school"],
  ["account", "settings.account"],
];

/** Settings in four tabs. Language comes first: it matters most to parents. */
export default function ParentSettingsPage() {
  return (
    <Suspense fallback={null}>
      <ParentSettings />
    </Suspense>
  );
}

export function ParentSettings() {
  const { t, parent, preferences, updatePreferences, childList } =
    useParentApp();
  const asked = useSearchParams().get("tab");
  const active = TABS.some(([id]) => id === asked) ? asked : "display";

  const signOutSecurely = async () => {
    await detachCurrentParentPushDevice().catch(() => {});
    await signOut({ callbackUrl: "/login" });
  };

  return (
    <div className="space-y-4">
      <h1 className="font-semibold text-ink">
        {t("settings.title")}
      </h1>
      <nav aria-label={t("settings.title")} className="grid grid-cols-2 gap-2">
        {TABS.map(([id, labelKey]) => (
          <Link key={id} href={`/parent/settings?tab=${id}`} aria-current={active === id ? "page" : undefined} className={`btn ${active === id ? "btn-primary" : "btn-secondary"}`}>
            {t(labelKey)}
          </Link>
        ))}
      </nav>

      {active === "display" && (
        <>
          <section className="card p-4">
            <h2 className="font-semibold text-ink">
              {t("settings.language")}
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3">
              {SUPPORTED_LOCALES.map((locale) => {
                const active = preferences.language === locale;
                return (
                  <button
                    key={locale}
                    type="button"
                    onClick={() => updatePreferences({ language: locale })}
                    aria-pressed={active}
                    className={[
                      "btn btn-secondary transition-colors",
                      active
                        ? "border-brand bg-brand text-white"
                        : "border-line bg-surface text-ink",
                    ].join(" ")}
                  >
                    {LOCALE_LABELS[locale]}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card p-4">
            <h2 className="font-semibold text-ink">{t("settings.calendar")}</h2>
            <div className="mt-3 grid grid-cols-1 gap-3">
              {["BS", "AD"].map((calendar) => {
                const active = preferences.calendarPreference === calendar;
                return (
                  <button
                    key={calendar}
                    type="button"
                    onClick={() =>
                      updatePreferences({ calendarPreference: calendar })
                    }
                    aria-pressed={active}
                    className={[
                      "btn btn-secondary transition-colors",
                      active
                        ? "border-brand bg-brand text-white"
                        : "border-line bg-surface text-ink",
                    ].join(" ")}
                  >
                    {calendar === "BS" ? "बिक्रम सम्वत् (BS)" : "AD"}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card space-y-3 p-4">
            <ToggleRow
              emoji="🔤"
              title={t("settings.simpleMode")}
              description={t("settings.simpleModeHelp")}
              checked={preferences.simpleMode}
              onChange={(value) => updatePreferences({ simpleMode: value })}
            />
            <ToggleRow
              emoji="📶"
              title={t("settings.dataSaver")}
              description={t("settings.dataSaverHelp")}
              checked={preferences.dataSaver}
              onChange={(value) => updatePreferences({ dataSaver: value })}
            />
          </section>
        </>
      )}

      {active === "notifications" && (
        <>
          <section className="card space-y-4 p-4">
            <ParentPushNotifications />
            <div className="space-y-3 border-t border-line pt-4">
              <ToggleRow
                emoji="🔔"
                title={t("settings.inApp")}
                checked={preferences.notifications?.inApp !== false}
                onChange={(value) =>
                  updatePreferences({
                    notifications: { ...preferences.notifications, inApp: value },
                  })
                }
              />
              <ToggleRow
                emoji="✉️"
                title={t("settings.email")}
                checked={preferences.notifications?.email !== false}
                onChange={(value) =>
                  updatePreferences({
                    notifications: { ...preferences.notifications, email: value },
                  })
                }
              />
            </div>
          </section>
        </>
      )}

      {active === "school" && (
        <>
          {/* Moving the child to another school. */}
          <Link href="/parent/transfer" className="card flex items-center justify-between gap-3 p-4 transition-colors hover:bg-surface-2">
            <span className="min-w-0">
              <span className="block font-semibold text-ink">{t("transfer.open")}</span>
              <span className="block text-sm text-muted">{t("transfer.openHint")}</span>
            </span>
            <span aria-hidden className="text-lg text-muted">›</span>
          </Link>

          {/* Feedback to the child's school (the school reads it in its inbox). */}
          <Link href="/parent/feedback" className="card flex items-center justify-between gap-3 p-4 transition-colors hover:bg-surface-2">
            <span className="min-w-0">
              <span className="block font-semibold text-ink">{t("feedback.open")}</span>
              <span className="block text-sm text-muted">{t("feedback.openHint")}</span>
            </span>
            <span aria-hidden className="text-lg text-muted">›</span>
          </Link>
        </>
      )}

      {active === "account" && (
        <>
          <section className="card p-4">
            <p className="break-words font-semibold text-ink">{parent?.name}</p>
            <p className="break-all text-sm text-muted">
              {parent?.email || parent?.phone}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t("settings.children", { count: childList.length })}
            </p>

            <button
              type="button"
              onClick={() => void signOutSecurely()}
              className="btn btn-secondary mt-4 w-full"
            >
              {t("settings.signOut")}
            </button>
          </section>
        </>
      )}

    </div>
  );
}

/** A large, obviously-tappable switch row. */
function ToggleRow({ emoji, title, description, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-[56px] w-full items-center gap-3 text-left"
    >
      {emoji ? (
        <span aria-hidden="true" className="text-xl">
          <Glyph emoji={emoji} />
        </span>
      ) : null}

      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">
          {title}
        </span>
        {description ? (
          <span className="block text-xs text-muted">
            {description}
          </span>
        ) : null}
      </span>

      <span
        aria-hidden="true"
        className={[
          "relative h-7 w-12 shrink-0 rounded-full transition-colors",
          checked ? "bg-brand" : "bg-line",
        ].join(" ")}
      >
        <span
          className={[
            "absolute top-1 h-5 w-5 rounded-full bg-surface transition-colors",
            checked ? "left-6" : "left-1",
          ].join(" ")}
        />
      </span>
    </button>
  );
}
