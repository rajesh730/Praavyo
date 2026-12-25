'use client';

import { Lock } from 'lucide-react';
import { PUBLISH_KINDS } from '../../lib/client/publishGrades.js';
import ScreenLink from '../navigation/ScreenLink.js';
import { Button } from '../ui/Kit.js';

const DOTS = { READY: 'bg-success', MISSING: 'bg-warning', PARTLY: 'bg-warning', CREDIT_HOURS: 'bg-warning' };
/** Subjects written out under a grade before "and 3 more subjects". */
const SUBJECTS_SHOWN = 2;

/**
 * One grade on the Publish results page: how far it is, what is missing (the
 * subject, its teacher and the students), and the one thing to do next.
 * `problem` is why the last try with this grade was refused.
 */
export default function PublishGradeRow({ t, kind, line, exam, problem, pending, onCheck, onRemind, onUnpublish }) {
  const { screens } = PUBLISH_KINDS[kind];
  const { grade, state, subjects } = line;
  const unfinished = state === 'MISSING' || state === 'PARTLY';
  const waiting = unfinished || state === 'NOT_STARTED';
  const hasTeacher = subjects.some((subject) => subject.teachers.length);
  const more = subjects.length - SUBJECTS_SHOWN;
  const nameFor = (label) => `${label}: ${grade}`;

  return (
    <li className="flex flex-col gap-2.5 py-3.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 text-sm">
        <p className="text-base font-semibold text-ink">{grade}</p>
        <p className="mt-0.5 flex items-center gap-2 text-ink">
          {state === 'PUBLISHED'
            ? <Lock aria-hidden size={14} className="shrink-0 text-success" />
            : <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${DOTS[state] || 'bg-line-strong'}`} />}
          {statusText(line, t)}
        </p>
        {unfinished && subjects.slice(0, SUBJECTS_SHOWN).map((subject) => (
          <p key={subject.id} className="mt-0.5 text-muted">{subjectText(subject, t)}</p>
        ))}
        {unfinished && more > 0 && <p className="mt-0.5 text-muted">{t(`and ${more} more subject${more === 1 ? '' : 's'}`, `र थप ${more} विषय`)}</p>}
        {problem && <p role="alert" className="mt-1 text-danger">{problem}</p>}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
        {(state === 'READY' || state === 'PARTLY') && (
          <Button variant="secondary" className="btn-sm" disabled={pending} aria-label={nameFor(t('Check', 'जाँच्नुहोस्'))} onClick={onCheck}>{t('Check', 'जाँच्नुहोस्')}</Button>
        )}
        {waiting && (!hasTeacher
          ? <ScreenLink to={screens.teachers(line, exam)} className="btn btn-secondary btn-sm">{t('Choose teachers', 'शिक्षक छान्नुहोस्')}</ScreenLink>
          : line.reminded
            ? <span className="px-1 text-sm text-muted">{t('Reminded today', 'आज सम्झाइयो')}</span>
            : (
              <Button variant={state === 'PARTLY' ? 'ghost' : 'secondary'} className="btn-sm" disabled={pending} aria-label={nameFor(t('Remind teacher', 'शिक्षकलाई सम्झाउनुहोस्'))} onClick={onRemind}>
                {t('Remind teacher', 'शिक्षकलाई सम्झाउनुहोस्')}
              </Button>
            ))}
        {state === 'MISSING' && (
          <Button variant="ghost" className="btn-sm" disabled={pending} aria-label={nameFor(t('See list', 'सूची हेर्नुहोस्'))} onClick={onCheck}>{t('See list', 'सूची हेर्नुहोस्')}</Button>
        )}
        {state === 'CREDIT_HOURS' && (
          <ScreenLink to={screens.subjects(line)} className="btn btn-secondary btn-sm">{t('Open Subjects', 'विषयहरू खोल्नुहोस्')}</ScreenLink>
        )}
        {line.published > 0 && (
          <>
            <ScreenLink to={screens.published(line)} year={exam.academicYear} className="btn btn-secondary btn-sm" aria-label={nameFor(t('View', 'हेर्नुहोस्'))}>{t('View', 'हेर्नुहोस्')}</ScreenLink>
            <Button variant="ghost" className="btn-sm" disabled={pending} aria-label={nameFor(t('Unpublish', 'अप्रकाशित गर्नुहोस्'))} onClick={onUnpublish}>{t('Unpublish', 'अप्रकाशित गर्नुहोस्')}</Button>
          </>
        )}
      </div>
    </li>
  );
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function statusText(line, t) {
  const { state, total, published, toPublish, missingMarks } = line;
  if (state === 'PUBLISHED') {
    return published < total
      ? t(`Published\u00a0· ${published} of ${total} students`, `प्रकाशित\u00a0· ${total} मध्ये ${published} विद्यार्थी`)
      : t('Published', 'प्रकाशित');
  }
  // Students who joined after the grade was published still need their card.
  const before = published ? t(`${published} published\u00a0· `, `${published} प्रकाशित\u00a0· `) : '';
  if (state === 'READY') {
    return published
      ? `${before}${t(`${toPublish} new student${toPublish === 1 ? '' : 's'} ready`, `${toPublish} नयाँ विद्यार्थी तयार`)}`
      : t(`Ready\u00a0· ${plural(toPublish, 'student')}`, `तयार\u00a0· ${toPublish} विद्यार्थी`);
  }
  if (state === 'MISSING') return `${before}${t(`${plural(missingMarks, 'mark')} missing`, `${missingMarks} अङ्क बाँकी`)}`;
  if (state === 'PARTLY') return `${before}${t(`${plural(missingMarks, 'mark')} not finished`, `${missingMarks} अङ्क अधुरो`)}`;
  if (state === 'NOT_STARTED') return t('No marks yet', 'अझै अङ्क छैन');
  const names = line.needsCreditHours.map((subject) => t(subject.titleEn, subject.titleNe) || subject.titleEn).join(', ');
  return `${before}${t(`Credit hours missing: ${names}`, `क्रेडिट घण्टा बाँकी: ${names}`)}`;
}

/** "Mathematics (Sita Sharma): Hari, Gita and 3 more" */
function subjectText({ titleEn, titleNe, missing, students, teachers }, t) {
  const teacher = teachers.map(({ name }) => name).join(', ') || t('no teacher yet', 'शिक्षक छैन');
  const more = missing - students.length;
  return `${t(titleEn, titleNe) || titleEn} (${teacher}): ${students.join(', ')}${more > 0 ? t(` and ${more} more`, ` र थप ${more}`) : ''}`;
}
