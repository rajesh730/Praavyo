"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect restores a local dismissal preference. */

import { readJson } from "@/lib/client/readJson";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays as FaCalendarAlt, BadgeCheck as FaCertificate, Check as FaCheck, Download as FaDownload, GraduationCap as FaGraduationCap, Share2 as FaShareAlt, X as FaTimes, Trophy as FaTrophy, CircleUser as FaUserCircle } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";
import { formatPlacement, formatDate } from "@/lib/shared/displayFormat";
import Glyph from "@/components/ui/Glyph";
import PdfDownloadLink from "@pravyo/cas/components/report/PdfDownloadLink";

const CELEBRATION_WINDOW_DAYS = 30;
const CELEBRATION_DISMISS_KEY = "pravyo:celebrated-certificates";

function isRecentlyIssued(value) {
  if (!value) return false;
  const issued = new Date(value).getTime();
  if (Number.isNaN(issued)) return false;
  const ageDays = (Date.now() - issued) / (1000 * 60 * 60 * 24);
  return ageDays >= 0 && ageDays <= CELEBRATION_WINDOW_DAYS;
}

function CelebrationBanner({ achievement, firstName, onDismiss }) {
  const placement = formatPlacement(achievement.placement);
  const eventTitle = achievement.event?.title || achievement.title || "an event";
  const isWin = ["WINNER", "RUNNER_UP", "THIRD_PLACE"].includes(
    String(achievement.placement || "").toUpperCase()
  );

  return (
    <section className="surface-brand relative overflow-hidden rounded-card p-5 shadow-card">
      <div className="pointer-events-none absolute -right-6 -top-8 opacity-15">
        <Glyph emoji="🎉" />
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="btn-icon btn-ghost absolute right-3 top-3 z-20 text-white hover:bg-white/15 hover:text-white"
      >
        <FaTimes className="text-xs" />
      </button>

      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-surface text-2xl">
            {isWin ? "🏆" : "🎓"}
          </span>
          <div>
            <p className="text-xs font-semibold text-white">
              Congratulations{firstName ? `, ${firstName}` : ""}!
            </p>
            <h2 className="mt-1 font-semibold leading-tight">
              You earned a {placement} certificate in {eventTitle}
            </h2>
            <p className="mt-1 text-sm font-semibold text-white">
              Your verified certificate is ready to view, download, and share.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href={achievement.certificateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost text-white hover:bg-white/15 hover:text-white"
          >
            <FaCertificate /> View
          </Link>
          <PdfDownloadLink
            href={`${achievement.certificateUrl}?download=pdf`}
            className="btn btn-secondary inline-flex items-center justify-center gap-2 transition-colors"
          >
            <FaDownload /> Download
          </PdfDownloadLink>
        </div>
      </div>
    </section>
  );
}

function SchoolIdentityCard({ student }) {
  if (!student?.schoolName) return null;

  const details = [
    // Grades are stored as "Grade 1" as well as "1"; never print "Grade Grade 1".
    student.grade ? (/^grade\b/i.test(student.grade) ? student.grade : `Grade ${student.grade}`) : "",
    student.rollNumber ? `Roll ${student.rollNumber}` : "",
    student.iemisNumber ? `IEMIS ${student.iemisNumber}` : "",
    student.schoolLocation,
  ]
    .filter(Boolean)
    .join("\u00a0· ");

  return (
    <section className="card flex items-center gap-4 p-4">
      <SchoolLogoMark
        imageUrl={student.schoolLogoUrl}
        name={student.schoolName}
        className="h-14 w-14"
        shapeClassName="rounded-card"
      />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-subtle">
          School
        </p>
        <h2 className="truncate font-semibold text-ink">
          {student.schoolName}
        </h2>
        {details && (
          <p className="mt-0.5 truncate text-sm text-muted">
            {details}
          </p>
        )}
      </div>
    </section>
  );
}

function CertificatesAndAchievements({ achievements, independent }) {
  return (
    <section className="card p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-control bg-surface-2 text-brand-strong">
          <FaCertificate />
        </span>
        <div>
          <h2 className="font-semibold text-ink">
            My Certificates & Achievements
          </h2>
        </div>
      </div>

      {achievements.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={FaTrophy}
            title="No achievements yet"
            description={independent ? "When you earn a certificate, it appears here." : "When your school publishes verified results, they will appear here."}
          />
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {achievements.map((certificate) => (
            <article
              key={certificate.id}
              className="card flex min-w-0 flex-col gap-3 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-surface text-xl text-warning shadow-card">
                  <Glyph emoji="🎓" />
                </span>
                <span className="badge badge-neutral uppercase">
                  {formatPlacement(certificate.placement)}
                </span>
              </div>
              <div className="min-w-0">
                <h3 className="break-words font-semibold leading-snug text-ink">
                  {certificate.event?.title || certificate.title}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  <FaCalendarAlt className="text-brand-strong" />
                  {formatDate(certificate.certificateIssuedAt || certificate.awardedAt)}
                </p>
                {certificate.certificateCode ? (
                  <p className="mt-1 break-all text-2xs font-semibold text-subtle">
                    ID: {certificate.certificateCode}
                  </p>
                ) : (
                  <p className="mt-1 text-2xs font-semibold text-subtle">
                    Certificate not issued yet
                  </p>
                )}
              </div>
              <div className="mt-auto flex flex-wrap gap-2 pt-1">
                {certificate.certificateUrl ? (
                  <>
                    <Link
                      href={certificate.certificateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-sm inline-flex flex-1 items-center justify-center gap-1.5 transition-colors"
                    >
                      <FaCertificate /> View Certificate
                    </Link>
                    <PdfDownloadLink
                      href={`${certificate.certificateUrl}?download=pdf`}
                      className="btn btn-secondary btn-sm inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <FaDownload /> Download PDF
                    </PdfDownloadLink>
                  </>
                ) : (
                  <span className="badge badge-neutral inline-flex w-full items-center justify-center border-dashed text-xs">
                    Certificate pending
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function WritingActivityInsights({ summary }) {
  const counts = [
    ["Approved", summary?.approved],
    ["Waiting for review", summary?.pendingReview],
    ["Returned", summary?.rejected],
  ];
  return (
    <section className="card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-ink">My Writing</h2>
        <Link href="/student/writing" className="btn btn-secondary btn-sm">Open</Link>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
        {counts.map(([label, count]) => (
          <div key={label}><dt className="text-muted">{label}</dt><dd className="text-xl font-semibold tabular-nums text-ink">{count || 0}</dd></div>
        ))}
      </dl>
    </section>
  );
}

export default function StudentActivityOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dismissedCertificates, setDismissedCertificates] = useState(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(CELEBRATION_DISMISS_KEY);
      setDismissedCertificates(new Set(stored ? JSON.parse(stored) : []));
    } catch (_error) {
      setDismissedCertificates(new Set());
    }
  }, []);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        setLoading(true);
        setError("");
        const res = await fetch("/api/student/activity-summary", {
          cache: "no-store",
        });
        const payload = await readJson(res);

        if (!res.ok) {
          throw new Error(payload.message || "Failed to load activity");
        }

        if (active) setData(payload.data || null);
      } catch (loadError) {
        if (active) setError(loadError.message || "Failed to load activity");
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <LoadingState
        title="Loading activity"
        message="Preparing your achievements."
      />
    );
  }

  if (error) {
    return (
      <AlertBanner
        type="error"
        title="Unable to load activity"
        message={error}
      />
    );
  }

  const achievements = data?.achievements || [];
  const firstName = String(data?.student?.name || "").trim().split(/\s+/)[0] || "";

  // Celebrate the most recent, recently-issued certificate the student hasn't
  // dismissed yet — turning a published result into a real moment.
  const celebration = !dismissedCertificates
    ? null
    : achievements
        .filter(
          (achievement) =>
            achievement.certificateUrl &&
            isRecentlyIssued(achievement.certificateIssuedAt) &&
            !dismissedCertificates.has(achievement.id)
        )
        .sort(
          (a, b) =>
            new Date(b.certificateIssuedAt).getTime() -
            new Date(a.certificateIssuedAt).getTime()
        )[0] || null;

  const dismissCelebration = (id) => {
    setDismissedCertificates((prev) => {
      const next = new Set(prev || []);
      next.add(id);
      try {
        window.localStorage.setItem(
          CELEBRATION_DISMISS_KEY,
          JSON.stringify(Array.from(next))
        );
      } catch (_error) {
        /* ignore storage errors */
      }
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <SchoolIdentityCard student={data?.student} />

      {celebration && (
        <CelebrationBanner
          achievement={celebration}
          firstName={firstName}
          onDismiss={() => dismissCelebration(celebration.id)}
        />
      )}

      <WritingActivityInsights summary={data?.writingSummary} />

      <CertificatesAndAchievements achievements={achievements} independent={Boolean(data?.student?.independent)} />
    </div>
  );
}
