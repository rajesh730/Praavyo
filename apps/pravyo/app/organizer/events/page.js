"use client";

import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import EventEditorForm from "@/components/events/EventEditorForm";
import SchoolOwnedEventsManager from "@/components/events/SchoolOwnedEventsManager";

// A talent organiser's events work exactly like a school's own events (same
// list, same create/edit form, same manage page), plus a School Audience step
// that decides which schools are invited.
export default function OrganizerEventsPage() {
  const [section, setSection] = useState("hosted");
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState(null);

  return (
    <DashboardLayout>
      <main className="space-y-4">
        {section === "create" ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSection("hosted")}
              className="btn btn-secondary inline-flex items-center justify-center transition-colors"
            >
              Back to my events
            </button>
            <EventEditorForm
              ownerMode="organizer"
              onEventCreated={() => {
                setNotice({
                  type: "success",
                  title: "Event created",
                  message:
                    "The schools you chose, their students and linked parents have been notified. You will hear as each school responds.",
                });
                setRefreshKey((value) => value + 1);
                setSection("hosted");
              }}
            />
          </div>
        ) : (
          <SchoolOwnedEventsManager
            variant="organizer"
            refreshKey={refreshKey}
            notice={notice}
            onCreate={() => {
              setNotice(null);
              setSection("create");
            }}
            onChanged={() => setRefreshKey((value) => value + 1)}
          />
        )}
      </main>
    </DashboardLayout>
  );
}
