"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUp, Newspaper, Pencil, Plus, Trash2 } from "lucide-react";
import { askConfirm } from "@pravyo/ui/dialogs";
import ListTabs from "@pravyo/ui/listTabs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import DeskPostDialog from "@/components/admin/DeskPostDialog";
import AppDate from "@/components/common/AppDate";
import DeskCard from "@/components/desk/DeskCard";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import { sendJson } from "@/lib/client/sendJson";
import { MOST_A_DAY } from "@/lib/desk/deskPlan";
import { plural } from "@/lib/shared/plural";

const ADDRESS = "/api/admin/desk";
/** Noon in Nepal, so the date is the same on every device. */
const noon = (day) => `${day}T06:15:00Z`;

export function DeskRow({ post, now = false, options, onOpen }) {
  return (
    <li className="flex items-center gap-1 py-1 pl-4 pr-2">
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 py-2 text-left">
        <span className="block break-words text-sm font-semibold text-ink">{post.title}</span>
        <span className="block break-words text-xs text-muted">
          {now ? "Today" : post.day ? <AppDate value={noon(post.day)} /> : "Waiting"}{`\u00a0· ${post.column}`}
        </span>
      </button>
      <OptionsMenu label={`Options for ${post.title}`} title={post.title} options={options} />
    </li>
  );
}

/** The switch, what is on show, and how long the posts last. */
export function DeskSwitch({ desk, busy, onSwitch, onPace }) {
  const last = desk.waiting.at(-1)?.day;
  const count = desk.waiting.length;
  return (
    <section className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
      <div className="min-w-0 flex-1">
        <h2 className="text-base">{desk.on ? "On" : "Off"}</h2>
        <p className="text-sm text-muted">
          {count === 0 ? "No posts left. Add more to go on." : <>{plural(count, "post")} left{last && <>, until <AppDate value={noon(last)} /></>}</>}
        </p>
      </div>
      <label className="order-last flex w-full items-center justify-between gap-3 text-sm sm:order-none sm:w-auto">
        Posts a day
        <select className="w-20" value={desk.perDay} disabled={busy} onChange={(event) => onPace(Number(event.target.value))}>
          {Array.from({ length: MOST_A_DAY }, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
        </select>
      </label>
      <button type="button" disabled={busy || (!desk.on && count + desk.shown.length === 0)} onClick={onSwitch} className={`btn shrink-0 ${desk.on ? "btn-secondary" : "btn-primary"}`}>{desk.on ? "Turn off" : "Turn on"}</button>
    </section>
  );
}

/** Praavyo Desk: new posts every day on the home page and on every student's Wall. */
export default function DeskManager() {
  const { success, error: failed } = useNotification();
  const [desk, setDesk] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("waiting");
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const [rows, more] = useShowMore(desk?.[tab] || []);

  useEffect(() => {
    sendJson("GET", ADDRESS).then((reply) => setDesk(reply.data), (reason) => setError(reason.message));
  }, []);

  const send = async (change) => {
    const reply = await sendJson("POST", ADDRESS, change);
    setDesk(reply.data);
    success(reply.message);
  };
  const change = async (what) => {
    setBusy(true);
    try {
      await send(what);
    } catch (reason) {
      failed(reason.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async ({ id, title }) => {
    if (await askConfirm({ title: "Delete this post?", message: title, confirmLabel: "Delete" })) await change({ action: "remove", id });
  };
  const save = async (form) => {
    await send({ action: "save", id: editing.id, post: form });
    setEditing(null);
  };

  const optionsOf = (post) => {
    const at = tab === "waiting" ? desk.waiting.findIndex(({ id }) => id === post.id) : -1;
    const moving = (label, icon, to) => ({ label, icon, disabled: busy, onSelect: () => change({ action: "move", id: post.id, to }) });
    return [
      { label: "Edit", icon: Pencil, onSelect: () => setEditing(post) },
      at > 0 && moving("Show next", ChevronsUp, "next"),
      at > 0 && moving("Move up", ArrowUp, "up"),
      at >= 0 && at < desk.waiting.length - 1 && moving("Move down", ArrowDown, "down"),
      { label: "Delete", icon: Trash2, danger: true, disabled: busy, onSelect: () => remove(post) },
    ];
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Praavyo Desk" action={desk && <button type="button" onClick={() => setEditing({})} className="btn btn-primary"><Plus aria-hidden /> New post</button>} />
      {error && <AlertBanner type="error" message={error} />}
      {!desk && !error && <LoadingState title="Loading posts" message="" />}
      {desk && (
        <>
          <DeskSwitch desk={desk} busy={busy} onSwitch={() => change({ action: "switch", on: !desk.on })} onPace={(perDay) => change({ action: "pace", perDay })} />
          {desk.readyCount > 0 && (
            <section className="card flex items-center gap-4 p-4">
              <p className="min-w-0 flex-1 font-semibold text-ink">{plural(desk.readyCount, "post")} written for you</p>
              <button type="button" disabled={busy} onClick={() => change({ action: "addReady" })} className="btn btn-secondary shrink-0">Add them</button>
            </section>
          )}
          <ListTabs label="Posts" active={tab} onChange={setTab} tabs={[{ key: "waiting", label: "Coming", count: desk.waiting.length }, { key: "shown", label: "Shown", count: desk.shown.length }]} />
          {rows.length > 0
            ? <ul className="card m-0 list-none divide-y divide-line p-0">{rows.map((post) => <DeskRow key={post.id} post={post} now={post.day === desk.today} options={optionsOf(post)} onOpen={() => setOpen(post)} />)}</ul>
            : <div className="card"><EmptyState icon={Newspaper} title="No posts here" /></div>}
          {more}
        </>
      )}
      {open && (
        <Modal title="What readers see" size="md" onClose={() => setOpen(null)} footer={<button type="button" onClick={() => { setEditing(open); setOpen(null); }} className="btn btn-secondary">Edit</button>}>
          <DeskCard post={{ ...open, day: "", answer: null }} />
          {open.answer?.en && <p className="mt-3 text-sm text-muted">Answer, shown the next day: {open.answer.en}{open.answer.ne && ` / ${open.answer.ne}`}</p>}
        </Modal>
      )}
      {editing && <DeskPostDialog post={editing.id ? editing : null} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}
