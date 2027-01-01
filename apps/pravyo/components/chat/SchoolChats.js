"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";
import AppDate from "@/components/common/AppDate";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { PAUSE_DAYS } from "@/lib/chat/chatRules";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { reloadWorkIndicators } from "@/lib/client/workIndicatorsStore";

const ADDRESS = "/api/school/student-messages";

/** What the school sees and decides, drawn from what the server said. */
export function SchoolChatsView({ data, busy, decide, praavyo = false }) {
  const on = !data.off;
  const turn = async () => {
    if (on && !(await askConfirm({ title: "Turn student messages off?", message: "Students cannot open their chats until you turn it on again. Nothing is deleted.", confirmLabel: "Turn off" }))) return;
    decide({ action: on ? "OFF" : "ON" });
  };
  const stop = async (message) => {
    if (await askConfirm({ title: `Stop ${message.name}'s messages?`, message: `The message is deleted, and ${message.name} cannot write to anyone for ${PAUSE_DAYS} days.`, confirmLabel: "Stop messages" })) decide({ action: "STOP", id: message.id });
  };
  return (
    <div className="max-w-3xl space-y-4">
      <section className="card flex items-center gap-4 p-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-base">{praavyo ? "Messages without a school" : "Student messages"} are {on ? "on" : "off"}</h2>
          <p className="text-sm text-muted">{praavyo ? "Students without a school write to each other after both follow." : "From Grade 6, students write only to their own class."} You see only a reported message and the few before it.</p>
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label="Student messages" disabled={busy} onClick={turn} className={`relative inline-flex h-9 w-16 shrink-0 items-center rounded-full border transition-colors disabled:opacity-60 ${on ? "border-success bg-success" : "border-line-strong bg-line"}`}>
          <span aria-hidden className={`inline-block h-7 w-7 rounded-full bg-white transition-transform ${on ? "translate-x-8" : "translate-x-1"}`} />
        </button>
      </section>
      {(!praavyo || data.messages.length > 0) && <section aria-labelledby="reported-messages">
        <h2 id="reported-messages" className="mb-2">Reported messages</h2>
        {data.messages.length === 0 ? <div className="card"><EmptyState icon={MessageCircle} title="Nothing is reported" /></div> : (
          <ul className="m-0 list-none space-y-3 p-0">
            {data.messages.map((message) => (
              <li key={message.id} className="card p-4">
                <p className="text-sm text-muted">{message.where}, <AppDate value={message.at} mode="dateTime" /></p>
                {message.before.length > 0 && <ul className="my-2 list-none space-y-1 border-l-2 border-line p-0 pl-3 text-sm text-body">{message.before.map((one) => <li key={one.id} className="[overflow-wrap:anywhere]"><strong className="font-semibold">{one.name}:</strong> {one.text}</li>)}</ul>}
                <p className="mt-1 font-semibold text-ink">{message.name}{message.grade && `, ${message.grade}`}</p>
                <p className="rounded-control bg-danger-soft px-3 py-2 text-ink [overflow-wrap:anywhere]">{message.text}</p>
                <p className="mt-1 text-sm text-muted">{message.reason}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => decide({ action: "REMOVE", id: message.id })} className="btn btn-danger btn-sm">Delete it</button>
                  <button type="button" disabled={busy} onClick={() => decide({ action: "KEEP", id: message.id })} className="btn btn-secondary btn-sm">It is fine</button>
                  <button type="button" disabled={busy} onClick={() => stop(message)} className="btn btn-ghost btn-sm text-danger">Stop messages for {PAUSE_DAYS} days</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>}
      {data.paused.length > 0 && (
        <section aria-labelledby="stopped-students">
          <h2 id="stopped-students" className="mb-2">Stopped</h2>
          <ul className="card m-0 list-none divide-y divide-line p-0">
            {data.paused.map((one) => (
              <li key={one.id} className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{one.name}</p><p className="text-sm text-muted">{one.grade}, until <AppDate value={one.until} /></p></div>
                <button type="button" disabled={busy} onClick={() => decide({ action: "ALLOW", id: one.id })} className="btn btn-secondary btn-sm">Allow again</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** For a school its own students; `praavyo`: the students without a school. */
export default function SchoolChats({ praavyo = false }) {
  const address = praavyo ? "/api/admin/student-messages" : ADDRESS;
  const { answer, error, again } = useAnswer(address);
  const [busy, setBusy] = useState(false);
  const decide = async (body) => {
    setBusy(true);
    try {
      await sendJson("POST", address, body);
    } catch (reason) {
      await showMessage({ title: reason.message });
    }
    setBusy(false);
    again();
    reloadWorkIndicators({ silent: true });
  };
  if (error && !answer) return <AlertBanner type="error" title="Student messages did not open" message={error} />;
  if (!answer) return <LoadingState title="Opening student messages" message="One moment." />;
  return <SchoolChatsView data={answer.data} busy={busy} decide={decide} praavyo={praavyo} />;
}
