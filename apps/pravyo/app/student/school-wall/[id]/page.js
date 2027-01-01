import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentMagazineArticleReader from "@/components/student/StudentMagazineArticleReader";

export const metadata = {
  title: "Read School Wall Writing",
  description: "Read a full writing post from your school wall",
};

export default async function StudentSchoolWallArticlePage({ params, searchParams }) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/");
  }

  const resolvedParams = await params;
  // Opened from a research topic: Back goes there.
  const { topic } = await searchParams;
  const fromTopic = /^[0-9a-f]{24}$/i.test(String(topic || ""));

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl">
        <StudentMagazineArticleReader
          reader="STUDENT"
          articleId={resolvedParams.id}
          backHref={fromTopic ? `/student/khoj/research/${topic}` : "/student/school-wall"}
          backLabel={fromTopic ? "Back to the topic" : "Back to school wall"}
          relatedHrefPrefix="/student/school-wall/"
          relatedTitle="More from the School Wall"
        />
      </div>
    </DashboardLayout>
  );
}
