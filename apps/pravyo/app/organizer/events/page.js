"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import EventEditorForm from "@/components/events/EventEditorForm";
import SchoolOwnedEventsManager from "@/components/events/SchoolOwnedEventsManager";

// A talent organiser's events work exactly like a school's own events (same
// list, same create/edit form, same manage page), plus a School Audience step
// that decides which schools are invited.
export default function OrganizerEventsPage() {
  return (
    <Suspense fallback={null}>
      <OrganizerEvents />
    </Suspense>
  );
}

function OrganizerEvents() {
  const startNew = useSearchParams().get("new") === "1";
  const [section, setSection] = useState(startNew ? "create" : "hosted");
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
              className="btn btn-ghost -ml-3"
            >
              <ArrowLeft aria-hidden /> My events
            </button>
            <EventEditorForm
              ownerMode="organizer"
              onEventCreated={() => {
                setNotice({
                  type: "success",
                  title: "Sent to Praavyo for approval",
                  message:
                    "Schools hear about it once Praavyo approves. We will tell you either way.",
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
