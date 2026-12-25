import { redirect } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import FindTalent from "@/components/organizer/FindTalent";
import Opportunities from "@/components/organizer/Opportunities";
import TalentInvitations from "@/components/organizer/TalentInvitations";

const SCREENS = { invitations: TalentInvitations, opportunities: Opportunities };

/** Talent & opportunities: the tabs above come from the menu (ORGANIZER_NAV_LINKS). */
export default async function OrganizerTalentPage({ searchParams }) {
  const { tab, view } = await searchParams;
  // Alerts sent before the tabs had their own addresses.
  if (view === "opportunities") redirect("/organizer/talent-discovery?tab=opportunities");
  const Screen = Object.hasOwn(SCREENS, tab) ? SCREENS[tab] : FindTalent;
  return <DashboardLayout><Screen /></DashboardLayout>;
}
