import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";

export const metadata = {
  title: "School Wall",
  description: "Read student writing shared by your school",
};

export default async function StudentGlobalWallArticlePage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/");
  }

  redirect("/student/school-wall");
}
