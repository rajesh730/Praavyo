"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { ArrowLeft, Music, Trophy } from "lucide-react";
import EventEditorForm from "./EventEditorForm";
import SchoolOwnedEventsManager from "./SchoolOwnedEventsManager";
import ProgramManager from "@/components/programs/ProgramManager";

// School events come in two kinds: competitions (rounds, scores, winners —
// everything below) and performance programs (Dashain, Tihar: no competition,
// a participation certificate for each student who performs).
const KINDS = [
  { id: "competition", label: "Competitions", hint: "Rounds, scores and winners", icon: Trophy },
  { id: "performance", label: "Programs", hint: "Dashain, Tihar… no competition", icon: Music },
];

const SCHOOL_TABS = [
  { id: "hosted", label: "My School Events" },
  { id: "create", label: "Create School Event" },
];

export default function SchoolEventWorkspace() {
  const [teachers, setTeachers] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeSection, setActiveSection] = useState("hosted");
  const [kind, setKind] = useRememberedState("school-events:kind", "competition");
  const tabs = SCHOOL_TABS;
  const selectedSection = tabs.some((tab) => tab.id === activeSection)
    ? activeSection
    : tabs[0].id;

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

  return (
    <div className="space-y-4">
      {!(kind === "competition" && selectedSection === "create") && (
        <div role="tablist" aria-label="Event kind" className="tabs tabs-fill">
          {KINDS.map(({ id, label, hint, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={kind === id} title={hint} onClick={() => setKind(id)} className="tab">
              <Icon aria-hidden size={18} /> {label}
            </button>
          ))}
        </div>
      )}

      {kind === "performance" && <ProgramManager mode="school" teachers={teachers} />}

      {kind === "competition" && selectedSection === "create" && (
        <div className="space-y-1">
          <button type="button" onClick={() => setActiveSection("hosted")} className="btn btn-ghost -ml-3">
            <ArrowLeft aria-hidden /> School events
          </button>
          <EventEditorForm
            teachers={teachers}
            ownerMode="school"
            onEventCreated={() => {
              setRefreshKey((value) => value + 1);
              setActiveSection("hosted");
            }}
          />
        </div>
      )}

      {kind === "competition" && selectedSection === "hosted" && (
        <SchoolOwnedEventsManager
          teachers={teachers}
          refreshKey={refreshKey}
          onCreate={() => setActiveSection("create")}
          onChanged={() => setRefreshKey((value) => value + 1)}
        />
      )}
    </div>
  );
}
