import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import DashboardLayout from "@/components/layout/DashboardLayout";
import MySchoolToday from "@/components/student/MySchoolToday";
import { authOptions } from "@/lib/auth/authOptions";

export const metadata = { title: "My School", description: "What is new and what is waiting at your school" };

export default async function MySchoolPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return <DashboardLayout><MySchoolToday /></DashboardLayout>;
}
