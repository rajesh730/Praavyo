import Link from 'next/link';
import { Alert } from '../ui/Kit.js';

/** Subjects whose credit hours block the GPA, with the way to fix them. */
export default function CreditHoursNotice({ subjects, t }) {
  if (!subjects.length) return null;
  const names = subjects.map((subject) => t(subject.titleEn, subject.titleNe) || subject.titleEn).join(', ');
  return (
    <Alert tone="warning">
      {t(
        `No credit hours yet: ${names}. Add them in Subjects, or choose "Not counted in GPA" there.`,
        `क्रेडिट घण्टा छैन: ${names}। विषयहरूमा भर्नुहोस्, वा "GPA मा नगनिने" छान्नुहोस्।`,
      )}{' '}
      <Link href="/school/dashboard?tab=subjects" className="font-semibold text-brand underline">{t('Open Subjects', 'विषयहरू खोल्नुहोस्')}</Link>
    </Alert>
  );
}
