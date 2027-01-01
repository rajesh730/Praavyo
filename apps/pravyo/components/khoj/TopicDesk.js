"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Lock, LockOpen, PenLine, Plus, Search, Trash2, Undo2 } from "lucide-react";
import { askConfirm } from "@pravyo/ui/dialogs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import AppDate from "@/components/common/AppDate";
import TopicForm from "@/components/khoj/TopicForm";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import WritingReader from "@/components/writing/WritingReader";
import { sendJson } from "@/lib/client/sendJson";

const API = "/api/khoj/topics";
const STATE = { TO_READ: ["To read", "badge-warning"], BACK: ["With the student", "badge-neutral"], SHARED: ["Shared", "badge-success"] };

function standing(topic, role) {
  if (topic.status === "PENDING") return [role === "SUPER_ADMIN" ? "To approve" : "Waiting for Praavyo", "badge-warning"];
  if (topic.status === "RETURNED") return ["Sent back", "badge-neutral"];
  return topic.status === "CLOSED" || topic.over ? ["Closed", "badge-neutral"] : ["Open", "badge-success"];
}

/** One topic as the giver sees it: its text, and who added research. */
function TopicDetail({ topic, footer, onClose }) {
  const [research, setResearch] = useState(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(null);
  useEffect(() => {
    sendJson("GET", `${API}/${topic.id}`).then(({ data }) => setResearch(data.research), (reason) => setError(reason.message));
  }, [topic.id]);
  const about = (row) => [row.name, row.grade, row.schoolName].filter(Boolean).join("\u00a0· ");
  return (
    <>
      <Modal title={topic.title} about={topic.question} size="lg" footer={footer} onClose={onClose}>
        <div className="space-y-4">
          {topic.returnReason && <AlertBanner type="warning" title="Praavyo asks you to change this" message={topic.returnReason} />}
          {topic.cover && (
            <figure className="m-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- served by our own media route */}
              <img src={topic.cover.url} alt="" className="max-h-72 w-full rounded-card object-cover" />
              {topic.cover.credit && <figcaption className="mt-1 text-xs text-muted">Photo: {topic.cover.credit}</figcaption>}
            </figure>
          )}
          {topic.about && <p className="whitespace-pre-line leading-7 text-ink [overflow-wrap:anywhere]">{topic.about}</p>}
          {topic.findOut.length > 0 && <ul className="my-0 list-disc space-y-1 pl-5 text-ink">{topic.findOut.map((line) => <li key={line}>{line}</li>)}</ul>}
          {topic.links.map(({ name, url }) => <p key={url} className="[overflow-wrap:anywhere]"><a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-strong">{name}</a> <span className="text-sm text-muted">{url}</span></p>)}
          {["OPEN", "CLOSED"].includes(topic.status) && (
            <section>
              <h3 className="mb-2 text-base">What students added</h3>
              {error && <AlertBanner type="error" message={error} />}
              {!research ? !error && <p className="text-muted">Loading…</p> : research.length === 0 ? <p className="text-muted">Nothing yet.</p> : (
                <ul className="list m-0 list-none divide-y divide-line p-0">
                  {research.map((row) => (
                    <li key={row.id}>
                      <button type="button" onClick={() => setReading(row)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                        <span className="min-w-0 flex-1"><span className="block font-semibold text-ink [overflow-wrap:anywhere]">{row.title}</span><span className="block text-sm text-muted">{about(row)}</span></span>
                        {STATE[row.state] && <span className={`badge shrink-0 ${STATE[row.state][1]}`}>{STATE[row.state][0]}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </Modal>
      {reading && <WritingReader writing={reading} about={<>{about(reading)}{"\u00a0· "}<AppDate value={reading.at} /></>} note={reading.state === "TO_READ" && <p className="mb-4 text-sm text-muted">Publish it or send it back in Free Writing.</p>} onClose={() => setReading(null)} />}
    </>
  );
}

/** Giving research topics, the same for a school, a class teacher, an organisation and Praavyo. */
export default function TopicDesk({ role, heading = "" }) {
  const { success, error: failed } = useNotification();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [openId, setOpenId] = useState("");
  const [returning, setReturning] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => sendJson("GET", API).then((reply) => { setData(reply.data); setError(""); }, (problem) => setError(problem.message)), []);
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const act = async (topic, action, more) => {
    setBusy(true);
    try {
      const reply = await (action === "DELETE" ? sendJson("DELETE", `${API}/${topic.id}`) : sendJson("PATCH", `${API}/${topic.id}`, { action, updatedAt: topic.updatedAt, ...more }));
      success(reply.message);
      setReturning(null);
      setOpenId("");
    } catch (problem) {
      failed(problem.message);
    } finally {
      await load();
      setBusy(false);
    }
  };
  const remove = async (topic) => {
    if (await askConfirm({ title: `Delete “${topic.title}”?`, message: "Students no longer see the topic. What they wrote stays theirs.", confirmLabel: "Delete" })) await act(topic, "DELETE");
  };
  const save = async (draft) => {
    const reply = await (editing.id ? sendJson("PATCH", `${API}/${editing.id}`, { action: "SAVE", ...draft }) : sendJson("POST", API, draft));
    success(reply.message);
    setEditing(null);
    await load();
  };

  const isMine = (topic) => role !== "SUPER_ADMIN" || topic.giver === "PRAAVYO";
  const optionsOf = (topic) => [
    isMine(topic) && { label: "Change", icon: PenLine, disabled: busy, onSelect: () => setEditing(topic) },
    topic.status === "OPEN" && !topic.over && { label: "Close", icon: Lock, disabled: busy, onSelect: () => act(topic, "CLOSE") },
    topic.status === "CLOSED" && { label: "Open again", icon: LockOpen, disabled: busy, onSelect: () => act(topic, "REOPEN") },
    { label: "Delete", icon: Trash2, danger: true, disabled: busy, onSelect: () => remove(topic) },
  ];

  if (!data) return error ? <AlertBanner type="error" message={error} action={<button type="button" onClick={load} className="btn btn-secondary btn-sm">Try again</button>} /> : <LoadingState title="Loading the topics" message="" />;
  const open = data.topics.find(({ id }) => id === openId);
  const toApprove = open?.status === "PENDING" && role === "SUPER_ADMIN";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {heading ? <h1>{heading}</h1> : <p className="text-muted">Students find your topics in Khoj.</p>}
        <button type="button" onClick={() => setEditing({})} className="btn btn-primary"><Plus aria-hidden /> Give a topic</button>
      </div>
      {error && <AlertBanner type="error" message={error} />}
      {data.topics.length === 0 ? <div className="card"><EmptyState icon={Search} title="No topics yet" /></div> : (
        <ul className="card m-0 list-none divide-y divide-line p-0">
          {data.topics.map((topic) => {
            const [label, tone] = standing(topic, role);
            return (
              <li key={topic.id} className="flex items-start gap-1 py-3 pl-4 pr-2">
                <button type="button" onClick={() => setOpenId(topic.id)} className="min-w-0 flex-1 text-left">
                  <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{topic.title}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                    <span className={`badge ${tone}`}>{label}</span>
                    {role === "SUPER_ADMIN" && topic.giver === "ORGANIZER" && <span>{topic.giverName}</span>}
                    {topic.grades.length > 0 && <span>{topic.grades.join(", ")}</span>}
                    {topic.lastDay && <span>Until <AppDate value={topic.lastDay} /></span>}
                    {["OPEN", "CLOSED"].includes(topic.status) && <span>{topic.added} added</span>}
                  </span>
                </button>
                <OptionsMenu label={`Options for ${topic.title}`} title={topic.title} options={optionsOf(topic).filter(Boolean)} />
              </li>
            );
          })}
        </ul>
      )}
      {open && (
        <TopicDetail
          topic={open}
          onClose={() => setOpenId("")}
          footer={toApprove ? (
            <>
              <button type="button" disabled={busy} onClick={() => { setReason(""); setReturning(open); }} className="btn btn-secondary"><Undo2 aria-hidden /> Send back</button>
              <button type="button" disabled={busy} onClick={() => act(open, "APPROVE")} className="btn btn-primary"><Check aria-hidden /> Show to students</button>
            </>
          ) : open.status === "RETURNED" && role === "ORGANIZER" && <button type="button" onClick={() => { setOpenId(""); setEditing(open); }} className="btn btn-primary"><PenLine aria-hidden /> Change it</button>}
        />
      )}
      {returning && (
        <Modal title="Send the topic back?" about="The organisation reads this." size="sm" onClose={() => setReturning(null)} footer={<button type="button" disabled={busy || !reason.trim()} onClick={() => act(returning, "RETURN", { reason })} className="btn btn-primary">Send back</button>}>
          <label className="block"><span className="label">What should change?</span><textarea className="input" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        </Modal>
      )}
      {editing && <TopicForm topic={editing.id ? editing : null} grades={data.grades} mustChoose={role === "TEACHER"} saveLabel={role === "ORGANIZER" ? "Send to Praavyo" : editing.id ? "Save" : "Show to students"} onSave={save} onClose={() => setEditing(null)} />}
    </div>
  );
}
