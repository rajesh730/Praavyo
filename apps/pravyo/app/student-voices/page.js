import { unstable_cache } from "next/cache";
import PublicPage from "@/components/public/PublicPage";
import PublicWritingList from "@/components/public/PublicWritingList";
import PageHeader from "@/components/ui/PageHeader";
import connectDB from "@/lib/infrastructure/db";
import { loadPublicMagazines } from "@/lib/public/publicMagazines";
import { loadPublicWritings, magazinesFirst } from "@/lib/public/publicWritings";

export const metadata = {
  alternates: { canonical: "/student-voices" },
  title: "Student Voices",
  description: "Stories, poems and essays written by school students in Nepal, in English and Nepali, published on Praavyo.",
};

const getStudentVoices = unstable_cache(async () => {
  await connectDB();
  const [magazines, writings] = await Promise.all([loadPublicMagazines(), loadPublicWritings({}, 120)]);
  return magazinesFirst(magazines, writings, { magazines: 20, all: 80 });
}, ["public-student-voices-v3"], { revalidate: 60, tags: ["public-student-voices"] });

export default async function StudentVoicesPage({ searchParams }) {
  const { q } = await searchParams;
  return (
    <PublicPage active="home">
      <PageHeader title="Student Voices" />
      <PublicWritingList articles={await getStudentVoices()} asked={String(q || "").trim()} />
    </PublicPage>
  );
}
