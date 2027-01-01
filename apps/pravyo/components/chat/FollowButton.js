"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MessageCircle, UserMinus, UserPlus } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { MESSAGES_PATH } from "@/lib/chat/chatRules";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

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
        <li key={id} className="flex gap-3 px-4 py-3">
          <PersonPhoto name={name} size={44} />
          <div className="min-w-0 flex-1">
            <p className="text-ink [overflow-wrap:anywhere]"><Link href={`/people/${id}`} className="font-semibold">{name}</Link> followed you</p>
            <p className="text-sm text-muted">{grade}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busy} onClick={() => act(id, "FOLLOW")} className="btn btn-primary btn-sm">Follow back</button>
              <button type="button" disabled={busy} onClick={() => act(id, "NOT_NOW")} className="btn btn-secondary btn-sm">Not now</button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** People one can follow, one under the other, each with the button. */
export function PeopleRows({ people }) {
  return (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {people.map(({ id, name, grade, headline, photoUrl, state }) => (
        <li key={id} className="flex items-center gap-3 px-4 py-3">
          <Link href={`/people/${id}`} className="flex min-w-0 flex-1 items-center gap-3">
            <PersonPhoto name={name} url={photoUrl} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{name}</span>
              <span className="block text-sm text-muted">{grade}</span>
              {headline && <span className="block truncate text-sm text-muted">{headline}</span>}
            </span>
          </Link>
          <FollowButton person={id} name={name} start={state} />
        </li>
      ))}
    </ul>
  );
}

/** Students to follow, as a list. `most`: only the first few. Draws nothing when there is nobody. */
export function StudentsToFollow({ most, className = "" }) {
  const data = useAnswer("/api/student/follows").answer?.data;
  if (!data?.closed && !data?.people?.length) return null;
  return (
    <section aria-label="Students to follow" className={className}>
      <h2 className="px-4 pb-1 pt-3.5 text-base">Students to follow</h2>
      {data.closed
        ? <p className="px-4 pb-4 text-muted">Open your own profile first, so they can see who you are. <Link href={`${PROFILE_PATH}/manage`} className="font-semibold text-brand-strong">Choose who can see it</Link></p>
        : <PeopleRows people={data.people.slice(0, most)} />}
    </section>
  );
}
