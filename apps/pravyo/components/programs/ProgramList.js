"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import AppDate from "@/components/common/AppDate";
import ProgramCountdown from "./ProgramCountdown";
import { plural } from "@/lib/shared/plural";


const STAGE = {
  OPEN: { label: "Taking names", tone: "badge-brand", step: "Add students" },
  LOCKED: { label: "List locked", tone: "badge-warning", step: "Mark success" },
  PUBLISHED: { label: "Certificates published", tone: "badge-success", step: "Certificates" },
};

/** Taking names stops once the day of the program is over. */
const isOver = (program, now) => program.stage === "OPEN" && new Date(program.date).setHours(23, 59, 59, 999) < now;

/**
 * One status per program. The countdown disappears when the day is over, so a
 * program never says two things at once.
 */
export function ProgramStatus({ program, className = "" }) {
  const [now] = useState(() => Date.now());
  const { label, tone } = isOver(program, now) ? { label: "Finished", tone: "badge-neutral" } : STAGE[program.stage];
  return <span className={`badge ${tone} text-xs ${className}`}>{label}</span>;
}

/** The three steps of a program, on its own page. */
export function ProgramStepper({ stage, className = "" }) {
  const stages = Object.keys(STAGE);
  const current = stages.indexOf(stage);
  const finished = stage === "PUBLISHED";
  return (
    <ol className={`steps ${className}`} aria-label="Steps">
      {stages.map((key, index) => {
        const now = index === current && !finished;
        return <li key={key} className={now ? "is-now" : index < current || finished ? "is-done" : ""} aria-current={now ? "step" : undefined}>{STAGE[key].step}</li>;
      })}
    </ol>
  );
}

/** What a program waits for, when nobody can publish it yet. */
function nextStep(program, now) {
  if (isOver(program, now)) return "Next: lock each list, then mark success";
  return program.stage === "LOCKED" && program.performedCount === 0 ? "Next: mark success" : "";
}

function ProgramRow({ program, isSchool, busy, onOpen, onPublish, onView }) {
  const [now] = useState(() => Date.now());
  const published = program.stage === "PUBLISHED";
  const canPublish = isSchool && program.stage === "LOCKED" && program.performedCount > 0;
  const counts = [
    program.performances.length > 0 && plural(program.performances.length, "performance"),
    program.performerCount > 0 && plural(program.performerCount, "student"),
    program.stage !== "OPEN" && program.performedCount > 0 && `${program.performedCount} success`,
  ].filter(Boolean).join("\u00a0· ");
  const inCharge = program.assignedTeachers.map(({ name }) => name).join(", ");
  const next = nextStep(program, now);
  return (
    <li className="list-row flex-wrap sm:flex-nowrap">
      <button type="button" onClick={() => onOpen(program._id)} className="min-w-0 flex-1 basis-60 text-left">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">{program.title} <ProgramStatus program={program} /></span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          <span><AppDate value={program.date} mode="dateTime" />{program.venue && `\u00a0· ${program.venue}`}</span> <ProgramCountdown date={program.date} />
        </span>
        {counts && <span className="block text-sm text-muted">{counts}</span>}
        {inCharge && <span className="block text-sm text-muted">In charge: {inCharge}</span>}
        {next && <span className="mt-0.5 block text-sm font-medium text-ink">{next}</span>}
      </button>
      {(published || canPublish) && (
        <span className="flex shrink-0 items-center gap-2 max-sm:w-full">
          {published
            ? <button type="button" onClick={() => onView(program)} className="btn btn-secondary btn-sm">View certificates</button>
            : <button type="button" onClick={() => onPublish(program, "publish")} disabled={busy} className="btn btn-primary btn-sm">{busy ? "Publishing…" : "Publish result"}</button>}
          {published && isSchool && (
            <span className="max-sm:ml-auto"><OptionsMenu label={`What to do with ${program.title}`} title={program.title} disabled={busy} options={[
              { label: "Unpublish", icon: Undo2, danger: true, onSelect: () => onPublish(program, "unpublish") },
            ]} /></span>
          )}
        </span>
      )}
    </li>
  );
}

/** Every program, one row each: what it is, and only what can be done now. */
export default function ProgramList({ programs, busyId = "", ...actions }) {
  const [shown, more] = useShowMore(programs);
  return (
    <>
      <ul className="list m-0 list-none p-0">
        {shown.map((program) => <ProgramRow key={program._id} program={program} busy={busyId === program._id} {...actions} />)}
      </ul>
      {more}
    </>
  );
}
