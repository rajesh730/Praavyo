"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageCircle, UserMinus, UserPlus } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";
import { MESSAGES_PATH } from "@/lib/chat/chatRules";
import { sendJson } from "@/lib/client/sendJson";

/** On the page of a student without a school: follow, follow back, or write. */
export default function FollowButton({ person, name, start }) {
  const router = useRouter();
  const [state, setState] = useState(start);
  const [busy, setBusy] = useState(false);
  const first = name.split(" ")[0];
  const run = async (work) => {
    setBusy(true);
    try { await work(); } catch (reason) { await showMessage({ title: reason.message }); }
    setBusy(false);
  };
  const act = (action) => run(async () => setState((await sendJson("POST", "/api/student/follows", { person, action })).data.state));
  const write = () => run(async () => router.push(`${MESSAGES_PATH}?chat=${(await sendJson("POST", "/api/student/messages", { person })).data.id}`));
  const stop = async () => {
    if (await askConfirm({ title: `Stop following ${first}?`, message: "You can no longer write to each other.", confirmLabel: "Stop following" })) act("UNFOLLOW");
  };
  const main = "btn btn-primary btn-sm inline-flex items-center gap-2";
  if (state === "FRIENDS") {
    return (
      <>
        <button type="button" disabled={busy} onClick={write} className={main}><MessageCircle aria-hidden size={17} /> Message</button>
        <OptionsMenu label="More" title={name} options={[{ label: "Stop following", icon: UserMinus, onSelect: stop, danger: true }]} />
      </>
    );
  }
  if (state === "ASKED") return <button type="button" disabled={busy} onClick={stop} className="btn btn-secondary btn-sm inline-flex items-center gap-2"><Check aria-hidden size={17} /> Following</button>;
  return (
    <>
      <button type="button" disabled={busy} onClick={() => act("FOLLOW")} className={main}><UserPlus aria-hidden size={17} /> {state === "ASKS" ? "Follow back" : "Follow"}</button>
      {state === "ASKS" && <button type="button" disabled={busy} onClick={() => act("NOT_NOW")} className="btn btn-secondary btn-sm">Not now</button>}
    </>
  );
}

/** In the list of chats: who followed and waits for an answer. */
export function FollowAsks({ asks, onDone }) {
  const [busy, setBusy] = useState(false);
  const act = async (person, action) => {
    setBusy(true);
    await sendJson("POST", "/api/student/follows", { person, action }).catch((reason) => showMessage({ title: reason.message }));
    setBusy(false);
    onDone();
  };
  if (!asks.length) return null;
  return (
    <ul aria-label="Followed you" className="m-0 list-none divide-y divide-line border-b border-line p-0">
      {asks.map(({ id, name, grade }) => (
        <li key={id} className="px-4 py-3">
          <p className="text-ink [overflow-wrap:anywhere]"><Link href={`/people/${id}`} className="font-semibold">{name}</Link> followed you</p>
          <p className="text-sm text-muted">{grade}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={busy} onClick={() => act(id, "FOLLOW")} className="btn btn-primary btn-sm">Follow back</button>
            <button type="button" disabled={busy} onClick={() => act(id, "NOT_NOW")} className="btn btn-secondary btn-sm">Not now</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
