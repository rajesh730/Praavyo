"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { MessageCircle, Plus } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { MESSAGES_PATH, chatChannel } from "@/lib/chat/chatRules";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import { reloadWorkIndicators } from "@/lib/client/workIndicatorsStore";
import { formatRelativeShort } from "@/lib/parents/parentFormat";
import ChatFace from "./ChatFace";
import ChatRoom from "./ChatRoom";
import NewChat from "./NewChat";

// Where the live signal does not reach, an open screen still looks again.
const LOOK_AGAIN = 10000;

export function ChatList({ chats, open }) {
  return (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {chats.map((chat) => (
        <li key={chat.id}>
          <Link href={`${MESSAGES_PATH}?chat=${chat.id}`} aria-current={chat.id === open ? "true" : undefined} className={`flex items-center gap-3 px-4 py-3 hover:bg-surface-2 ${chat.id === open ? "bg-brand-soft" : ""}`}>
            <ChatFace kind={chat.kind} name={chat.name} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className={`min-w-0 flex-1 truncate text-ink ${chat.unread ? "font-bold" : "font-semibold"}`}>{chat.name}</span>
                {chat.last && <span className="shrink-0 text-xs text-muted">{formatRelativeShort(chat.last.at)}</span>}
              </span>
              <span className={`block truncate text-sm ${chat.unread ? "font-semibold text-ink" : "text-muted"}`}>{chat.last ? `${chat.last.by ? `${chat.last.by}: ` : ""}${chat.last.text}` : "No messages yet"}</span>
            </span>
            {chat.unread && <span role="img" aria-label="New" className="h-2.5 w-2.5 shrink-0 rounded-full bg-danger" />}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Messages between classmates: the chats on the left, the open one on the right; on a phone one at a time. */
export default function StudentChats({ open = "" }) {
  const router = useRouter();
  const { data: session } = useSession();
  const { answer, error, again } = useAnswer("/api/student/messages");
  const [version, setVersion] = useState(0);
  const [writing, setWriting] = useState(false);

  const look = useCallback(() => { again(); setVersion((now) => now + 1); }, [again]);
  const changed = useCallback(() => { again(); reloadWorkIndicators({ silent: true }); }, [again]);
  useRealtimeChannel(session?.user?.schoolId ? chatChannel(session.user.schoolId) : "", (message) => {
    const { chat, started } = message?.payload || message || {};
    if (started || answer?.data.chats.some(({ id }) => id === chat)) look();
  });
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") look(); }, LOOK_AGAIN);
    return () => clearInterval(timer);
  }, [look]);

  const data = answer?.data;
  if (error && !data) return <AlertBanner type="error" title="Messages did not open" message={error} />;
  if (!data) return <LoadingState title="Opening messages" message="One moment." />;
  if (data.off) return <div className="card mx-auto max-w-2xl"><EmptyState icon={MessageCircle} title="Your school has turned messages off" /></div>;

  const start = async (body) => {
    const { data: made } = await sendJson("POST", "/api/student/messages", body);
    setWriting(false);
    again();
    router.push(`${MESSAGES_PATH}?chat=${made.id}`);
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h1>Messages</h1>
        <button type="button" onClick={() => setWriting(true)} className="btn btn-primary inline-flex items-center gap-1.5"><Plus aria-hidden size={18} /> New message</button>
      </div>
      <div className="grid gap-4 lg:h-[calc(100dvh-10.5rem)] lg:min-h-96 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section aria-label="Chats" className="card overflow-hidden lg:overflow-y-auto"><ChatList chats={data.chats} open={open} /></section>
        <section aria-label="Open chat" className={`card flex-col overflow-hidden lg:static lg:z-auto lg:flex lg:rounded-card lg:border ${open ? "fixed inset-0 z-[60] flex h-dvh rounded-none border-0 lg:h-auto" : "hidden"}`}>
          {open
            ? <ChatRoom key={open} id={open} version={version} onChanged={changed} onLeft={() => { again(); router.replace(MESSAGES_PATH); }} />
            : <p className="m-auto text-muted">Choose a chat</p>}
        </section>
      </div>
      {writing && <NewChat classmates={data.classmates} start={start} onClose={() => setWriting(false)} />}
    </div>
  );
}
