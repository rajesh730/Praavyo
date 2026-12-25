"use client";

import { GraduationCap, Presentation, School, Trophy, Users } from "lucide-react";
import ChoiceList from "@/components/auth/ChoiceList";

/**
 * "Who is signing in?", the first thing anyone sees at /login. Parents sign in
 * on another page and with another card than everybody else, and had no way to
 * find that out. Each row says only what that person signs in with.
 */
const ROLES = [
  { href: "/parent/login", icon: Users, title: "Parent", titleNe: "अभिभावक", about: "Parent Card or Parent ID" },
  { href: "/student/login", icon: GraduationCap, title: "Student", titleNe: "विद्यार्थी", about: "IEMIS number" },
  { href: "/login?as=teacher", icon: Presentation, title: "Teacher", titleNe: "शिक्षक", about: "Login card, username or email" },
  { href: "/login?as=school", icon: School, title: "School", titleNe: "विद्यालय", about: "The school's email" },
  { href: "/login?as=organizer", icon: Trophy, title: "Club / organiser", titleNe: "आयोजक", about: "Email" },
];

export default function RoleChooser() {
  return (
    <>
      <p className="mb-3 text-center text-sm text-muted">Who is signing in? / कस्ले साइन इन गर्दै हुनुहुन्छ?</p>
      <ChoiceList choices={ROLES} />
    </>
  );
}
