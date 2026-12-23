"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, GraduationCap, MailCheck, Phone, School } from "lucide-react";
import { readJson } from "@/lib/client/readJson";
import { settingsTab } from "@/lib/students/studentScreens";

/** Home, for a student with no school: what is still to do, each in Settings. */
export default function StudentTodo() {
  const [details, setDetails] = useState(null);

  useEffect(() => {
    let live = true;
    fetch("/api/student/my-details", { cache: "no-store" })
      .then((response) => (response.ok ? readJson(response) : null))
      .then((payload) => live && setDetails(payload?.data || null))
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const rows = [
    details?.gradeNeedsConfirmation && ["Confirm your grade for this school year", settingsTab("personal"), GraduationCap],
    details && !details.parentPhone && ["Add your parent's phone number", settingsTab("personal"), Phone],
    details && !details.emailConfirmed && ["Confirm your email", settingsTab("security"), MailCheck],
    ["Connect my school", settingsTab("school"), School],
  ].filter(Boolean);

  return (
    <section aria-labelledby="student-todo">
      <h2 id="student-todo" className="mb-2">Waiting for you</h2>
      <div className="list">
        {rows.map(([label, href, Icon]) => (
          <Link key={label} href={href} className="list-row">
            <Icon aria-hidden="true" />
            <span className="min-w-0 flex-1">{label}</span>
            <ChevronRight aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
