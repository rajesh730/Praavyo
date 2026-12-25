"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import EventEditorForm from "./EventEditorForm";
import SchoolOwnedEventsManager from "./SchoolOwnedEventsManager";
import ProgramManager from "@/components/programs/ProgramManager";

/**
 * The school's own events: competitions (rounds, scores, winners) or, with
 * `programs`, performances such as Dashain or Tihar (no competition, a
 * certificate for each student who performs).
 */
export default function SchoolEventWorkspace({ programs = false }) {
  const [teachers, setTeachers] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const loadDependencies = async () => {
      try {
        const teachersRes = await fetch("/api/teachers?limit=200&status=ACTIVE", {
          cache: "no-store",
        });

        if (teachersRes.ok) {
          const teachersData = await readJson(teachersRes);
          setTeachers(
            Array.isArray(teachersData.teachers) ? teachersData.teachers : []
          );
        } else {
          setTeachers([]);
        }
      } catch (error) {
        console.error("Failed to load school event dependencies", error);
        setTeachers([]);
      }
    };

    loadDependencies();
  }, []);

  if (programs) return <ProgramManager mode="school" teachers={teachers} />;

  return (
    <div className="space-y-4">
      {creating ? (
        <div className="space-y-1">
          <button type="button" onClick={() => setCreating(false)} className="btn btn-ghost -ml-3">
            <ArrowLeft aria-hidden /> School events
          </button>
          <EventEditorForm
            teachers={teachers}
            ownerMode="school"
            onEventCreated={() => {
              setRefreshKey((value) => value + 1);
              setCreating(false);
            }}
          />
        </div>
      ) : (
        <SchoolOwnedEventsManager
          teachers={teachers}
          refreshKey={refreshKey}
          onCreate={() => setCreating(true)}
          onChanged={() => setRefreshKey((value) => value + 1)}
        />
      )}
    </div>
  );
}
