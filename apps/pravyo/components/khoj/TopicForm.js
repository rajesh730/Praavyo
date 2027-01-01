"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import { askConfirm } from "@pravyo/ui/dialogs";
import ImageUploadField from "@/components/media/ImageUploadField";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { MAX_LINKS } from "@/lib/khoj/topicRules";
import { nepalDay } from "@/lib/shared/nepalTime";

const draftOf = (topic) => ({
  title: topic?.title || "", question: topic?.question || "", about: topic?.about || "", findOut: (topic?.findOut || []).join("\n"),
  links: topic?.links?.length ? topic.links : [{ name: "", url: "" }], cover: topic?.cover || null, grades: topic?.grades || [], lastDay: topic?.lastDay || "",
});

/** A research topic, new or changed. `grades`: those this account may choose; `mustChoose`: a class teacher. */
export default function TopicForm({ topic, grades, mustChoose, saveLabel, onSave, onClose }) {
  const { calendar } = useCalendarPreference();
  const [draft, setDraft] = useState(() => ({ ...draftOf(topic), ...(!topic && mustChoose && grades.length === 1 && { grades }) }));
  const [opened] = useState(draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const put = (change) => setDraft((now) => ({ ...now, ...change }));
  const type = (name) => (event) => put({ [name]: event.target.value });
  const setLink = (at, change) => put({ links: draft.links.map((link, index) => (index === at ? { ...link, ...change } : link)) });
  const toggle = (grade) => put({ grades: draft.grades.includes(grade) ? draft.grades.filter((one) => one !== grade) : [...draft.grades, grade] });

  const close = async () => {
    if (JSON.stringify(draft) !== JSON.stringify(opened) && !(await askConfirm({ title: "Leave without saving?", message: "What you typed will be lost.", confirmLabel: "Leave" }))) return;
    onClose();
  };
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({ ...draft, findOut: draft.findOut.split("\n"), cover: draft.cover && { asset: draft.cover.asset || draft.cover.id, credit: draft.cover.credit } });
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={topic ? "Change the topic" : "Give a topic"} size="md" keepOpen onClose={close} footer={<button type="submit" form="topic-form" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : saveLabel}</button>}>
      <form id="topic-form" onSubmit={save} className="grid gap-4">
        {error && <AlertBanner type="error" message={error} />}
        <label className="block"><span className="label">Topic</span><input className="input" required maxLength={180} placeholder="Water in our village" value={draft.title} onChange={type("title")} /></label>
        <label className="block"><span className="label">Question</span><textarea className="input" required rows={2} maxLength={300} placeholder="Where does our water come from, and is it clean?" value={draft.question} onChange={type("question")} /></label>
        {grades.length > 0 && (
          <fieldset className="m-0 border-0 p-0">
            <legend className="label">{mustChoose ? "Which grade?" : "Which grades? None chosen means the whole school"}</legend>
            <div className="flex flex-wrap gap-2">
              {grades.map((grade) => (
                <label key={grade} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-control border px-3 text-sm ${draft.grades.includes(grade) ? "border-brand bg-brand-soft font-semibold text-brand-strong" : "border-line text-ink"}`}>
                  <input type="checkbox" checked={draft.grades.includes(grade)} onChange={() => toggle(grade)} className="h-4 w-4 accent-[var(--color-brand)]" />{grade}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div><label className="label" htmlFor="topic-last-day">Last day, if there is one</label><DatePickerField id="topic-last-day" value={draft.lastDay} calendar={calendar} min={nepalDay()} onChange={(lastDay) => put({ lastDay })} /></div>
        <label className="block"><span className="label">What students should know first</span><textarea className="input" rows={5} maxLength={5000} value={draft.about} onChange={type("about")} /></label>
        <label className="block"><span className="label">What they can find out, one on each line</span><textarea className="input" rows={4} value={draft.findOut} onChange={type("findOut")} /></label>
        <fieldset className="m-0 border-0 p-0">
          <legend className="label">Links to read more</legend>
          <div className="space-y-3">
            {draft.links.map((link, at) => (
              <div key={at} className="grid gap-2 sm:grid-cols-2">
                <input className="input" aria-label={`Name of link ${at + 1}`} placeholder="Name" maxLength={120} value={link.name} onChange={(event) => setLink(at, { name: event.target.value })} />
                <input className="input" aria-label={`Address of link ${at + 1}`} placeholder="www.example.org" inputMode="url" maxLength={600} value={link.url} onChange={(event) => setLink(at, { url: event.target.value })} />
              </div>
            ))}
          </div>
          {draft.links.length < MAX_LINKS && <button type="button" onClick={() => put({ links: [...draft.links, { name: "", url: "" }] })} className="btn btn-ghost btn-sm mt-2"><Plus aria-hidden /> Another link</button>}
        </fieldset>
        <div>
          <span className="label">Picture</span>
          <ImageUploadField purpose="KHOJ_IMAGE" value={draft.cover} onChange={(asset) => put({ cover: asset ? { ...asset, credit: "" } : null })} label={draft.cover ? "Change the picture" : "Add a picture"} maxEdge={1600} />
          {draft.cover && <label className="mt-3 block"><span className="label">Who took the picture?</span><input className="input" maxLength={160} value={draft.cover.credit || ""} onChange={(event) => put({ cover: { ...draft.cover, credit: event.target.value } })} /></label>}
        </div>
      </form>
    </Modal>
  );
}
