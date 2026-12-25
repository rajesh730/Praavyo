"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ParentSummarySheet from "@/components/school/ParentSummarySheet";
import PrintButton from "@/components/school/PrintButton";
import AlertBanner from "@/components/ui/AlertBanner";
import { readJson } from "@/lib/client/readJson";

/** One printed page about a child, for a family that does not use the app. */
export default function ParentSummaryPage() {
  const { id } = useParams();
  const [state, setState] = useState({ summary: null, error: "" });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch(`/api/school/students/${id}/summary`, { cache: "no-store" });
        const json = await readJson(response);
        if (!response.ok) throw new Error(json.message || "The summary could not load");
        if (active) setState({ summary: json.data, error: "" });
      } catch (error) {
        if (active) setState({ summary: null, error: error.message });
      }
    })();
    return () => { active = false; };
  }, [id]);

  return (
    <main className="card-page">
      {state.summary ? (
        <>
          <div className="no-print mx-auto mb-4 flex max-w-2xl justify-end"><PrintButton /></div>
          <ParentSummarySheet summary={state.summary} />
        </>
      ) : (
        <div className="mx-auto max-w-2xl">
          {state.error ? <AlertBanner type="error" message={state.error} /> : <div className="h-80 animate-pulse rounded-card bg-line" />}
        </div>
      )}
    </main>
  );
}
