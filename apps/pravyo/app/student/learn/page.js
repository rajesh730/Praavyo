import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import LessonReels from "@/components/desk/LessonReels";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { deskLessons } from "@/lib/desk/desk";

export const metadata = {
  title: "Learn with video",
  description: "Short lessons with questions",
};

export default async function StudentLearnPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return (
    <DashboardLayout>
      <LessonReels lessons={await deskLessons()} first={(await searchParams).lesson} />
    </DashboardLayout>
  );
}
