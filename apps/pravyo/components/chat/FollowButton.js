"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Check, Flag, MessageCircle, UserMinus, UserPlus, UserX } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { MESSAGES_PATH } from "@/lib/chat/chatRules";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

/**
 * One student without a school and another: Follow, Follow back, Following or
 * Message. `menu`: the three dots as well (stop, remove, block, report).
 * `plain`: no Message, where the list is about following. `children`: before the three dots.
 * `waits`: with "Not now".
 */
export default function FollowButton({ person, name, start, canWrite = false, menu = false, plain = false, waits = false, refresh = false, onDone, children }) {
  const router = useRouter();
  const [state, setState] = useState(start);
  const [seen, setSeen] = useState(start);
  const [busy, setBusy] = useState(false);
  // The server's newer answer wins over what was tapped here before.
  if (seen !== start) { setSeen(start); setState(start); }
  const first = name.split(" ")[0];
  const run = async (work) => {
    setBusy(true);
    try { await work(); } catch (reason) { await showMessage({ title: reason.message }); }
    setBusy(false);
  };
  const act = (action) => run(async () => {
    const now = (await sendJson("POST", "/api/student/follows", { person, action })).data.state;
    setState(now);
    onDone?.(now);
    // A whole page that looks different now.
    if (refresh || now === "BLOCKED") router.refresh();
  });
  const ask = (action, question) => async () => { if (await askConfirm(question)) await act(action); };
  const write = () => run(async () => router.push(`${MESSAGES_PATH}?chat=${(await sendJson("POST", "/api/student/messages", { person })).data.id}`));
  const connected = state === "CONNECTED";
  const following = connected || state === "FOLLOWING";
  const stop = ask("UNFOLLOW", { title: `Stop following ${first}?`, message: connected && canWrite ? "You can no longer write to each other." : undefined, confirmLabel: "Stop following" });
  const main = "btn btn-primary btn-sm inline-flex items-center gap-2";
  const quiet = "btn btn-secondary btn-sm inline-flex items-center gap-2";

  if (state === "BLOCKED") return <button type="button" disabled={busy} onClick={() => act("UNBLOCK")} className={quiet}>Unblock</button>;
  return (
    <>
      {connected && canWrite && !plain
        ? <button type="button" disabled={busy} onClick={write} className={quiet}><MessageCircle aria-hidden size={17} /> Message</button>
        : following
          ? <button type="button" disabled={busy} onClick={stop} className={quiet}><Check aria-hidden size={17} /> Following</button>
          : <button type="button" disabled={busy} onClick={() => act("FOLLOW")} className={main}><UserPlus aria-hidden size={17} /> {state === "FOLLOWER" ? "Follow back" : "Follow"}</button>}
      {waits && state === "FOLLOWER" && <button type="button" disabled={busy} onClick={() => act("NOT_NOW")} className="btn btn-secondary btn-sm">Not now</button>}
      {children}
      {menu && (
        <OptionsMenu
          label={`More about ${name}`}
          title={name}
          options={[
            ...(connected && canWrite && !plain ? [{ label: "Stop following", icon: UserMinus, onSelect: stop }] : []),
            ...(connected || state === "FOLLOWER" ? [{ label: "Remove follower", icon: UserX, onSelect: ask("REMOVE", { title: `Remove ${first}?`, message: `${first} no longer follows you, and is not told.`, confirmLabel: "Remove" }) }] : []),
            { label: "Block", icon: Ban, danger: true, onSelect: ask("BLOCK", { title: `Block ${first}?`, message: `You stop following each other and cannot find each other. ${first} is not told.`, confirmLabel: "Block" }) },
            { label: "Report", icon: Flag, danger: true, onSelect: ask("REPORT", { title: `Report ${first}?`, message: `Praavyo looks at the profile. ${first} is blocked for you, and is not told who reported.`, confirmLabel: "Report" }) },
          ]}
        />
      )}
    </>
  );
}

/** People, one under the other, each with the button. `below`: the buttons under the name. */
export function PeopleRows({ people, below = false, onDone, ...button }) {
  return (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {people.map(({ id, name, grade, headline, photoUrl, href = `/people/${id}`, state, canWrite }) => {
        const Name = href ? Link : "div";
        const actions = state ? <FollowButton person={id} name={name} start={state} canWrite={canWrite} onDone={onDone} {...button} /> : null;
        return (
          <li key={id} className={`px-4 py-3 ${below ? "" : "flex items-center gap-3"}`}>
            <Name {...(href && { href })} className="flex min-w-0 flex-1 items-center gap-3">
              <PersonPhoto name={name} url={photoUrl} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{name}</span>
                <span className="block text-sm text-muted">{grade}{state === "CONNECTED" && <span className="font-semibold text-success">{grade && "\u00a0· "}Connected</span>}</span>
                {headline && <span className="block truncate text-sm text-muted">{headline}</span>}
              </span>
            </Name>
            {actions && <span className={`flex shrink-0 items-center gap-1.5 ${below ? "mt-2 pl-14" : ""}`}>{actions}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** Said wherever following needs an open profile. */
export const OpenYours = ({ className = "" }) => (
  <p className={`text-muted ${className}`}>Open your own profile first, so they can see who you are. <Link href={`${PROFILE_PATH}/manage`} className="font-semibold text-brand-strong">Choose who can see it</Link></p>
);

/** Students to follow, as a list. `most`: only the first few. Draws nothing when there is nobody. */
export function StudentsToFollow({ most, className = "" }) {
  const data = useAnswer("/api/student/follows").answer?.data;
  if (!data?.closed && !data?.people?.length) return null;
  return (
    <section aria-label="Students to follow" className={className}>
      <h2 className="px-4 pb-1 pt-3.5 text-base">Students to follow</h2>
      {data.closed ? <OpenYours className="px-4 pb-4" /> : <PeopleRows people={data.people.slice(0, most)} />}
    </section>
  );
}
