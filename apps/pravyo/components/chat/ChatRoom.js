"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Ban, Feather, Flag, LogOut, Pencil, Send, Trash2, UserPlus, Users, X } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";
import AppDate from "@/components/common/AppDate";
import { ReportSheet } from "@/components/social/Comments";
import Modal from "@/components/shared/Modal";
import LoadingState from "@/components/ui/LoadingState";
import { MESSAGES_PATH, MOST_LETTERS, NAME_LETTERS } from "@/lib/chat/chatRules";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { withDayBreaks } from "@/lib/messaging/messageDays";
import { formatParentTime } from "@/lib/parents/parentFormat";
import { plural } from "@/lib/shared/plural";
import ChatFace from "./ChatFace";
import { PickPeople } from "./NewGroup";

const STEP = 50;

function Bubble({ message, named, alone, onReport, onTakeBack }) {
  const { mine } = message;
  const options = mine
    ? [{ label: "Delete", icon: Trash2, onSelect: () => onTakeBack(message), danger: true }]
    : [!message.checked && { label: alone ? "Report to Praavyo" : "Report to my school", icon: Flag, onSelect: () => onReport(message), danger: true }];
  return (
    <li className={`flex items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}>
      <div className={`max-w-[78%] rounded-card px-3.5 py-2 ${mine ? "rounded-br-control bg-brand text-white" : "rounded-bl-control border border-line bg-surface text-ink"}`}>
        {named && !mine && <p className="text-xs font-semibold text-brand-strong">{message.name}</p>}
        {message.writing ? <SharedWriting writing={message.writing} /> : <p className="[overflow-wrap:anywhere]">{message.text}</p>}
        <p className={`text-right text-2xs ${mine ? "text-white" : "text-muted"}`}>{formatParentTime(message.createdAt)}</p>
      </div>
      {options.some(Boolean) && <OptionsMenu label="Message options" options={options} className="btn-icon btn-ghost btn-sm text-muted" />}
    </li>
  );
}

/** Writing that someone shared. It opens on the school's Wall screen; the chat stays. */
function SharedWriting({ writing }) {
  if (!writing.id) return <p className="text-sm">This writing is not here any more.</p>;
  return (
    <Link href={`/student/school-wall/${writing.id}`} className="my-1 flex items-center gap-3 rounded-control border border-line bg-surface px-3 py-2.5 text-ink hover:bg-surface-2">
      <Feather aria-hidden size={20} className="shrink-0 text-brand" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold [overflow-wrap:anywhere]">{writing.title}</span>
        <span className="block text-sm text-muted">By {writing.writer}</span>
      </span>
    </Link>
  );
}

/** Who is in the group. The one who made it can add and take out. */
export function GroupPeople({ chat, act, onClose }) {
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const run = async (body) => {
    setBusy(true);
    const done = await act(body);
    setBusy(false);
    if (done) { setAdding(false); setPicked([]); }
  };
  if (adding) {
    return (
      <Modal title="Add friends" size="sm" onClose={() => setAdding(false)} footer={<button type="button" disabled={busy || !picked.length} onClick={() => run({ action: "ADD", people: picked })} className="btn btn-primary w-full">Add</button>}>
        <PickPeople people={chat.canAdd} picked={picked} onPick={setPicked} />
      </Modal>
    );
  }
  return (
    <Modal title={chat.name} about={plural(chat.people, "student")} size="sm" onClose={onClose} footer={chat.owner && chat.canAdd.length > 0 ? <button type="button" onClick={() => setAdding(true)} className="btn btn-primary inline-flex w-full items-center justify-center gap-2"><UserPlus aria-hidden size={18} /> Add friends</button> : undefined}>
      <ul className="m-0 list-none divide-y divide-line p-0">
        <li className="flex min-h-12 items-center gap-3 py-1.5 text-ink"><ChatFace kind="PAIR" name="You" size={36} /><span className="flex-1">You</span>{chat.owner && <span className="text-sm text-muted">Made it</span>}</li>
        {chat.members.map((person) => (
          <li key={person.id} className="flex min-h-12 items-center gap-3 py-1.5 text-ink">
            <ChatFace kind="PAIR" name={person.name} size={36} />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{person.name}</span>
            {person.owner && <span className="text-sm text-muted">Made it</span>}
            {chat.owner && <button type="button" disabled={busy} onClick={() => run({ action: "REMOVE", person: person.id })} className="btn-icon btn-ghost btn-sm" aria-label={`Take ${person.name} out`}><X aria-hidden size={18} /></button>}
          </li>
        ))}
      </ul>
    </Modal>
  );
}

function Rename({ name: before, act, onClose }) {
  const [name, setName] = useState(before);
  return (
    <Modal title="Name of the group" size="sm" onClose={onClose} footer={<button type="button" disabled={!name.trim()} onClick={async () => { if (await act({ action: "RENAME", name })) onClose(); }} className="btn btn-primary w-full">Save</button>}>
      <input className="input w-full" aria-label="Name of the group" maxLength={NAME_LETTERS} value={name} onChange={(event) => setName(event.target.value)} />
    </Modal>
  );
}

/** Why nothing can be written, in place of the writing box. */
function Stopped({ chat, act }) {
  const first = chat.name.split(" ")[0];
  return (
    <div className="border-t border-line bg-surface p-4 text-center text-sm text-ink">
      {chat.stopped === "PAUSED" && <p>{chat.alone ? "Praavyo" : "Your school"} has stopped your messages until <AppDate value={chat.until} />.</p>}
      {chat.stopped === "I_BLOCKED" && <><p>You blocked {first}.</p><button type="button" onClick={() => act({ action: "UNBLOCK" })} className="btn btn-secondary btn-sm mt-2">Unblock</button></>}
      {chat.stopped === "BLOCKED" && <p>You cannot write to {first} now.</p>}
      {chat.stopped === "ALONE" && <p>Nobody else is here yet.</p>}
    </div>
  );
}

/** Everything of an open chat that is drawn from what the server said. */
export function RoomView({ chat, loading, act, onMore, onLeft, onBack, scroller, children }) {
  const [sheet, setSheet] = useState("");
  const [reported, setReported] = useState(null);
  const isGroup = chat.kind === "GROUP";
  const first = chat.name.split(" ")[0];

  const takeBack = async (message) => {
    if (await askConfirm({ title: "Delete this message?", message: "Nobody will see it any more.", confirmLabel: "Delete" })) act({ action: "TAKE_BACK", messageId: message.id });
  };
  const leave = async () => {
    if (await askConfirm({ title: "Leave this group?", message: "Nobody can add you again.", confirmLabel: "Leave" }) && await act({ action: "LEAVE" }, false)) onLeft();
  };
  const block = async () => {
    if (await askConfirm({ title: `Block ${first}?`, message: `You and ${first} cannot write to each other here. ${first} is not told.`, confirmLabel: "Block" })) act({ action: "BLOCK" });
  };
  const options = isGroup
    ? [{ label: "People", icon: Users, onSelect: () => setSheet("PEOPLE") }, chat.owner && { label: "Change name", icon: Pencil, onSelect: () => setSheet("NAME") }, { label: "Leave group", icon: LogOut, onSelect: leave, danger: true }]
    : chat.kind === "PAIR" && chat.stopped !== "I_BLOCKED" ? [{ label: `Block ${first}`, icon: Ban, onSelect: block, danger: true }] : [];

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-3 py-2.5">
        {onBack
          ? <button type="button" onClick={onBack} aria-label="Back to all messages" className="btn-icon btn-ghost"><ArrowLeft aria-hidden size={20} /></button>
          : <Link href={MESSAGES_PATH} replace aria-label="Back to all messages" className="btn-icon btn-ghost lg:hidden"><ArrowLeft aria-hidden size={20} /></Link>}
        <ChatFace kind={chat.kind} name={chat.name} size={40} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base">{chat.name}</h2>
          {chat.kind !== "PAIR" && <p className="text-sm text-muted">{plural(chat.people, "student")}</p>}
        </div>
        {options.length > 0 && <OptionsMenu label="Chat options" title={chat.name} options={options} />}
      </header>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-2 px-3 py-4">
        {chat.more && <div className="mb-3 text-center"><button type="button" disabled={loading} onClick={onMore} className="btn btn-secondary btn-sm">Show earlier</button></div>}
        {chat.alone && <p className="mx-auto mb-3 max-w-md rounded-control bg-accent-soft px-3 py-2 text-center text-sm text-ink">Praavyo does not know who someone really is. Never give your address, photos or money, and do not meet alone. If something feels wrong, report it and tell an adult.</p>}
        {!chat.alone && chat.messages.length === 0 && <p className="py-8 text-center text-sm text-muted">Say hello. Use kind words.<br />If someone is unkind, report the message and your school will look at it.</p>}
        <ul className="m-0 list-none space-y-2 p-0">
          {withDayBreaks(chat.messages).map((item) => item.type === "day"
            ? <li key={item.key} className="py-1 text-center text-xs text-muted">{item.label}</li>
            : <Bubble key={item.key} message={item.message} named={chat.kind !== "PAIR"} alone={chat.alone} onReport={setReported} onTakeBack={takeBack} />)}
        </ul>
      </div>
      {chat.stopped ? <Stopped chat={chat} act={act} /> : children}
      {sheet === "PEOPLE" && <GroupPeople chat={chat} act={act} onClose={() => setSheet("")} />}
      {sheet === "NAME" && <Rename name={chat.name} act={act} onClose={() => setSheet("")} />}
      {reported && <ReportSheet onClose={() => setReported(null)} onSend={async (reason) => { await act({ action: "REPORT", messageId: reported.id, reason }); setReported(null); }} />}
    </div>
  );
}

/** One open chat. `version` changes when something happened in it. */
export default function ChatRoom({ id, version, onChanged, onLeft, onBack }) {
  const [take, setTake] = useState(STEP);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const { answer, error, loading, again } = useAnswer(`/api/student/messages/${id}?take=${take}&v=${version}`);
  const scroller = useRef(null);
  const chat = answer?.data;
  const newest = chat?.messages.at(-1)?.id;
  const opened = Boolean(chat);

  // The newest message in sight; the page itself never moves.
  useEffect(() => { if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight; }, [newest]);
  // Read now: the list and the menu lose their mark.
  useEffect(() => { if (opened) onChanged(); }, [opened, newest, onChanged]);

  const act = useCallback(async (body, stay = true) => {
    try {
      await sendJson("POST", `/api/student/messages/${id}`, body);
      if (stay) again();
      onChanged();
      return true;
    } catch (reason) {
      await showMessage({ title: reason.message });
      if (stay) again();
      return false;
    }
  }, [again, id, onChanged]);

  const send = async (event) => {
    event?.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setProblem("");
    try {
      await sendJson("POST", `/api/student/messages/${id}`, { action: "SEND", text: draft });
      setDraft("");
      again();
    } catch (reason) {
      setProblem(reason.message);
    }
    setSending(false);
  };

  if (!chat) {
    return error
      ? <div className="p-6 text-center"><p className="text-ink">{error}</p>{onBack ? <button type="button" onClick={onBack} className="btn btn-secondary mt-3">All messages</button> : <Link href={MESSAGES_PATH} replace className="btn btn-secondary mt-3">All messages</Link>}</div>
      : <LoadingState title="Opening the chat" message="One moment." />;
  }
  return (
    <RoomView chat={chat} loading={loading} act={act} onMore={() => setTake((now) => now + STEP)} onLeft={onLeft} onBack={onBack} scroller={scroller}>
      <form onSubmit={send} className="shrink-0 border-t border-line bg-surface p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:pb-3">
        {problem && <p role="alert" className="mb-2 text-sm font-medium text-danger">{problem}</p>}
        <div className="flex items-end gap-2">
          <textarea
            rows={1} value={draft} maxLength={MOST_LETTERS} aria-label="Write a message" placeholder="Write a message" className="input max-h-32 flex-1 resize-none"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) send(event); }}
          />
          <button type="submit" disabled={sending || !draft.trim()} aria-label="Send" className="btn-icon btn-primary shrink-0"><Send aria-hidden size={18} /></button>
        </div>
      </form>
    </RoomView>
  );
}
