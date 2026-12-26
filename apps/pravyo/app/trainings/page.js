import Link from "next/link";
import { ChevronRight, GraduationCap, Presentation } from "lucide-react";
import PublicPage from "@/components/public/PublicPage";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { plural } from "@/lib/shared/plural";
import { getPublicTrainings } from "@/lib/trainings/publicTrainings";

export const revalidate = 60;

export const metadata = {
  alternates: { canonical: "/trainings" },
  title: "Trainings",
  description: "Courses Praavyo runs at schools — AI, Canva and more — with every participating school and certificate.",
};

function TrainingRow({ training }) {
  const forTeachers = training.audience === "TEACHERS";
  const Icon = forTeachers ? Presentation : GraduationCap;
  const who = forTeachers ? "Teachers" : ["Students", gradeRangeText(training.grades)].filter(Boolean).join(", ");
  const done = [training.schoolCount > 0 && plural(training.schoolCount, "school"), training.certificateCount > 0 && plural(training.certificateCount, "certificate")];
  return (
    <li>
      <Link href={`/trainings/${training.id}`} className="list-row">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong"><Icon aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">
            {training.title}
            {training.registrationOpen && <span className="badge badge-success">Registration open</span>}
          </span>
          <span className="block text-sm text-muted">{[who, training.duration].filter(Boolean).join("\u00a0· ")}</span>
          {done.some(Boolean) && <span className="block text-sm text-muted">{done.filter(Boolean).join("\u00a0· ")}</span>}
        </span>
        <ChevronRight aria-hidden />
      </Link>
    </li>
  );
}

export default async function PublicTrainingsPage() {
  const trainings = await getPublicTrainings();
  return (
    <PublicPage active="trainings">
      <PageHeader title="Trainings" description="Courses Praavyo runs at schools." />
      {trainings.length === 0
        ? <EmptyState icon={GraduationCap} title="No trainings yet" />
        : <ul className="list m-0 list-none divide-y divide-line p-0">{trainings.map((training) => <TrainingRow key={training.id} training={training} />)}</ul>}
    </PublicPage>
  );
}
