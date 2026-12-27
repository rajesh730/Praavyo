import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import DeskVideo from "@/components/desk/DeskVideo";
import PublicPage from "@/components/public/PublicPage";
import { filmCover } from "@/lib/client/deskFilm";
import { deskLessons } from "@/lib/desk/desk";

export const revalidate = 60;

const lessonOf = cache(async (film) => (await deskLessons()).find((lesson) => lesson.film === film));

export async function generateMetadata({ params }) {
  const lesson = await lessonOf((await params).lesson);
  if (!lesson) return { title: "Lesson not found", robots: { index: false } };
  return {
    title: lesson.title,
    description: `${lesson.ne}. A short ${lesson.subject.toLowerCase()} lesson from Praavyo, with questions at the end.`,
    alternates: { canonical: `/learn/${lesson.film}` },
    openGraph: { title: lesson.title, images: [filmCover(lesson.film)] },
  };
}

/** Where a shared lesson opens for somebody who has not signed in. */
export default async function SharedLessonPage({ params }) {
  const lesson = await lessonOf((await params).lesson);
  if (!lesson) notFound();
  return (
    <PublicPage active="home">
      <h1 className="sr-only">{lesson.title}</h1>
      <div className="mx-auto max-w-sm space-y-4">
        <div className="grid h-[34rem]"><DeskVideo post={{ ...lesson, kind: "lesson", column: lesson.subject }} /></div>
        <Link href="/student/login" className="btn btn-primary w-full">Sign in for more lessons</Link>
      </div>
    </PublicPage>
  );
}
