import { unstable_cache } from "next/cache";
import PublicPage from "@/components/public/PublicPage";
import PublicWritingList from "@/components/public/PublicWritingList";
import PageHeader from "@/components/ui/PageHeader";
import connectDB from "@/lib/infrastructure/db";
import { loadPublicWritings, takingTurns } from "@/lib/public/publicWritings";

export const metadata = {
  title: "Student Voices",
  description: "Read public student writing and featured school stories on Praavyo.",
};

const getStudentVoices = unstable_cache(async () => {
  await connectDB();
  return takingTurns(await loadPublicWritings({}, 120), 60);
}, ["public-student-voices-v2"], { revalidate: 60, tags: ["public-student-voices"] });

export default async function StudentVoicesPage({ searchParams }) {
  const { q } = await searchParams;
  return (
    <PublicPage active="home">
      <PageHeader title="Student Voices" />
      <PublicWritingList articles={await getStudentVoices()} asked={String(q || "").trim()} />
    </PublicPage>
  );
}
