import { ChevronRight, GraduationCap, Presentation } from "lucide-react";
import { plural } from "@/lib/shared/plural";
import { TRAINING_STATUS, facts, personWord, some, trainingFor } from "@/lib/trainings/trainingLabels";

/**
 * A training in the list of whoever runs it: its name, where it stands, and
 * how far it is. `showHost`: also say which organisation gives it.
 */
export default function TrainingRow({ training, showHost = false, onOpen }) {
  const { status, host, schoolCount, participantCount, presentCount, completedCount, awaitingCount } = training;
  const Icon = training.audience === "TEACHERS" ? Presentation : GraduationCap;
  const { label, tone } = TRAINING_STATUS[status];
  const soFar = facts(
    some(schoolCount, "school"),
    some(participantCount, personWord(training)),
    presentCount > 0 && `${presentCount} present`,
    completedCount > 0 && `${plural(completedCount, "school")} certified`,
  );
  return (
    <li>
      <button type="button" onClick={onOpen} className="list-row">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong"><Icon aria-hidden /></span>
        <span className="min-w-0 flex-1 text-sm text-muted">
          <span className="block break-words text-base font-semibold text-ink">{training.title}</span>
          <span className="my-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`badge badge-${tone}`}>{label}</span>
            {awaitingCount > 0 && <strong className="text-warning">{awaitingCount === 1 ? "1 school waits" : `${awaitingCount} schools wait`} for certificates</strong>}
          </span>
          <span className="block">{facts(trainingFor(training), training.duration, showHost && host.isOrganizer && `By ${host.name}`)}</span>
          {soFar && <span className="block">{soFar}</span>}
          {status === "REJECTED" && <span className="mt-1 block text-ink"><strong>Praavyo asks:</strong> {training.reviewReason || "Please check the details."}</span>}
        </span>
        <ChevronRight aria-hidden />
      </button>
    </li>
  );
}
