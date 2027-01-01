"use client";

import { useState } from "react";
import { School, Target } from "lucide-react";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";
import useAnswer from "@/lib/client/useAnswer";
import { sendJson } from "@/lib/client/sendJson";
import { isCompletedEvent, isTerminalEvent } from "@/lib/events/eventListTaxonomy";

function AskTeacher() {
  const { answer } = useAnswer("/api/student/my-school");
  const teacher = answer?.data?.classTeacher;
  return (
    <p className="flex gap-2.5 text-ink">
      <School aria-hidden size={20} className="mt-0.5 shrink-0 text-brand" />
      <span>Your school chooses who takes part. Ask your class teacher{teacher && <>, <strong>{teacher}</strong>,</>} if you want to join.</span>
    </p>
  );
}

/**
 * On an event's page, where this student stands and the one thing they can do.
 * `event` comes from the student's own list, so the list and the page agree.
 */
export function Standing({ event, busy, onJoin, onLeave }) {
  if (isCompletedEvent(event) || isTerminalEvent(event)) return null;
  const joined = Boolean(event.participationStatus);
  const fits = !joined && event.fits;
  let body;
  if (joined) {
    if (!event.canWithdraw) return null;
    body = <button type="button" onClick={onLeave} disabled={busy} className="btn btn-secondary max-sm:w-full">I cannot come</button>;
  } else if (event.canRequest) {
    if (!["OPEN", "FILLING"].includes(event.eventStatus)) return null;
    body = <button type="button" onClick={onJoin} disabled={busy} className="btn btn-primary max-sm:w-full">{busy ? "Joining…" : "Join this event"}</button>;
  } else if (event.isGradeEligible === false) {
    body = <p className="text-ink">{event.ineligibilityReason}</p>;
  } else {
    body = <AskTeacher />;
  }
  return (
    <section aria-label="Joining" className="card mt-4 space-y-3 p-4">
      {fits && (
        <p className="flex gap-2.5 text-ink">
          <Target aria-hidden size={20} className="mt-0.5 shrink-0 text-brand" />
          <span>This goes with your direction: <strong>{event.fits}</strong></span>
        </p>
      )}
      {body}
    </section>
  );
}

export default function StudentEventStanding({ eventId, onChange }) {
  const { answer, again } = useAnswer("/api/events/hub/available");
  const [busy, setBusy] = useState(false);
  const event = answer?.events?.find(({ _id }) => String(_id) === String(eventId));
  if (!event) return null;

  const send = async (method) => {
    setBusy(true);
    try {
      await sendJson(method, `/api/events/${eventId}/participate`);
      again();
      await onChange?.();
    } catch (reason) {
      await showMessage({ title: method === "POST" ? "You could not join" : "You are still on the list", message: reason.message });
    } finally {
      setBusy(false);
    }
  };
  const leave = async () => {
    if (await askConfirm({ title: "You cannot come?", message: "Your place will be given up.", confirmLabel: "Give up my place", tone: "danger" })) await send("DELETE");
  };
  return <Standing event={event} busy={busy} onJoin={() => send("POST")} onLeave={leave} />;
}
