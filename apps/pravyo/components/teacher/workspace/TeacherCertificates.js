'use client';

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from 'react';
import { BadgeCheck, Eye } from 'lucide-react';
import DateTile from '@/components/common/DateTile';
import AddToPortfolioButton from '@/components/portfolio/AddToPortfolioButton';
import usePortfolioCertificates from '@/lib/client/usePortfolioCertificates';

/**
 * The teacher's own certificates — trainings their school registered
 * them for, from every school. Hidden until there is at least one, so it never
 * shows an empty box, unless `emptyMessage` asks for a placeholder (My Journey).
 */
export default function TeacherCertificates({ emptyMessage = '' }) {
  const [certificates, setCertificates] = useState(null);
  const portfolio = usePortfolioCertificates();

  useEffect(() => {
    let active = true;
    fetch('/api/teacher/certificates', { cache: 'no-store' })
      .then((res) => (res.ok ? readJson(res) : null))
      .then((json) => active && setCertificates(json?.data?.certificates || []))
      .catch(() => active && setCertificates([]));
    return () => {
      active = false;
    };
  }, []);

  if (certificates?.length === 0 && emptyMessage) {
    return (
      <section className="card p-4">
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          <BadgeCheck className="text-success" aria-hidden /> My certificates
        </h2>
        <p className="mt-1 text-sm text-muted">{emptyMessage}</p>
      </section>
    );
  }
  if (!certificates?.length) return null;

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start justify-between gap-3 p-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold text-ink">
            My certificates
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-success-soft px-1.5 text-2xs font-semibold text-success">{certificates.length}</span>
          </h2>
          <p className="mt-1 text-sm text-muted">Trainings you completed.</p>
        </div>
        <BadgeCheck className="shrink-0 text-2xl text-success" aria-hidden />
      </div>
      {portfolio.error && <p className="px-3 pb-3 text-sm text-danger" role="alert">{portfolio.error}</p>}
      <ul className="divide-y divide-line border-t border-line">
        {certificates.map((certificate) => (
          <li key={certificate.id} className="flex flex-wrap items-center gap-3.5 px-4 py-3">
            <DateTile value={certificate.trainedOn} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{certificate.title}</p>
              <p className="truncate text-xs text-muted">
                Training{certificate.duration ? `\u00a0· ${certificate.duration}` : ''}{certificate.schoolName ? `\u00a0· ${certificate.schoolName}` : ''}
              </p>
            </div>
            <AddToPortfolioButton id={certificate.id} portfolio={portfolio} />
            {/* Opens in the dashboard's certificate viewer (DashboardLinkProvider). */}
            <a
              href={certificate.url}
              className="btn btn-soft btn-sm inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap"
            >
              <Eye aria-hidden className="h-3.5 w-3.5" /> View
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
