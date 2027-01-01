"use client";

import Link from "next/link";
import { Eye } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import CareerPage from "@/components/career/CareerPage";
import useAnswer from "@/lib/client/useAnswer";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

const SEEN = {
  PUBLIC: "This is what everyone sees.",
  PRAAVYO: "This is what people on Praavyo see.",
  PRIVATE: "This is what others would see. Only you see it now.",
};

/** What a visitor gets, inside the student's own account. */
export default function CareerPreview() {
  const { answer, error } = useAnswer("/api/student/career?as=visitor");
  if (error) return <AlertBanner type="error" message={error} />;
  if (!answer) return <LoadingState title="Loading the visitor's view" />;
  const { page, visibility } = answer.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-brand-line bg-brand-soft p-4">
        <Eye aria-hidden size={20} className="shrink-0 text-brand-strong" />
        <p className="min-w-0 flex-1 basis-56 text-ink">{SEEN[visibility]}</p>
        {visibility === "PRIVATE" && <Link href={`${PROFILE_PATH}/manage`} className="btn btn-secondary btn-sm">Change who sees it</Link>}
      </div>
      <CareerPage page={page} />
    </div>
  );
}
