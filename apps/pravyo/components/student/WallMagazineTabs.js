"use client";

import Link from "next/link";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

const TABS = [
  ["School Wall", "/student/school-wall", "student.schoolWall"],
  ["Magazine", "/student/magazine", "student.schoolMagazine"],
];

/** The two places to read the school's writing, under one menu item. */
export default function WallMagazineTabs({ active }) {
  const { getCount } = useWorkIndicators();
  return (
    <nav aria-label="School Wall and Magazine" className="tabs tabs-fill mb-4">
      {TABS.map(([label, href, surface]) => (
        <Link key={href} href={href} aria-current={active === href ? "page" : undefined} className={`tab ${active === href ? "is-active" : ""}`}>
          {label}
          {active !== href && getCount(surface) > 0 && <span className="h-2 w-2 rounded-full bg-danger"><span className="sr-only">New</span></span>}
        </Link>
      ))}
    </nav>
  );
}
