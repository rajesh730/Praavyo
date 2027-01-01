"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import ListSearch from "@/components/shared/ListSearch";
import Modal from "@/components/shared/Modal";
import { MESSAGES_PATH } from "@/lib/chat/chatRules";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import ChatFace from "./ChatFace";
import { matching } from "./NewGroup";

const MESSAGES_API = "/api/student/messages";

/** Everyone a student can send to: the chats first, then the people without one. */
export function receivers({ chats = [], classmates = [] }) {
  const started = new Set(chats.map(({ person }) => person));
  return [...chats, ...classmates.filter(({ id }) => !started.has(id)).map(({ id, name }) => ({ id, name, kind: "PAIR", fresh: true }))];
}

/** One row for each chat or friend, with its own Send button. */
export function ReceiverRows({ rows, sent, busy, onSend }) {
  return (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {rows.map((row) => (
        <li key={row.id} className="flex min-h-14 items-center gap-3 py-2 text-ink">
          <ChatFace kind={row.kind} name={row.name} size={40} />
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{row.name}</span>
          {sent.includes(row.id)
            ? <span role="status" className="inline-flex items-center gap-1.5 px-2 text-sm font-semibold text-success"><Check aria-hidden size={17} /> Sent</span>
            : <button type="button" disabled={Boolean(busy)} aria-label={`Send to ${row.name}`} onClick={() => onSend(row)} className="btn btn-primary btn-sm">{busy === row.id ? "Sending…" : "Send"}</button>}
        </li>
      ))}
    </ul>
  );
}

/** Sends a piece of writing into chats of one's own. */
export default function SendInMessage({ writing, title, onBack, onClose }) {
  const { answer, error } = useAnswer(MESSAGES_API);
  const [search, setSearch] = useState("");
  const [sent, setSent] = useState([]);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const data = answer?.data;
  const rows = receivers(data || {});

  const send = async (row) => {
    setBusy(row.id);
    setProblem("");
    try {
      const chat = row.fresh ? (await sendJson("POST", MESSAGES_API, { person: row.id })).data.id : row.id;
      await sendJson("POST", `${MESSAGES_API}/${chat}`, { action: "SHARE", writing });
      setSent((now) => [...now, row.id]);
    } catch (reason) {
      setProblem(reason.message);
    }
    setBusy("");
  };
  return (
    <Modal title="Send in Messages" about={title} size="sm" onClose={onClose} footer={<button type="button" onClick={sent.length ? onClose : onBack} className="btn btn-secondary w-full">{sent.length ? "Done" : "Back"}</button>}>
      {(problem || error) && <p role="alert" className="mb-2 text-sm font-medium text-danger">{problem || error}</p>}
      {!data && !error && <p className="py-4 text-center text-sm text-muted">One moment.</p>}
      {data?.off && <p className="py-4 text-center text-ink">{data.alone ? "Messages are closed for now" : "Your school has turned messages off"}</p>}
      {data && !data.off && rows.length === 0 && <p className="py-4 text-center text-ink">Nobody to send to yet. <Link href={MESSAGES_PATH} className="font-semibold text-brand-strong">Open Messages</Link></p>}
      {rows.length > 8 && <div className="mb-2"><ListSearch label="Search a friend" search={search} onSearch={setSearch} onClear={() => setSearch("")} /></div>}
      <ReceiverRows rows={matching(rows, search)} sent={sent} busy={busy} onSend={send} />
    </Modal>
  );
}
