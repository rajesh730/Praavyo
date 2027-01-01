"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AlertBanner from "@/components/ui/AlertBanner";
import Input from "@/components/ui/Input";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { MAX_DREAMS } from "@/lib/students/career";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

function Form({ direction }) {
  const router = useRouter();
  const [dreams, setDreams] = useState(direction.dreams);
  const [own, setOwn] = useState("");
  const [lines, setLines] = useState({ lookingFor: direction.lookingFor, after10: direction.after10, after12: direction.after12 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const full = dreams.length >= MAX_DREAMS;
  const choices = [...new Set([...direction.choices, ...dreams])];
  const toggle = (name) => setDreams((now) => (now.includes(name) ? now.filter((dream) => dream !== name) : [...now, name]));
  const write = (field) => (event) => setLines((now) => ({ ...now, [field]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      // Words typed but not yet added are not lost.
      const typed = own.trim();
      await sendJson("PATCH", "/api/student/career", { dreams: typed && !full ? [...dreams, typed] : dreams, ...lines });
      router.push(PROFILE_PATH);
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="card space-y-5 p-4 sm:p-5">
      <fieldset disabled={busy} className="min-w-0">
        <legend className="text-lg font-semibold text-ink">{direction.ask}</legend>
        <p className="text-sm text-muted">Choose up to {MAX_DREAMS}. You can change it any time.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {choices.map((name) => {
            const on = dreams.includes(name);
            return (
              <button key={name} type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggle(name)}
                className={`min-h-10 rounded-full border px-4 font-semibold transition-colors disabled:opacity-50 ${on ? "border-brand bg-brand text-white" : "border-line-strong bg-surface text-ink hover:bg-surface-2"}`}>
                {name}
              </button>
            );
          })}
        </div>
        {!full && <div className="mt-3"><Input label="Or in your own words" name="own-dream" value={own} maxLength={60} onChange={(event) => setOwn(event.target.value)} /></div>}
      </fieldset>
      <Input label="I am looking for (optional)" name="looking-for" value={lines.lookingFor} maxLength={160} disabled={busy} placeholder="e.g. Art contests, science camps" onChange={write("lookingFor")} />
      {direction.plan.map(([field, label]) => (
        <Input key={field} label={`${label}, I plan to (optional)`} name={field} value={lines[field]} maxLength={120} disabled={busy} placeholder={field === "after10" ? "e.g. Study science" : "e.g. Study design"} onChange={write(field)} />
      ))}
      {error && <AlertBanner type="error" message={error} />}
      <button type="submit" disabled={busy} className="btn btn-primary max-sm:w-full">{busy ? "Saving..." : "Save"}</button>
    </form>
  );
}

/** What the student enjoys or wants to become, and what they plan next. */
export default function CareerDirectionForm() {
  const { answer, error } = useAnswer("/api/student/career");
  if (error) return <AlertBanner type="error" message={error} />;
  return answer ? <Form direction={answer.data.direction} /> : <LoadingState title="Loading" />;
}
