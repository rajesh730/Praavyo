"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async certificate loading. */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CircleCheck, Download } from "lucide-react";
import { formatPlacement as formatLabel } from "@/lib/shared/displayFormat";
import { PROFILE_PATH } from "@/lib/students/studentScreens";
import AppDate from "@/components/common/AppDate";
import PdfDownloadLink from "@pravyo/cas/components/report/PdfDownloadLink";

/** One result of this student: the place, the date, and the certificate. */
export function EventCertificateRow({ certificate }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-44">
        <p className="font-semibold text-ink">{formatLabel(certificate.placement)}</p>
        <p className="break-words text-sm text-muted">
          {certificate.teamName && `${certificate.teamName}, `}
          <AppDate value={certificate.certificateIssuedAt} />
        </p>
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        <Link href={certificate.certificateUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary max-sm:flex-1">View certificate</Link>
        <PdfDownloadLink href={`${certificate.certificateUrl}?download=pdf`} className="btn btn-secondary max-sm:flex-1">
          <Download aria-hidden /> Download
        </PdfDownloadLink>
      </div>
    </li>
  );
}

export default function StudentEventCertificatesPanel({ eventId }) {
  const [certificates, setCertificates] = useState([]);
  const [resultState, setResultState] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCertificates = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await fetch(`/api/events/${eventId}/certificates/student`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to load certificates.");
      }
      setCertificates(Array.isArray(data.certificates) ? data.certificates : []);
      setResultState(data.resultState || "");
    } catch (loadError) {
      setError(loadError.message || "Failed to load certificates.");
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    if (eventId) void loadCertificates();
  }, [eventId, loadCertificates]);

  if (loading) return <p className="text-sm text-muted">Loading your result...</p>;
  if (error) return <p role="alert" className="rounded-control bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger">{error}</p>;
  if (certificates.length === 0) return <p className="text-sm text-muted">{resultState || "You have no certificate for this event yet."}</p>;
  return (
    <>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {certificates.map((certificate) => <EventCertificateRow key={certificate._id} certificate={certificate} />)}
      </ul>
      <p className="mt-3 flex gap-2 border-t border-line pt-3 text-sm text-ink">
        <CircleCheck aria-hidden size={18} className="mt-0.5 shrink-0 text-success" />
        <span>It is already on <Link href={PROFILE_PATH} className="font-semibold text-brand-strong">My Profile</Link>. You do not need to add it.</span>
      </p>
    </>
  );
}
