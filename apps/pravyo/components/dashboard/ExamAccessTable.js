"use client";

/** The exams a teacher may enter marks for: a grid on a computer, one box per exam under each subject on a phone. */
export default function ExamAccessTable({ exams, rows, granted, onToggle }) {
  return (
    <div className="overflow-x-auto rounded-control border border-line">
      <table className="phone-rows w-full text-left text-sm">
        <thead className="bg-surface-2 text-xs text-muted">
          <tr>
            <th className="px-3 py-2">Subject</th>
            {exams.map((exam) => <th key={exam.id} className="px-3 py-2 text-center">{exam.name}</th>)}
          </tr>
        </thead>
        <tbody className="divide-line">
          {rows.map((row) => (
            <tr key={`${row.grade}-${row.subject}`}>
              <td data-cell="main" className="px-3 py-2 font-semibold text-ink">
                {row.grade}&nbsp;· {row.title}
                {!row.teaches && <span className="block text-xs font-normal text-muted">Not in their responsibilities</span>}
              </td>
              {exams.map((exam) => {
                const key = `${exam.id}|${row.grade}|${row.subject}`;
                if (exam.grade && exam.grade !== row.grade) return <td key={exam.id} className="px-3 py-2 text-center text-muted max-md:hidden">—</td>;
                return (
                  <td key={exam.id} data-label={exam.name} className="px-3 py-2 text-center">
                    <label className="inline-flex min-h-8 items-center">
                      <input type="checkbox" className="h-5 w-5" checked={granted.has(key)} onChange={() => onToggle(key)} aria-label={`${exam.name}: ${row.grade} ${row.title}`} />
                    </label>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
