"use client";

import { useState } from "react";
import { Award, Check, Lock } from "lucide-react";
import { useNotification } from "@/components/notifications/NotificationSystem";
import { sendJson } from "@/lib/client/sendJson";
import { LEVELS } from "@/lib/khoj/khoj";

/** The three levels, reached or not, with their certificates. */
export default function KhojLevels({ me }) {
  const { error: failed } = useNotification();
  const [busy, setBusy] = useState(false);
  const open = async (words) => {
    const code = me.certificates.find((one) => one.words === words)?.code;
    setBusy(true);
    try {
      window.location.assign(`/khoj/certificate/${code || (await sendJson("POST", "/api/khoj/certificate", { words })).data.code}`);
    } catch (reason) {
      failed(reason.message);
      setBusy(false);
    }
  };
  return (
    <ul className="list m-0 list-none divide-y divide-line p-0">
      {LEVELS.map(({ words, name, certificate }) => {
        const reached = me.words >= words;
        const Icon = reached ? Check : Lock;
        return (
          <li key={name} className="flex items-center gap-3 px-4 py-3">
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${reached ? "bg-success-soft text-success" : "bg-surface-2 text-muted"}`}><Icon aria-hidden size={18} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{name}</span>
              <span className="block text-sm text-muted">{words} words{certificate && !reached && ", with a certificate"}</span>
            </span>
            {reached && certificate && <button type="button" disabled={busy} onClick={() => open(words)} className="btn btn-secondary btn-sm"><Award aria-hidden /> Certificate</button>}
          </li>
        );
      })}
    </ul>
  );
}
