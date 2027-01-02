"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { MessageCircle, Search, Users } from "lucide-react";
import PersonPhoto from "@/components/profile/PersonPhoto";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { showMessage } from "@pravyo/ui/dialogs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { MESSAGES_PATH, chatChannel, houseOf } from "@/lib/chat/chatRules";
import { CONNECTIONS_PATH } from "@/lib/chat/followRules";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import { setWorkIndicator } from "@/lib/client/workIndicatorsStore";
import { formatRelativeShort } from "@/lib/parents/parentFormat";
import ChatFace from "./ChatFace";
import { PeopleRows } from "./FollowButton";
import ChatRoom from "./ChatRoom";
import NewGroup, { matching } from "./NewGroup";

// Where the live signal does not reach, an open screen still looks again.
const LOOK_AGAIN = 10000;

/** With `onOpen` a chat opens where the list stands; without it, at its own address. */
export function ChatList({ chats, open, onOpen }) {
  const row = (chat) => {
    const look = { "aria-current": chat.id === open ? "true" : undefined, className: `flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 ${chat.id === open ? "bg-brand-soft" : ""}` };
    return onOpen ? { as: "button", type: "button", onClick: () => onOpen(chat.id), ...look } : { as: Link, href: `${MESSAGES_PATH}?chat=${chat.id}`, ...look };
  };
  return (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {chats.map((chat) => { const { as: Row, ...given } = row(chat); return (
        <li key={chat.id}>
          <Row {...given}>
            <ChatFace kind={chat.kind} name={chat.name} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className={`min-w-0 flex-1 truncate text-ink ${chat.unread ? "font-bold" : "font-semibold"}`}>{chat.name}</span>
                {chat.last && <span className="shrink-0 text-xs text-muted">{formatRelativeShort(chat.last.at)}</span>}
              </span>
              <span className={`block truncate text-sm ${chat.unread ? "font-semibold text-ink" : "text-muted"}`}>{chat.last ? `${chat.last.by ? `${chat.last.by}: ` : ""}${chat.last.text}` : "No messages yet"}</span>
            </span>
            {chat.unread && <span role="img" aria-label="New" className="h-2.5 w-2.5 shrink-0 rounded-full bg-danger" />}
          </Row>
        </li>
      ); })}
    </ul>
  );
}

/** On top of the list: search, and the three dots with "Make a group" (owner, 2027-01-01). */
export function ListTop({ search, onSearch, canGroup, onGroup }) {
  return (
    <div className={`flex items-center gap-1 border-b border-line py-2 pl-3 ${canGroup ? "pr-1" : "pr-3"}`}>
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">Search a friend</span>
        <Search aria-hidden size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input type="search" placeholder="Search a friend" value={search} onChange={(event) => onSearch(event.target.value)} className="input w-full !pl-10" />
      </label>
      {canGroup && <OptionsMenu label="More in Messages" title="Messages" options={[{ label: "Make a group", icon: Users, onSelect: onGroup }]} />}
    </div>
  );
}

