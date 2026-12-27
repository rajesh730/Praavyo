"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUp, Download, Newspaper, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { askConfirm } from "@pravyo/ui/dialogs";
import ListTabs from "@pravyo/ui/listTabs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import DeskPostDialog from "@/components/admin/DeskPostDialog";
import DeskPosterDialog from "@/components/admin/DeskPosterDialog";
import AppDate from "@/components/common/AppDate";
import DeskItem from "@/components/desk/DeskItem";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import { downloadFilm, isIn3d } from "@/lib/client/deskFilm";
import { sendJson } from "@/lib/client/sendJson";
import { MOST_A_DAY, kindOf } from "@/lib/desk/deskPlan";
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
          {now ? "Today" : post.day ? <AppDate value={noon(post.day)} /> : "Waiting"}{["post", "lesson"].includes(kindOf(post)) && `\u00a0· ${post.column}`}
        </span>
      </button>
      <OptionsMenu label={`Options for ${post.title}`} title={post.title} options={options} />
    </li>
  );
}

/** The switch, what is on show, and how long the posts last. */
export function DeskSwitch({ desk, busy, onSwitch, onPace }) {
  const posts = desk.waiting.filter((post) => kindOf(post) === "post");
  const last = posts.at(-1)?.day;
  const count = posts.length;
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
      <button type="button" disabled={busy || (!desk.on && desk.waiting.length + desk.shown.length === 0)} onClick={onSwitch} className={`btn shrink-0 ${desk.on ? "btn-secondary" : "btn-primary"}`}>{desk.on ? "Turn off" : "Turn on"}</button>
    </section>
  );
}

/** A part of the desk with its name and count, twenty at a time. */
function Part({ title, rows, step, className, children }) {
  const [shown, more] = useShowMore(rows, step);
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-base">{title} <span className="font-medium text-muted">{rows.length}</span></h2>
      <ul className={`m-0 list-none ${className}`}>{shown.map(children)}</ul>
      {more}
    </section>
  );
}

const ROWS = "card divide-y divide-line p-0";
const PICTURES = "grid gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3";
/** The three sections, the kinds in each, and what Super Admin can write there. */
const SECTIONS = {
  reply: { label: "Students reply", kinds: ["post"], writes: "post" },
  motivation: { label: "Motivation", kinds: ["poster", "video"], writes: "poster" },
  learn: { label: "Learn with video", kinds: ["lesson"] },
};
const isFilm = (post) => Boolean(post.film);
const canDownload = (post) => isFilm(post) && !isIn3d(post.film);

