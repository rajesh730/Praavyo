"use client";

import { CalendarDays, Presentation } from "lucide-react";
import ProfileBoxes from "@/components/profile/ProfileBoxes";

export default function OrganizerBoxes({ eventCount, lastEvent, trainingCount, lastTraining }) {
  return (
    <ProfileBoxes
      boxes={[
        { href: "/organizer/events", icon: CalendarDays, title: "Events", count: eventCount, text: lastEvent || "No event yet" },
        { href: "/organizer/trainings", icon: Presentation, title: "Trainings", count: trainingCount, text: lastTraining || "No training yet" },
      ]}
    />
  );
}
