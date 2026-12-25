"use client";

import { useState } from "react";
import { Plus, Presentation } from "lucide-react";
import { isoOfDate } from "@pravyo/cas/components/ui/NepaliCalendar";
import useShowMore from "@pravyo/ui/showMore";
import { audienceFields } from "@/components/location/AudiencePicker";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import TrainingDetail from "@/components/trainings/TrainingDetail";
import TrainingForm from "@/components/trainings/TrainingForm";
import TrainingRow from "@/components/trainings/TrainingRow";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import useAnswer from "@/lib/client/useAnswer";
import { plural } from "@/lib/shared/plural";
import { isLiveTraining } from "@/lib/trainings/trainingLabels";

const EMPTY_FORM = { title: "", description: "", audience: "STUDENTS", grades: [], duration: "", registrationDeadline: "", ...audienceFields(null) };

const formOf = (training) => ({
  id: training.id,
  approved: isLiveTraining(training),
  title: training.title,
  description: training.description,
  audience: training.audience,
  grades: training.grades,
  duration: training.duration,
  registrationDeadline: training.registrationDeadline ? isoOfDate(new Date(training.registrationDeadline)) : "",
  ...audienceFields(training.targeting),
});

/** What was just saved, in one short message. */
function savedWords({ status }, { created, schoolsNotified }) {
  if (status === "PENDING") return "Sent to Praavyo for approval. We will tell you either way.";
  if (!created) return "Training updated.";
  if (status !== "PUBLISHED") return "Saved as a draft. Schools do not see it yet.";
  return schoolsNotified ? `Published. ${plural(schoolsNotified, "school")} told.` : "Published. Schools can register now.";
}

/**
 * Trainings, for whoever runs them: a school registers, trains, sends its
 * attendance here and then gets its certificates.
 *
 * Praavyo ("admin") publishes its own at once and can help with any
 * organisation's. An organisation ("organizer") sees only its own, and each
 * goes to Praavyo for approval before schools hear about it.
 */
export default function AdminTrainingsManager({ variant = "admin" }) {
  const organizer = variant === "organizer";
  const base = `/api/${organizer ? "organizer" : "admin"}/trainings`;
  const say = useNotification();
  const { answer, error, again } = useAnswer(base);
  const trainings = answer?.data?.trainings;
  const [shown, more] = useShowMore(trainings || []);
  const [form, setForm] = useState(null);
  const [openId, setOpenId] = useState("");

  if (form) {
    return (
      <TrainingForm
        base={base}
        organizer={organizer}
        initial={form}
        onCancel={() => setForm(null)}
        onSaved={(training, result) => {
          setForm(null);
          say.success(savedWords(training, result));
          again();
        }}
      />
    );
  }
  if (openId) {
    return (
      <TrainingDetail
        base={base}
        id={openId}
        organizer={organizer}
        onBack={() => { setOpenId(""); again(); }}
        onEdit={(training) => setForm(formOf(training))}
        onDeleted={() => { setOpenId(""); say.success("Training deleted."); again(); }}
      />
    );
  }

  const Heading = organizer ? "h1" : "h2";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading>Trainings</Heading>
        <button type="button" onClick={() => setForm(EMPTY_FORM)} className="btn btn-primary"><Plus aria-hidden /> New training</button>
      </div>
      {error && <AlertBanner type="error" title="The trainings could not be loaded" message={error} />}
      {!trainings ? !error && <LoadingState title="Loading trainings" message="" /> : trainings.length === 0 ? (
        <div className="card"><EmptyState icon={Presentation} title="No trainings yet" description={organizer ? "Praavyo checks each one before schools see it." : ""} /></div>
      ) : (
        <>
          <ul className="list m-0 list-none divide-y divide-line p-0">
            {shown.map((training) => <TrainingRow key={training.id} training={training} showHost={!organizer} onOpen={() => setOpenId(training.id)} />)}
          </ul>
          {more}
        </>
      )}
    </div>
  );
}
