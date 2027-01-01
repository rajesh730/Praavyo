import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import StudentChats from "@/components/chat/StudentChats";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { authOptions } from "@/lib/auth/authOptions";

export const metadata = { title: "Messages", description: "Write to friends in your class" };

export default async function StudentMessagesPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  const open = String((await searchParams)?.chat || "");
  return <DashboardLayout><StudentChats open={open} /></DashboardLayout>;
}
