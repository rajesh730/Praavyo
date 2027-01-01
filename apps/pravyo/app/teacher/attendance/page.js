import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import DailyAttendance from "@/components/teacher/DailyAttendance";

export default async function AttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "TEACHER") redirect("/");
  if (!session.user.schoolId) redirect("/teacher/select-school");
  return <DashboardLayout><DailyAttendance /></DashboardLayout>;
}
