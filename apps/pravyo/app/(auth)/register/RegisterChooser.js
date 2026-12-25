import Link from "next/link";
import { GraduationCap, School, Trophy } from "lucide-react";
import AuthShell from "@/components/auth/AuthShell";
import ChoiceList from "@/components/auth/ChoiceList";

/** "Who is registering?", the first thing anyone sees at /register. */
export default function RegisterChooser({ studentsCanJoin }) {
  return (
    <AuthShell
      title="Register on Praavyo"
      footer={
        <div className="space-y-2 text-center text-sm text-muted">
          <p>Parent or teacher? Your school gives you your login.</p>
          <p>Already have an account? <Link href="/login" className="font-semibold text-brand hover:underline">Sign in</Link></p>
        </div>
      }
    >
      <ChoiceList choices={[
        { href: "/register/school", icon: School, title: "Register as a school", titleNe: "विद्यालय", about: "Results, notices and events for your school" },
        { href: "/student/register", icon: GraduationCap, title: "Register as a student", titleNe: "विद्यार्थी", about: studentsCanJoin ? "With or without your school" : "Your school gives you your login" },
        { href: "/organizer/apply", icon: Trophy, title: "Register as an organisation", titleNe: "संस्था", about: "Clubs, companies and others who run events or trainings" },
      ]} />
    </AuthShell>
  );
}
