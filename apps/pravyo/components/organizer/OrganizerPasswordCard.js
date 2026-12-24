"use client";

import ChangePasswordCard from "@/components/teacher/workspace/ChangePasswordCard";
import { signOutAndForgetDevice } from "@pravyo/ui/signOutDevice";

export default function OrganizerPasswordCard() {
  return (
    <ChangePasswordCard
      endpoint="/api/organizer/password"
      note="You sign in again after changing it."
      onChanged={() => signOutAndForgetDevice({ callbackUrl: "/login?as=organizer" })}
    />
  );
}