/** Under the chats: everyone without a chat yet. A tap on a name opens one. */
export function Classmates({ people, busy, onPerson }) {
  return (
    <ul aria-label="Classmates" className="m-0 list-none divide-y divide-line border-t border-line p-0">
      {people.map((person) => (
        <li key={person.id}>
          <button type="button" disabled={busy} onClick={() => onPerson(person.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-ink hover:bg-surface-2">
            <PersonPhoto name={person.name} size={44} /><span className="min-w-0 flex-1 truncate">{person.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Followers the search found, who cannot be written to yet: Follow back stands right there. */
export function FollowersFound({ people, onDone }) {
  if (!people.length) return null;
  return (
    <section aria-label="Followers" className="border-t border-line">
      <p className="px-4 pt-3 text-sm text-muted">You can write to followers near your grade after you follow back.</p>
      <PeopleRows people={people} plain onDone={onDone} />
    </section>
  );
}

/**
 * Messages between classmates: the chats on the left, the open one on the
 * right; on a phone one at a time. `onOpen`: inside the small window in the
 * corner (MessagesDock.js), also one at a time.
 */
export default function StudentChats({ open = "", onOpen }) {
  const router = useRouter();
  const { data: session } = useSession();
  const { answer, error, again } = useAnswer("/api/student/messages");
  const [version, setVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [grouping, setGrouping] = useState(false);
  const [busy, setBusy] = useState(false);

  const look = useCallback(() => { again(); setVersion((now) => now + 1); }, [again]);
  useRealtimeChannel(houseOf(session?.user) ? chatChannel(houseOf(session.user)) : "", (message) => {
    const { chat, started } = message?.payload || message || {};
    if (started || answer?.data.chats.some(({ id }) => id === chat)) look();
  });
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") look(); }, LOOK_AGAIN);
    return () => clearInterval(timer);
  }, [look]);

  // Read here means read on the menu too, without asking the server again.
  const seen = answer?.data;
  useEffect(() => { if (seen) setWorkIndicator("student.messages", seen.chats.filter(({ unread }) => unread).length); }, [seen]);

  const go = onOpen || ((id) => (id ? router.push(`${MESSAGES_PATH}?chat=${id}`) : router.replace(MESSAGES_PATH)));
  const data = answer?.data;
  if (error && !data) return <AlertBanner type="error" title="Messages did not open" message={error} />;
  if (!data) return <LoadingState title="Opening messages" message="One moment." />;
  if (data.off) return <div className="card mx-auto max-w-2xl"><EmptyState icon={MessageCircle} title={data.alone ? "Messages are closed for now" : "Your school has turned messages off"} /></div>;

  const start = async (body) => {
    const { data: made } = await sendJson("POST", "/api/student/messages", body);
    setGrouping(false);
    again();
    go(made.id);
  };
  const writeTo = async (person) => {
    setBusy(true);
    await start({ person }).catch((reason) => showMessage({ title: reason.message }));
    setBusy(false);
  };
  const started = new Set(data.chats.map(({ person }) => person));

  const chats = matching(data.chats, search);
  const others = matching(data.classmates.filter(({ id }) => !started.has(id)), search);
  // Without a search they stand in Connections only.
  const followers = search.trim() ? matching(data.followers || [], search) : [];

  const list = (
    <>
      {(!data.alone || data.chats.length + data.classmates.length + data.followers.length > 0) && <ListTop search={search} onSearch={setSearch} canGroup={!data.alone && data.classmates.length > 1} onGroup={() => setGrouping(true)} />}
      <ChatList chats={chats} open={open} onOpen={onOpen} />
      <Classmates people={others} busy={busy} onPerson={writeTo} />
      <FollowersFound people={followers} onDone={again} />
      {search && !chats.length && !others.length && !followers.length && <p className="p-4 text-center text-muted">Nobody found</p>}
      {data.alone && !search && !chats.length && !others.length && <EmptyState icon={MessageCircle} title="Nobody to write to yet" description="You can write to students near your grade once you follow each other." action={<Link href={CONNECTIONS_PATH} className="btn btn-primary">Connections</Link>} />}
    </>
  );
  const room = open && <ChatRoom key={open} id={open} version={version} onChanged={again} onLeft={() => { again(); go(""); }} onBack={onOpen && (() => go(""))} />;
  const group = grouping && <NewGroup classmates={data.classmates} start={start} onClose={() => setGrouping(false)} />;
  if (onOpen) return <>{room || <div className="h-full overflow-y-auto overscroll-contain">{list}</div>}{group}</>;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="grid gap-4 lg:h-[calc(100dvh-7rem)] lg:min-h-96 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section aria-label="Chats" className="card overflow-hidden lg:overflow-y-auto">{list}</section>
        <section aria-label="Open chat" className={`card flex-col overflow-hidden lg:static lg:z-auto lg:flex lg:rounded-card lg:border ${open ? "fixed inset-0 z-[60] flex h-dvh rounded-none border-0 lg:h-auto" : "hidden"}`}>
          {room || <p className="m-auto text-muted">Choose a chat</p>}
        </section>
      </div>
      {group}
    </div>
  );
}
