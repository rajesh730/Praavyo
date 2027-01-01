import FreeTrainingPage from "@/components/freeTraining/FreeTrainingPage";
import { phaseAt } from "@/lib/freeTraining/training";

const WHEN = { SOON: " Registration opens on Friday, 1 January 2027.", OPEN: " Registration is open until Sunday, 3 January 2027." };

export function generateMetadata() {
  return {
    alternates: { canonical: "/free-training" },
    title: "Free UI/UX Design Training",
    description: `Free online UI/UX design training for every student on Praavyo, up to Grade 12. Only 30 seats.${WHEN[phaseAt(Date.now())] || ""}`,
  };
}

export default async function Page({ searchParams }) {
  const { lang } = await searchParams;
  return <FreeTrainingPage language={lang === "ne" ? "ne" : "en"} />;
}
