import { redirect } from "next/navigation";

/** The Journey is a tab of My Child now; saved links and alerts still open it. */
export default function ParentJourneyPage() {
  redirect("/parent/child?tab=journey");
}
