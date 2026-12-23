import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentMagazineArticleReader from "@/components/student/StudentMagazineArticleReader";

export const metadata = {
  title: "My Writing",
  description: "Read a piece of your own published writing",
};

/**
 * Reads one piece of the student's own published writing from My Journey.
 * It stays under /student/journey, so a student who left the school
 * (lifelong mode) can still open everything they wrote.
 */
export default async function StudentJourneyWritingPage({ params }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");

  const { id } = await params;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl">
        <StudentMagazineArticleReader
          articleId={id}
          apiBasePath="/api/student/journey/writing"
          backHref="/student/journey/writing"
          backLabel="Back to my writing"
          relatedHrefPrefix="/student/journey/writing/"
        />
      </div>
    </DashboardLayout>
  );
}
