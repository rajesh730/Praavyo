"use client";

import { useEffect, useState } from "react";
import PhotoLock from "@/components/student/PhotoLock";
import PointsList from "@/components/student/PointsList";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import { PHOTO_POINTS } from "@/lib/points/points";

/** The total, and every way to earn more. */
export default function MyPoints({ lifelong = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    sendJson("GET", "/api/student/points")
      .then((reply) => live && setData(reply.data))
      .catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, []);
  if (!data) return error ? <AlertBanner type="error" message={error} /> : <LoadingState title="Loading your points" message="" />;
  return (
    <div className="space-y-4">
      <section className="card space-y-4 p-5">
        <p><strong className="text-4xl tabular-nums text-ink">{data.total}</strong> <span className="text-muted">{data.total === 1 ? "point" : "points"}</span></p>
        {!lifelong && data.total < PHOTO_POINTS && <PhotoLock lock={{ points: data.total, need: PHOTO_POINTS }} />}
      </section>
      <section className="card overflow-hidden"><PointsList parts={data.parts} own /></section>
    </div>
  );
}
