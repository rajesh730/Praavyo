import Link from "next/link";
import { Search } from "lucide-react";
import { SCREEN_LOOKS } from "@/lib/students/screenLooks";

/** Top of a student's screen: its picture, its name, and what it is for. Drawn by DashboardLayout. */
export default function ScreenHead({ link, pathname, hasSearch = false }) {
  const look = link && link.href.split("?")[0] === pathname ? SCREEN_LOOKS[pathname] : null;
  if (!look?.says) return null;
  const Icon = link.icon;
  // Without a school there is no Search: Connections in the bar below finds people.
  const showSearch = hasSearch && pathname === "/student/school-wall";
  return (
    <header className={`screen-head tone-${look.tone}`}>
      <span className="screen-head-icon"><Icon aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <h1 className="text-xl">{link.name}</h1>
        <p className="text-sm text-body">{look.says}</p>
      </div>
      {showSearch && <Link href="/student/search" aria-label="Search friends and stories" className="btn-icon btn-ghost shrink-0 lg:!hidden"><Search aria-hidden="true" /></Link>}
    </header>
  );
}