/** Praavyo Desk: what students reply to, motivation, and lessons. Everything but a post goes out only after "Good, post it". */
export default function DeskManager() {
  const { success, error: failed } = useNotification();
  const [desk, setDesk] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState("reply");
  const { kinds, writes } = SECTIONS[section];
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const [making, setMaking] = useState("");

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
  const isMade = ({ id }) => /^(quote|film|lesson)-/.test(id);
  const remove = async (post) => {
    const words = isMade(post)
      ? { title: "Take this back?", message: "Students no longer see it. It waits in To check again.", confirmLabel: "Take back" }
      : { title: `Delete this ${kindOf(post)}?`, message: post.title, confirmLabel: "Delete" };
    if (await askConfirm(words)) await change({ action: "remove", id: post.id });
  };
  const save = async (form) => {
    const { id, unchecked } = editing;
    await send({ action: unchecked ? "good" : "save", id, post: form });
    setEditing(null);
  };
  const download = async ({ film }) => {
    setMaking("0%");
    try {
      await downloadFilm(film, (done) => setMaking(`${Math.round(done * 100)}%`));
      success("Video saved in your downloads");
    } catch (reason) {
      failed(reason.message);
    } finally {
      setMaking("");
    }
  };

  const optionsOf = (post, list) => {
    // Posters and videos each have their own line of days; lessons have none.
    const line = kindOf(post) === "lesson" ? [] : (list || []).filter((one) => kindOf(one) === kindOf(post));
    const at = line.findIndex(({ id }) => id === post.id);
    const moving = (label, icon, to) => ({ label, icon, disabled: busy, onSelect: () => change({ action: "move", id: post.id, to }) });
    return [
      isFilm(post) ? canDownload(post) && { label: making ? `Making the video, ${making}` : "Download video", icon: Download, disabled: Boolean(making), onSelect: () => download(post) } : { label: "Edit", icon: Pencil, onSelect: () => setEditing(post) },
      at > 0 && moving("Show next", ChevronsUp, "next"),
      at > 0 && moving("Move up", ArrowUp, "up"),
      at >= 0 && at < line.length - 1 && moving("Move down", ArrowDown, "down"),
      isMade(post) ? { label: "Take back", icon: Undo2, disabled: busy, onSelect: () => remove(post) } : { label: "Delete", icon: Trash2, danger: true, disabled: busy, onSelect: () => remove(post) },
    ];
  };

  const of = (list) => desk[list].filter((post) => kinds.includes(kindOf(post)));
  const [check, waiting, shown] = desk ? [of("check"), of("waiting"), of("shown")] : [[], [], []];
  const row = (list) => function Row(post) {
    return <DeskRow key={post.id} post={post} now={post.day === desk.today} options={optionsOf(post, list)} onOpen={() => setOpen(post)} />;
  };
  const countOf = (names) => ["check", "waiting", "shown"].reduce((sum, list) => sum + desk[list].filter((post) => names.includes(kindOf(post))).length, 0);

  return (
    <div className="space-y-4">
      <PageHeader title="Praavyo Desk" action={desk && writes && <button type="button" onClick={() => setEditing({})} className="btn btn-primary"><Plus aria-hidden /> New {writes}</button>} />
      {error && <AlertBanner type="error" message={error} />}
      {!desk && !error && <LoadingState title="Loading Praavyo Desk" message="" />}
      {desk && (
        <>
          <DeskSwitch desk={desk} busy={busy} onSwitch={() => change({ action: "switch", on: !desk.on })} onPace={(perDay) => change({ action: "pace", perDay })} />
          <ListTabs label="Praavyo Desk" active={section} onChange={setSection} tabs={Object.entries(SECTIONS).map(([key, { label, kinds: names }]) => ({ key, label, count: countOf(names), dot: desk.check.some((post) => names.includes(post.kind)) }))} />
          {section === "reply" && desk.readyCount > 0 && (
            <section className="card flex items-center gap-4 p-4">
              <p className="min-w-0 flex-1 font-semibold text-ink">{plural(desk.readyCount, "post")} written for you</p>
              <button type="button" disabled={busy} onClick={() => change({ action: "addReady" })} className="btn btn-secondary shrink-0">Add them</button>
            </section>
          )}
          <div key={section} className="space-y-6">
            <Part title="To check" rows={check} step={9} className={PICTURES}>
              {(post) => (
                <li key={post.id} className="flex min-w-0 flex-col gap-2">
                  <div className="flex-1"><DeskItem post={post} /></div>
                  <div className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => change({ action: "good", id: post.id })} className="btn btn-primary flex-1">Good, post it</button>
                    {post.kind === "poster"
                      ? <button type="button" onClick={() => setEditing({ ...post, unchecked: true })} className="btn btn-secondary">Edit</button>
                      : canDownload(post) && <button type="button" disabled={Boolean(making)} onClick={() => download(post)} className="btn btn-secondary"><Download aria-hidden /> {making || "Download"}</button>}
                  </div>
                </li>
              )}
            </Part>
            <Part title="Coming" rows={waiting} className={ROWS}>{row(waiting)}</Part>
            <Part title="Shown" rows={shown} className={ROWS}>{row(null)}</Part>
          </div>
          {check.length + waiting.length + shown.length === 0 && <div className="card"><EmptyState icon={Newspaper} title="Nothing here yet" /></div>}
        </>
      )}
      {open && (
        <Modal title="What readers see" size="md" onClose={() => setOpen(null)} footer={!isFilm(open) && <button type="button" onClick={() => { setEditing(open); setOpen(null); }} className="btn btn-secondary">Edit</button>}>
          <DeskItem post={{ ...open, day: "", answer: null }} />
          {open.answer?.en && <p className="mt-3 text-sm text-muted">Answer, shown the next day: {open.answer.en}{open.answer.ne && ` / ${open.answer.ne}`}</p>}
        </Modal>
      )}
      {editing && writes === "post" && <DeskPostDialog post={editing.id ? editing : null} onClose={() => setEditing(null)} onSave={save} />}
      {editing && writes === "poster" && <DeskPosterDialog poster={editing.id ? editing : null} saveLabel={editing.unchecked ? "Save and post it" : "Save"} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}
