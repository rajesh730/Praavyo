import FreeTrainingPage from "@/components/freeTraining/FreeTrainingPage";

export const metadata = {
  alternates: { canonical: "/free-training" },
  title: "Free UI/UX Design Training",
  description: "Free online UI/UX design training for every student on Praavyo, up to Grade 12. Only 30 seats. Registration opens on Friday, 1 January 2027.",
};

export default async function Page({ searchParams }) {
  const { lang } = await searchParams;
  return <FreeTrainingPage language={lang === "ne" ? "ne" : "en"} />;
}
