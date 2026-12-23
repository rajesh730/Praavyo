"use client";

import { useState } from "react";
import IndependentStudentsPanel from "@/components/admin/IndependentStudentsPanel";
import StudentPhotoReview from "@/components/student/StudentPhotoReview";
import IndependentWritingList from "@/components/admin/IndependentWritingList";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

export default function IndependentStudentsTabs({ initial = "students" }) {
  const [tab, setTab] = useState(initial);
  const { getCount } = useWorkIndicators();
  const withCount = (label, key) => (getCount(key) ? `${label} (${getCount(key)})` : label);
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Independent students" className="flex flex-wrap gap-2">
        {[["students", "Students"], ["writing", "Writing"], ["photos", withCount("Photos", "admin.studentPhotos")]].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`btn ${tab === id ? "btn-primary" : "btn-secondary"}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === "writing" ? <IndependentWritingList /> : tab === "photos" ? <StudentPhotoReview /> : <IndependentStudentsPanel />}
    </div>
  );
}
