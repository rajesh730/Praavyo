"use client";

import { useCallback, useEffect, useState } from "react";

async function fetchJourney() {
  const response = await fetch("/api/teacher/journey", { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Your profile could not be loaded.");
  return payload.data;
}

/** The teacher's own record: their details and every school they taught at. */
export default function useTeacherJourney() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const reload = useCallback(
    () => fetchJourney().then((next) => { setData(next); setError(""); }).catch((reason) => setError(reason.message)),
    []
  );
  useEffect(() => {
    let live = true;
    fetchJourney().then((next) => live && setData(next)).catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, []);
  return { data, error, reload };
}
