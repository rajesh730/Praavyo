import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import LessonShelf from "@/components/desk/LessonShelf";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { deskLessons } from "@/lib/desk/desk";

export const metadata = {
  title: "Learn with video",
  description: "Short lessons with questions",
};

export default async function StudentLearnPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <LessonShelf lessons={await deskLessons()} />
      </div>
    </DashboardLayout>
  );
}
