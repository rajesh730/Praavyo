"use client";

import { useState } from "react";
import { CalendarX2, Globe2 } from "lucide-react";
import { dateOf } from "@/lib/attendance/months";
import { formatParentDate } from "@/lib/parents/parentFormat";
import { askConfirm } from "@pravyo/ui/dialogs";
import { useParentApp, useParentFetch, useParentResource } from "./ParentAppContext";

export function noteDays(note, { t, calendar }) {
  const say = (day) => formatParentDate(dateOf(day), { locale: t.locale, calendar, relative: false });
  return note.from === note.to ? say(note.from) : t("absence.until", { from: say(note.from), to: say(note.to) });
}

function Ask({ icon: Icon, title, body, busy, onAnswer, t, children }) {
  return (
    <article className="card border-l-4 border-l-marigold p-4 [overflow-wrap:anywhere]">
      <div className="flex gap-3">
        <Icon aria-hidden size={22} className="mt-0.5 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-ink">{title}</h3>
          <p className="mt-1 text-body">{body}</p>
          {children}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onAnswer(true)}>{t("permit.yes")}</button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => onAnswer(false)}>{t("permit.no")}</button>
      </div>
    </article>
  );
}

/** What the child asks this parent, each with one yes or no. `open`: also show that the profile is on the internet. */
export default function ParentPermissions({ childName, open = false }) {
  const { t, preferences } = useParentApp();
  const ask = useParentFetch();
  const { data, reload } = useParentResource("/api/parent/permissions");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = String(childName || "").split(" ")[0];
  const answer = async (body) => {
    setBusy(true);
    setFailed(false);
    try {
      await ask("/api/parent/permissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch {
      setFailed(true);
    }
    setBusy(false);
    reload();
  };
  const takeOff = async () => {
    if (await askConfirm({ title: t("permit.takeOffSure"), confirmLabel: t("permit.takeOff"), cancelLabel: t("common.cancel") })) answer({ what: "PROFILE", yes: false });
  };

  const asked = data?.profile === "ASKED";
  const isOpen = open && data?.profile === "OPEN";
  if (!asked && !isOpen && !data?.absences?.length && !failed) return null;
  return (
    <section aria-label={t("permit.title")} className="space-y-3">
      {(data?.absences || []).map((note) => (
        <Ask key={note.id} icon={CalendarX2} t={t} busy={busy} title={t("permit.absenceTitle", { name })} body={t("permit.absenceBody", { name })} onAnswer={(yes) => answer({ what: "ABSENCE", id: note.id, yes })}>
          <p className="mt-2 font-semibold text-ink">{noteDays(note, { t, calendar: preferences.calendarPreference })}</p>
          <p className="text-sm text-muted">{[t(`absence.${note.reason}`), note.note].filter(Boolean).join(": ")}</p>
        </Ask>
      ))}
      {asked && <Ask icon={Globe2} t={t} busy={busy} title={t("permit.profileTitle", { name })} body={t("permit.profileBody", { name })} onAnswer={(yes) => answer({ what: "PROFILE", yes })}><p className="mt-2 text-sm text-muted">{t("permit.profileShows")}</p></Ask>}
      {isOpen && (
        <div className="card flex flex-wrap items-center gap-3 p-4">
          <Globe2 aria-hidden size={20} className="shrink-0 text-body" />
          <p className="min-w-0 flex-1 basis-52 text-ink">{t("permit.profileOpen", { name })}</p>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={takeOff}>{t("permit.takeOff")}</button>
        </div>
      )}
      {failed && <p role="alert" className="text-sm font-medium text-danger">{t("permit.failed")}</p>}
    </section>
  );
}
