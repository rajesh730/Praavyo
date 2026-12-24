import AssessmentPage from '@pravyo/cas/components/assessment/AssessmentPage';
import OpenAt from '@pravyo/ui/openAt';

export const dynamic = 'force-dynamic';

/**
 * CAS mark entry for the grades and subjects the school assigned this teacher.
 * A "Marks to enter" alert opens it on ?grade&exam&subject (lib/exams/marksReminder.js).
 */
export default async function Page({ searchParams }) {
  const { grade, exam = '', subject = '' } = await searchParams;
  const choices = grade ? {
    'cas-assessment:grade': grade,
    'cas-assessment:exam': exam,
    'cas-assessment:subject': subject,
    'cas-assessment:student': '',
    'cas-assessment:theme': '',
  } : {};
  return <OpenAt key={JSON.stringify(choices)} choices={choices}><AssessmentPage /></OpenAt>;
}
