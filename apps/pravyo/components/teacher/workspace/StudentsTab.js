'use client';

import { useState } from 'react';
import { Download, Users } from 'lucide-react';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import useShowMore from '@pravyo/ui/showMore';
import EmptyState from '@/components/shared/EmptyState';
import ListSearch from '@/components/shared/ListSearch';
import { plural } from '@/lib/shared/plural';
import { gradeSummaries } from './shared';
import { downloadCsv, Initials } from './ui';

// Fewer than this are found faster by looking than by searching.
const FEW = 8;

const roleOf = (entry) => [entry.classTeacher && 'Class teacher', entry.subjects.join(', ')].filter(Boolean).join('\u00a0· ');

/** Active students in the grades this teacher is assigned to, their own class first. */
export default function StudentsTab({ workspace }) {
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useRememberedState('teacher-workspace:student-grade', '');
  const [section, setSection] = useRememberedState('teacher-workspace:student-section', '');

  const all = workspace.students;
  const entries = gradeSummaries(workspace).filter((entry) => entry.students > 0).sort((a, b) => Number(b.classTeacher) - Number(a.classTeacher));
  const activeGrade = entries.some((entry) => entry.grade === grade) ? grade : '';
  const inGrade = all.filter((row) => !activeGrade || row.grade === activeGrade);
  const sections = [...new Set(inGrade.map((row) => row.section).filter(Boolean))].sort();
  const activeSection = sections.includes(section) ? section : '';
  const needle = query.trim().toLowerCase();
  const students = inGrade.filter((row) => (!activeSection || row.section === activeSection)
    && (!needle || row.name.toLowerCase().includes(needle) || String(row.rollNumber).toLowerCase() === needle));
  const groups = entries.map((entry) => ({ ...entry, rows: students.filter((row) => row.grade === entry.grade) })).filter(({ rows }) => rows.length);

  if (all.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={Users} title="No students yet" description="They appear here once your school gives you a grade with students." />
      </div>
    );
  }

  const exportCsv = () => downloadCsv(
    `My students${activeGrade && ` - ${activeGrade}`}.csv`,
    ['Roll Number', 'Name', 'Grade', 'Section', 'My role'],
    groups.flatMap((entry) => entry.rows.map((row) => [row.rollNumber, row.name, row.grade, row.section, roleOf(entry)])),
  );

  return (
    <div className="space-y-4">
      {all.length > FEW && (
        <ListSearch
          label="Search name or roll number" search={query} onSearch={setQuery}
          onClear={() => { setQuery(''); setGrade(''); setSection(''); }}
          selects={[
            { name: 'All my grades', value: activeGrade, onChange: (value) => { setGrade(value); setSection(''); }, options: entries.map((entry) => [entry.grade, entry.grade]).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })) },
            { name: 'All sections', value: activeSection, onChange: setSection, options: sections.map((name) => [name, `Section ${name}`]) },
          ]}
        />
      )}

      {groups.length === 0
        ? <p className="card p-4 text-sm text-muted">No student matches. Try another name or roll number.</p>
        : groups.map((entry) => <GradeStudents key={`${entry.grade}|${needle}|${activeSection}`} entry={entry} />)}

      {groups.length > 0 && (
        <button type="button" onClick={exportCsv} className="btn btn-ghost btn-sm"><Download aria-hidden /> Export CSV</button>
      )}
    </div>
  );
}

/** One grade: what the teacher is to it, once, then its students. */
function GradeStudents({ entry }) {
  const [shown, more] = useShowMore(entry.rows, 20);
  const role = roleOf(entry);
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="min-w-0">{entry.grade}{role && <span className="block text-sm font-normal text-muted">{role}</span>}</h2>
        <span className="shrink-0 text-sm text-muted">{plural(entry.rows.length, 'student')}</span>
      </div>
      <ul className="list m-0 list-none divide-y divide-line p-0">
        {shown.map((student) => (
          <li key={student.id} className="list-row">
            <Initials name={student.name} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{student.name}</span>
              <span className="block text-xs text-muted">{[student.rollNumber && `Roll ${student.rollNumber}`, student.section && `Section ${student.section}`].filter(Boolean).join('\u00a0· ')}</span>
            </span>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}
