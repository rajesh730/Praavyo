import DashboardLayout from "@/components/layout/DashboardLayout";
import TrainingsManager from "@/components/trainings/AdminTrainingsManager";

// The same training desk Praavyo uses, for the organisation's own trainings.
// Each one goes to Praavyo for approval before any school sees it.
export default function OrganizerTrainingsPage() {
  return (
    <DashboardLayout>
      <TrainingsManager variant="organizer" />
    </DashboardLayout>
  );
}
