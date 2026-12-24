'use client';

import { useCas } from '../layout/CasLayout.js';
import { PUBLISH_KINDS } from '../../lib/client/publishGrades.js';
import ScreenLink from '../navigation/ScreenLink.js';
import { Alert } from '../ui/Kit.js';

/**
 * Above marks that are locked because the result is published: the school goes
 * to the published card to correct it (`student` narrows it to one card), and a
 * teacher is told who can.
 */
export default function LockedMarks({ kind, grade, exam, student }) {
  const { t, api, academicYear } = useCas();
  return (
    <Alert tone="info">
      {t('This result is published, so the marks are locked.', 'यो नतिजा प्रकाशित भइसकेकाले अङ्क लक छन्।')}{' '}
      {api.audience === 'teacher'
        ? t("Your school can correct one student's card.", 'विद्यालयले एक विद्यार्थीको नतिजा पत्र सच्याउन सक्छ।')
        : (
          <ScreenLink to={PUBLISH_KINDS[kind].screens.published({ grade, exam }, student)} year={academicYear?.id} className="font-semibold text-brand underline">
            {t("Correct one student's card", 'एक विद्यार्थीको नतिजा पत्र सच्याउनुहोस्')}
          </ScreenLink>
        )}
    </Alert>
  );
}
