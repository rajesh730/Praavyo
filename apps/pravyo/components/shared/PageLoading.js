"use client";

import { usePathname } from "next/navigation";
import DashboardLoading from "@/components/dashboard/DashboardLoading";
import { DetailLoading, DocumentLoading, FormLoading, HomeLoading, ListLoading } from "@/components/public/PublicSkeletons";
import { isDashboardPath } from "@/lib/navigation/dashboardLinks";

const FORM = /^\/(login|register|forgot-password|reset-password|student\/(login|register)|organizer\/apply|parent\/(login|register|access|activate))(\/|$)/;
const LISTS = { "/schools": "Schools", "/events": "Events", "/trainings": "Trainings", "/winners": "Winners", "/organisations": "Organisations", "/search": "Search" };
/** The menu item of a page that is not one of the lists. */
const MENU = { schools: "schools", magazines: "schools", students: "schools", events: "events", trainings: "trainings" };

/**
 * The skeleton of the page being opened. The outer loading screen is shown
 * before any inner one, so every loading.js uses this and the address decides;
 * otherwise a public page would first look like a dashboard.
 */
export default function PageLoading() {
  const path = usePathname() || "/";
  if (path === "/") return <HomeLoading />;
  if (FORM.test(path)) return <FormLoading />;
  if (isDashboardPath(path) || path.startsWith("/organizer")) return <DashboardLoading />;
  if (LISTS[path]) return <ListLoading active={path.slice(1)} title={LISTS[path]} />;
  if (path === "/student-voices") return <ListLoading active="home" title="Student Voices" writing />;
  if (path.startsWith("/certificates")) return <DocumentLoading />;
  return <DetailLoading active={MENU[path.split("/")[1]] || "home"} />;
}
