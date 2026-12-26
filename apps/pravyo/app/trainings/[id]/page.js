import Link from "next/link";
import { CalendarDays, Clock, GraduationCap, Presentation } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import PublicFacts from "@/components/public/PublicFacts";
import PublicJoinCard from "@/components/public/PublicJoinCard";
import PublicPage from "@/components/public/PublicPage";
import PublicPageTop from "@/components/public/PublicPageTop";
import PublicSchoolList from "@/components/public/PublicSchoolList";
import PublicTrainingCertificates from "@/components/public/PublicTrainingCertificates";
import EmptyState from "@/components/shared/EmptyState";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { pageDescription, pageTitle } from "@/lib/public/pageDescription";
import { plural } from "@/lib/shared/plural";
import { getPublicTraining } from "@/lib/trainings/publicTrainings";

export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const data = await getPublicTraining(id);
  if (!data) return { title: "Training" };
  return {
    alternates: { canonical: `/trainings/${id}` },
    title: pageTitle(data.training.title),
    description: pageDescription(data.training.description, `${data.training.title}: a training by Praavyo for schools in Nepal. See what it teaches, who it is for and the schools that joined.`),
  };
}

export default async function PublicTrainingPage({ params }) {
  const { id } = await params;
  const data = await getPublicTraining(id);

  if (!data) {
    return (
      <PublicPage active="trainings">
        <EmptyState icon={GraduationCap} title="Training not found" action={<Link href="/trainings" className="btn btn-secondary">See all trainings</Link>} />
      </PublicPage>
    );
  }

  const { training, schools, certificates } = data;
  const forTeachers = training.audience === "TEACHERS";
  const learners = ({ registered, certified }) =>
    [registered > 0 && plural(registered, forTeachers ? "teacher" : "student"), certified > 0 && plural(certified, "certificate")].filter(Boolean).join("\u00a0· ");

  return (
    <PublicPage active="trainings">
      <article className="card p-4 sm:p-6">
        <PublicPageTop href="/trainings" label="Trainings" shareHref={`/trainings/${training.id}`} title={training.title} />
        <span className={`badge mt-3 ${training.registrationOpen ? "badge-success" : "badge-neutral"}`}>{training.registrationOpen ? "Registration open" : "Registration closed"}</span>
        <h1 className="mt-3 break-words">{training.title}</h1>
        {training.description && <p className="mt-2 max-w-3xl whitespace-pre-wrap text-body">{training.description}</p>}
        <PublicFacts
          facts={[
            [forTeachers ? Presentation : GraduationCap, "For", forTeachers ? "Teachers" : ["Students", gradeRangeText(training.grades)].filter(Boolean).join(", ")],
            [Clock, "Length", training.duration],
            [CalendarDays, "Last day to register", training.registrationOpen && training.registrationDeadline && <AppDate value={training.registrationDeadline} />],
          ]}
        />
      </article>

      {training.registrationOpen && (
        <PublicJoinCard title="Want this training at your school?" text="Schools register from Events → Trainings in their account." />
      )}
      <PublicSchoolList schools={schools.map((school) => ({ ...school, note: learners(school) }))} />
      <PublicTrainingCertificates certificates={certificates} />
    </PublicPage>
  );
}
