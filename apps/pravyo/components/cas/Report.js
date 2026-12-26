'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, ListChecks, Printer } from 'lucide-react';
import { showMessage } from '@pravyo/ui/dialogs';
import OptionsMenu from '@pravyo/ui/optionsMenu';
import ReportCard from '@pravyo/cas/components/report/ReportCard';
import InternalExamReport from '@pravyo/cas/components/report/InternalExamReport';
import { downloadSheets } from '@pravyo/cas/lib/client/pdfDownload';
import { picker } from '@pravyo/cas/components/report/reportText';
import { translate } from '@/lib/parents/parentI18n';
import styles from './Report.module.css';
import A4Viewport from './A4Viewport';

/**
 * A published continuous-assessment report, as a guardian or student reads it.
 *
 * The sheet itself is rendered by the SAME component the school prints from —
 * @pravyo/cas/components/report. This used to be a second implementation
 * living in this app, and the two drifted: a report the school built and
 * previewed in one format was silently shown to the guardian in another.
 *
 * Outcome detail stays here rather than on the sheet. The printed marksheet is
 * the formal record; per-outcome levels are a reading aid, and a guardian who
 * wants to know which outcomes are behind a grade can open them.
 */
const english = (key, params) => translate('en', key, params);

export default function Report({ report, t = english }) {
  // Opens in the reader's language; the second button changes it.
  const [lang, setLang] = useState(t.locale === 'ne' ? 'ne' : 'en');
  const [detail, setDetail] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const sheetRef = useRef(null);
  const detailRef = useRef(null);

  // The details stand under the card, out of sight when they are asked for.
  useEffect(() => {
    if (detail) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [detail]);

  const s = report?.snapshot;
  if (!s) return <p role="alert">This report is unavailable.</p>;

  const pick = picker(lang);
  // Internal exams are marks, not outcomes: Modern card, no outcome detail.
  const internal = report.kind === 'INTERNAL';

  async function download() {
    setDownloading(true);
    try {
      await downloadSheets(sheetRef.current?.querySelectorAll('.cas-a4') || [], `${s.student?.name || 'Report card'} - ${s.examTitle || 'Result'}`);
    } catch (error) {
      await showMessage({ title: t('results.pdfFailed'), message: error.message });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className={lang === 'ne' ? 'cas-ne' : undefined}>
      <div className="cas-print-hide mb-4 flex gap-2">
        <button type="button" disabled={downloading} onClick={download} className="btn btn-primary max-sm:flex-1">
          <Download aria-hidden /> {t(downloading ? 'results.preparing' : 'results.download')}
        </button>
        <button type="button" onClick={() => setLang((v) => (v === 'ne' ? 'en' : 'ne'))} className="btn btn-secondary">
          {lang === 'ne' ? 'English' : 'नेपाली'}
        </button>
        <OptionsMenu
          label={t('results.more')}
          title={t('results.more')}
          closeLabel={t('common.close')}
          options={[
            !internal && { label: t(detail ? 'results.hideDetail' : 'results.showDetail'), icon: ListChecks, onSelect: () => setDetail((v) => !v) },
            { label: t('results.print'), icon: Printer, onSelect: () => window.print() },
          ]}
          className="btn-icon btn-secondary"
        />
      </div>

      {/* Exactly the A4 sheet the school prints — on a phone it is shrunk to
          fit, never reflowed into a different layout. */}
      <A4Viewport>
        <div ref={sheetRef}>
          {/* CAS results always print as the Classic card. */}
          {internal ? <InternalExamReport report={report} lang={lang} /> : <ReportCard report={report} lang={lang} format="CLASSIC" />}
        </div>
      </A4Viewport>

      {detail && !internal && (
        <section ref={detailRef} className={`a4-after ${styles.report} ${styles['report-details']}`}>
          <h2>{t('results.detailTitle')}</h2>
          {(s.subjects || []).map((subject) => (
            <div key={subject.subjectCode}>
              <h3>{pick(subject.titleEn, subject.titleNe)}</h3>
              <table>
                <thead>
                  <tr>
                    <th>{t('results.outcome')}</th>
                    <th>{t('results.level')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(subject.outcomes || []).map((outcome) => (
                    <tr key={outcome.code}>
                      <td>
                        {outcome.themeEn || outcome.themeNe ? (
                          <strong>{pick(outcome.themeEn, outcome.themeNe)} - </strong>
                        ) : null}
                        {pick(outcome.titleEn, outcome.titleNe)}
                      </td>
                      <td>{outcome.acceptedLevel ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <p className={styles.note}>
            {t('results.levelNote')}
          </p>
        </section>
      )}
    </div>
  );
}
