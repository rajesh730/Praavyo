import InternalMarkEntryPage from '@pravyo/cas/components/internal-exam/InternalMarkEntryPage';
import OpenAt from '@pravyo/ui/openAt';

export const dynamic = 'force-dynamic';

/**
 * Internal exam marks: this teacher's own subjects' columns.
 * A "Marks to enter" alert opens it on ?grade&exam (lib/exams/marksReminder.js).
 */
export default async function Page({ searchParams }) {
  const { grade, exam = '' } = await searchParams;
  const choices = grade ? { 'internal-exam:grade': grade, 'internal-exam:exam': exam, 'internal-exam:section': '' } : {};
  return <OpenAt key={JSON.stringify(choices)} choices={choices}><InternalMarkEntryPage /></OpenAt>;
}
