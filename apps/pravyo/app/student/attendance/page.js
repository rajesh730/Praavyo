import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentAttendance from "@/components/student/StudentAttendance";
import { authOptions } from "@/lib/auth/authOptions";

export const metadata = { title: "Attendance", description: "Your days at school and your absence notes" };

export default async function StudentAttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return <DashboardLayout><StudentAttendance /></DashboardLayout>;
}
