"use client";

import Link from "next/link";
import { ChevronRight, GraduationCap, Presentation, School, Trophy, Users } from "lucide-react";

/**
 * "Who is signing in?", the first thing anyone sees at /login. Parents sign in
 * on another page and with another card than everybody else, and had no way to
 * find that out. Each row says only what that person signs in with.
 */
const ROLES = [
  { href: "/parent/login", icon: Users, title: "Parent", titleNe: "अभिभावक", needs: "Parent Card or Parent ID" },
  { href: "/student/login", icon: GraduationCap, title: "Student", titleNe: "विद्यार्थी", needs: "IEMIS number" },
  { href: "/login?as=teacher", icon: Presentation, title: "Teacher", titleNe: "शिक्षक", needs: "Login card, username or email" },
  { href: "/login?as=school", icon: School, title: "School", titleNe: "विद्यालय", needs: "The school's email" },
  { href: "/login?as=organizer", icon: Trophy, title: "Club / organiser", titleNe: "आयोजक", needs: "Email" },
];

export default function RoleChooser() {
  return (
    <>
      <p className="mb-3 text-center text-sm text-muted">Who is signing in? / कस्ले साइन इन गर्दै हुनुहुन्छ?</p>
      <ul className="list m-0 list-none divide-y divide-line p-0">
        {ROLES.map(({ href, icon: Icon, title, titleNe, needs }) => (
          <li key={href}>
            <Link href={href} className="list-row">
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-soft text-xl text-brand"><Icon /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{title} <span className="cas-ne font-normal text-muted">{titleNe}</span></span>
                <span className="block text-sm text-muted">{needs}</span>
              </span>
              <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-subtle" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
