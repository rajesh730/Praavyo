'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCheck as FaCheckAll } from 'lucide-react';
import { emptyAttendance, normalizeAttendance } from '@pravyo/core/casSupplementary';
import { parseActivityMark } from '@pravyo/core/internalActivities';
import useIsPhone from '@pravyo/ui/useIsPhone';
import { useCasMutation } from '../../lib/client/useCas.js';
import PhoneMarkList from '../internal-exam/PhoneMarkList.js';
import SaveBar from '../ui/SaveBar.js';
import { Alert, Button, Card, EmptyState, Input, TableWrap, Td, Th } from '../ui/Kit.js';

/**
 * Attendance or extra activities for one internal exam: working days once for
 * the class, then each student's present days; or each student's mark in each
 * activity. A register on a computer; on a phone one line for each student,
 * one activity at a time. Saves the visible students together.
 *
 * `table` comes from GET /api/cas/internal-exams/records and is replaced by
 * the table the save returns.
 */

function parseCount(value) {
  if (value === '' || value == null) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

function makeDraft(table) {
  return Object.fromEntries(
    (table?.students || []).map((row) => [
      row.student.id,
      {
        revision: row.revision ?? 0,
        attendance: normalizeAttendance(row.attendance),
        // Typed text per activity id: a mark, or old text such as "A".
        activities: Object.fromEntries(
          Object.entries(row.activityMarks || {}).map(([id, value]) => [id, value == null ? '' : String(value)]),
        ),
      },
    ]),
  );
}

/**
 * Until the exam is published every saved figure stays editable; publishing
 * locks the rows (`row.locked`), unpublishing reopens them.
 */
export default function StudentRecordsTable({ mode, table, onSaved, t }) {
  const { run, pending, error, success, setError, setSuccess } = useCasMutation();
  const [draft, setDraft] = useState(() => makeDraft(table));
  const [classWorkingDays, setClassWorkingDays] = useState(() => commonWorkingDays(table));
  const [chosenActivity, setChosenActivity] = useState('');
  const isPhone = useIsPhone();
  const rows = table.students || [];
  // The school's own activities, each with its full marks (Manage Exams → Extra Activities).
  const activities = table.activities || [];
  const canEdit = table.canRecord && !pending;
  const editableRows = rows.filter((row) => !row.locked);
  const original = useMemo(() => makeDraft(table), [table]);
  const workingDays = parseCount(classWorkingDays);

  /**
   * What is saved for a student. On the attendance tab working days come from
   * the one class figure and absent days are worked out; a student with no
   * present days typed has no attendance yet.
   */
  function submittedAttendance(studentId) {
    const attendance = normalizeAttendance(draft[studentId]?.attendance);
    if (mode !== 'attendance') return attendance;
    if (attendance.presentDays == null) return emptyAttendance();
    return normalizeAttendance({ workingDays, presentDays: attendance.presentDays });
  }

  const changedCount = rows.filter((row) => {
    const before = original[row.student.id];
    const after = draft[row.student.id];
    if (!before || !after) return false;
    return (
      JSON.stringify(normalizeAttendance(before.attendance)) !== JSON.stringify(submittedAttendance(row.student.id)) ||
      activities.some((field) =>
        String(before.activities?.[field.id] || '').trim() !== String(after.activities?.[field.id] || '').trim())
    );
  }).length;

  /** Activity cells that are not a mark within full marks (old text such as "A" included). */
  const activityText = (studentId, activityId) => draft[studentId]?.activities?.[activityId] || '';
  const activityChanged = (studentId, activityId) =>
    activityText(studentId, activityId).trim() !== String(original[studentId]?.activities?.[activityId] || '').trim();
  const activityInvalid = (studentId, field) =>
    activityChanged(studentId, field.id) && parseActivityMark(activityText(studentId, field.id), field.fullMarks) === undefined;
  const invalidActivities = mode !== 'attendance' && rows.some((row) => activities.some((field) => activityInvalid(row.student.id, field)));

  // Typed figures are easy to lose by leaving the page before saving.
  useEffect(() => {
    if (!changedCount) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changedCount]);

  function setPresentDays(studentId, presentDays) {
    setDraft((current) => {
      const currentRow = current[studentId] || {};
      return {
        ...current,
        [studentId]: {
          ...currentRow,
          attendance: { ...(currentRow.attendance || {}), presentDays },
        },
      };
    });
    setError('');
    setSuccess('');
  }

  function changeWorkingDays(value) {
    setClassWorkingDays(value);
    setError('');
    setSuccess('');
  }

  /** Fill present days for students still blank, so only absences need typing. */
  function markAllPresent() {
    if (workingDays == null) return;
    setDraft((current) => {
      const next = { ...current };
      for (const row of editableRows) {
        const currentRow = next[row.student.id] || {};
        if (normalizeAttendance(currentRow.attendance).presentDays != null) continue;
        next[row.student.id] = {
          ...currentRow,
          attendance: { ...(currentRow.attendance || {}), presentDays: workingDays },
        };
      }
      return next;
    });
    setError('');
    setSuccess('');
  }

  /** A keystroke in an activity cell; refused when it is not a mark within full marks. */
  function updateActivity(studentId, field, text) {
    const value = text.trim();
    if (value && !/^\d{0,3}(\.\d{0,2})?$/.test(value)) {
      setError(t(`${field.name}: type a mark (a number).`, `${field.name}: अङ्क लेख्नुहोस्।`));
      return;
    }
    if (value && Number(value) > field.fullMarks) {
      setError(t(`${field.name}: the mark can't be more than ${field.fullMarks}.`, `${field.name}: अङ्क ${field.fullMarks} भन्दा बढी हुन सक्दैन।`));
      return;
    }
    setDraft((current) => {
      const currentRow = current[studentId] || {};
      return {
        ...current,
        [studentId]: {
          ...currentRow,
          activities: { ...(currentRow.activities || {}), [field.id]: value },
        },
      };
    });
    setError('');
    setSuccess('');
  }

  /** The marks a row sends: only the cells changed, as a number or null (cleared). */
  function submittedActivities(studentId) {
    const before = original[studentId]?.activities || {};
    const after = draft[studentId]?.activities || {};
    const marks = {};
    for (const field of activities) {
      if (String(after[field.id] || '').trim() === String(before[field.id] || '').trim()) continue;
      const parsed = parseActivityMark(after[field.id], field.fullMarks);
      if (parsed !== undefined) marks[field.id] = parsed;
    }
    return marks;
  }

  const typedPresentDays = mode === 'attendance' &&
    rows.some((row) => normalizeAttendance(draft[row.student.id]?.attendance).presentDays != null);
  const missingWorkingDays = typedPresentDays && workingDays == null;
  const hasInvalidAttendance = mode === 'attendance' && workingDays != null &&
    rows.some((row) => {
      const presentDays = normalizeAttendance(draft[row.student.id]?.attendance).presentDays;
      return presentDays != null && presentDays > workingDays;
    });

  /** Enter goes to the same box of the next student who can be filled in. */
  function goToNext(event, rowIndex, boxId) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    for (const row of rows.slice(rowIndex + 1)) {
      const box = document.getElementById(boxId(row.student.id));
      if (box) { box.focus(); box.select(); return; }
    }
  }

  const blocked = (invalidActivities && t('Correct the marks in red first.', 'पहिले रातो अङ्क सच्याउनुहोस्।'))
    || (missingWorkingDays && t('Enter the working days first.', 'पहिले कार्य दिन राख्नुहोस्।'))
    || (hasInvalidAttendance && t("Present days can't be more than the working days.", 'उपस्थित दिन कार्य दिनभन्दा बढी हुन सक्दैन।'))
    || '';

  async function save(event) {
    event.preventDefault();
    if (!canEdit || blocked) return;
    const result = await run(
      '/api/cas/internal-exams/records',
      {
        method: 'POST',
        body: {
          exam: table.exam.id,
          section: table.section || undefined,
          rows: rows.map((row) => {
            const rowDraft = draft[row.student.id] || {};
            return {
              student: row.student.id,
              revision: rowDraft.revision ?? row.revision ?? 0,
              attendance: submittedAttendance(row.student.id),
              activityMarks: submittedActivities(row.student.id),
            };
          }),
        },
      },
      {
        successMessage:
          mode === 'attendance'
            ? t('Attendance saved', 'हाजिरी सुरक्षित भयो')
            : t('Extra activities saved', 'अतिरिक्त क्रियाकलाप सुरक्षित भयो'),
      },
    );
    if (result.ok) {
      onSaved(result.data.table);
      setDraft(makeDraft(result.data.table));
    }
  }

  const canSave = table.canRecord && editableRows.length > 0;
  const saveBar = canSave && (
    <SaveBar changes={changedCount} saved={Boolean(success)} problem={error || blocked} blocked={Boolean(blocked)} pending={pending} label={t('Save', 'सुरक्षित गर्नुहोस्')} t={t} />
  );
  const presentDaysOf = (studentId) => normalizeAttendance(draft[studentId]?.attendance).presentDays;
  const list = {
    rows,
    readOnly: (row) => !table.canRecord || row.locked,
    // While saving, the boxes wait.
    waiting: pending,
    onKeyDown: goToNext,
    t,
  };

  const locked = rows.some((row) => row.locked) && (
    <Alert tone="info">
      {t('Locked: these results are published. Unpublish the grade to change them.', 'लक: नतिजा प्रकाशित छ। परिवर्तन गर्न कक्षाको नतिजा अप्रकाशित गर्नुहोस्।')}
    </Alert>
  );
  if (mode !== 'attendance' && !activities.length) {
    return (
      <Card>
        <EmptyState title={t('No extra activities yet', 'अतिरिक्त क्रियाकलाप छैन')} description={t('Add them in Manage Exams → Extra Activities.', 'परीक्षा व्यवस्थापन → अतिरिक्त क्रियाकलापमा थप्नुहोस्।')} />
      </Card>
    );
  }

  const workingDaysBox = mode === 'attendance' && canSave && (
    <div className="flex items-end gap-3">
      <label className="block">
        <span className="label">{t('Working days', 'कार्य दिन')}</span>
        <DayBox value={classWorkingDays} disabled={pending} onChange={changeWorkingDays} className="!w-24" />
      </label>
      {editableRows.some((row) => presentDaysOf(row.student.id) == null) && (
        <Button variant="secondary" disabled={!canEdit || workingDays == null} onClick={markAllPresent}>
          <FaCheckAll aria-hidden />
          {t('Mark all present', 'सबै उपस्थित')}
        </Button>
      )}
    </div>
  );

  if (isPhone) {
    const activity = activities.find((field) => field.id === chosenActivity) || activities[0];
    return (
      <form onSubmit={save}>
        {locked}
        {workingDaysBox && <div className="card mb-3 p-3.5">{workingDaysBox}</div>}
        {mode === 'attendance' ? (
          <AttendanceList {...list} attendanceOf={submittedAttendance} presentDaysOf={presentDaysOf} workingDays={workingDays} onChange={(studentId, value) => setPresentDays(studentId, parseCount(value))} />
        ) : (
          <PhoneMarkList
            t={t}
            pickLabel={t('Activity', 'क्रियाकलाप')}
            subjects={activities.map((field) => ({ id: field.id, titleEn: field.name, titleNe: field.name }))}
            subject={{ id: activity.id, titleEn: activity.name, titleNe: activity.name }}
            onSubject={setChosenActivity}
            columns={[{ key: 'mark', label: activity.name, fullMarks: activity.fullMarks }]}
            rows={rows.map((row) => ({
              student: { ...row.student, takes: [activity.id] },
              locked: list.readOnly(row),
              invalid: new Set(activityInvalid(row.student.id, activity) ? [`${activity.id}:mark`] : []),
            }))}
            readOnly={!canSave}
            cellText={(studentId, activityId) => activityText(studentId, activityId)}
            isDirty={(studentId, activityId) => activityChanged(studentId, activityId)}
            onType={(student, _, column, text) => updateActivity(student.id, activity, text)}
            onKeyDown={(event, rowIndex, activityId) => goToNext(event, rowIndex, (studentId) => markBoxId(studentId, activityId))}
            ngHere={false}
          />
        )}
        {saveBar}
      </form>
    );
  }

  return (
    <form onSubmit={save}>
      <Card>
        {locked}
        {canSave && (
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            {workingDaysBox}
            <div className="ml-auto">{saveBar}</div>
          </div>
        )}
        {mode === 'attendance' ? (
          <AttendanceTable {...list} attendanceOf={submittedAttendance} presentDaysOf={presentDaysOf} onChange={(studentId, value) => setPresentDays(studentId, parseCount(value))} />
        ) : (
          <ActivitiesTable {...list} activities={activities} textOf={activityText} invalid={activityInvalid} onChange={updateActivity} />
        )}
      </Card>
    </form>
  );
}

/** The working days most students already have, to start the class figure. */
function commonWorkingDays(table) {
  const counts = new Map();
  for (const row of table?.students || []) {
    const value = normalizeAttendance(row.attendance).workingDays;
    if (value != null) counts.set(value, (counts.get(value) || 0) + 1);
  }
  const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  return best == null ? '' : String(best);
}

const presentBoxId = (studentId) => `present-${studentId}`;
const markBoxId = (studentId, activityId) => `mark-${studentId}-${activityId}-mark`;

/** A box for a number of days: digits only, at most three. */
function DayBox({ value, onChange, className = '', ...rest }) {
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      maxLength={3}
      value={value ?? ''}
      onFocus={(event) => event.target.select()}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
      className={`!h-12 !px-1 text-center !text-lg font-semibold tabular-nums ${className}`}
      {...rest}
    />
  );
}

/** On a phone: one line for each student, what follows from the days under the name. */
function AttendanceList({ rows, attendanceOf, presentDaysOf, workingDays, readOnly, waiting, onChange, onKeyDown, t }) {
  return (
    <section className="card overflow-hidden p-0">
      <header className="flex items-baseline justify-between gap-3 border-b border-line px-3.5 py-3">
        <h2 className="text-base">{t('Present days', 'उपस्थित दिन')}</h2>
        {workingDays != null && <p className="shrink-0 text-sm text-muted">{t(`Out of ${workingDays}`, `${workingDays} मध्ये`)}</p>}
      </header>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {rows.map((row, index) => {
          const { student } = row;
          const present = presentDaysOf(student.id);
          const tooMany = workingDays != null && present > workingDays;
          return (
            <li key={student.id} className="flex items-center gap-2.5 px-3.5 py-2.5">
              <span className="w-7 shrink-0 text-sm tabular-nums text-muted">{student.rollNumber || '—'}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-snug text-ink">{student.name}</span>
                <AttendanceNote attendance={attendanceOf(student.id)} tooMany={tooMany} t={t} />
              </span>
              {readOnly(row)
                ? <span className="grid h-12 min-w-16 place-items-center text-lg font-semibold tabular-nums text-ink">{present ?? '—'}</span>
                : (
                  <DayBox
                    id={presentBoxId(student.id)}
                    value={present}
                    disabled={waiting}
                    enterKeyHint="next"
                    aria-label={t(`${student.name}, present days`, `${student.name}, उपस्थित दिन`)}
                    aria-invalid={tooMany}
                    onChange={(value) => onChange(student.id, value)}
                    onKeyDown={(event) => onKeyDown(event, index, presentBoxId)}
                    className={`!w-20 ${tooMany ? '!border-danger !bg-danger-soft' : ''}`}
                  />
                )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "2 absent · 98%", or nothing before the days are known. */
function AttendanceNote({ attendance, tooMany, t }) {
  if (tooMany) return <span className="block text-xs text-danger">{t('More than the working days', 'कार्य दिनभन्दा बढी')}</span>;
  if (!attendance.workingDays || attendance.presentDays == null) return null;
  return (
    <span className="block text-xs text-muted">
      {attendance.absentDays > 0 && `${t(`${attendance.absentDays} absent`, `${attendance.absentDays} अनुपस्थित`)}\u00a0· `}
      <AttendancePercent attendance={attendance} />
    </span>
  );
}

function AttendanceTable({ rows, attendanceOf, presentDaysOf, readOnly, waiting, onChange, onKeyDown, t }) {
  return (
    <TableWrap minWidth="36rem">
      <thead>
        <tr>
          <Th>{t('Student', 'विद्यार्थी')}</Th>
          <Th className="text-center">{t('Present days', 'उपस्थित दिन')}</Th>
          <Th className="text-center">{t('Absent days', 'अनुपस्थित दिन')}</Th>
          <Th className="text-center">{t('Attendance', 'हाजिरी')}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const attendance = attendanceOf(row.student.id);
          const present = presentDaysOf(row.student.id);
          return (
            <tr key={row.student.id}>
              <Td><StudentName row={row} t={t} /></Td>
              <Td className="text-center tabular-nums">
                {readOnly(row) ? present ?? '—' : (
                  <DayBox
                    id={presentBoxId(row.student.id)}
                    value={present}
                    disabled={waiting}
                    aria-label={t(`${row.student.name}, present days`, `${row.student.name}, उपस्थित दिन`)}
                    onChange={(value) => onChange(row.student.id, value)}
                    onKeyDown={(event) => onKeyDown(event, index, presentBoxId)}
                    className="!h-10 !w-24 !text-base"
                  />
                )}
              </Td>
              <Td className="text-center font-semibold tabular-nums text-ink">{attendance.absentDays ?? <span className="font-normal text-muted">—</span>}</Td>
              <Td className="text-center"><AttendancePercent attendance={attendance} /></Td>
            </tr>
          );
        })}
      </tbody>
    </TableWrap>
  );
}

function AttendancePercent({ attendance }) {
  const { workingDays, presentDays } = attendance;
  if (!workingDays || presentDays == null) return <span className="text-muted">—</span>;
  if (presentDays > workingDays) return <span className="font-semibold text-danger">!</span>;
  const percent = Math.round((presentDays / workingDays) * 100);
  const tone = percent >= 90 ? 'text-success' : percent >= 75 ? 'text-ink' : 'text-danger';
  return <span className={`font-semibold tabular-nums ${tone}`}>{percent}%</span>;
}

function ActivitiesTable({ rows, activities, textOf, invalid, readOnly, waiting, onChange, onKeyDown, t }) {
  return (
    <TableWrap minWidth={`${Math.max(36, 12 + activities.length * 8.5)}rem`}>
      <thead>
        <tr>
          <Th>{t('Student', 'विद्यार्थी')}</Th>
          {activities.map((field) => (
            <Th key={field.id} className="text-center">
              <span className="block">{field.name}</span>
              {/* Full marks under each activity, so every mark reads "out of". */}
              <span className="block font-normal normal-case text-muted">/ {field.fullMarks}</span>
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.student.id}>
            <Td><StudentName row={row} t={t} /></Td>
            {activities.map((field) => (
              <Td key={field.id} className="text-center tabular-nums">
                {readOnly(row) ? textOf(row.student.id, field.id) || '—' : (
                  <Input
                    id={markBoxId(row.student.id, field.id)}
                    value={textOf(row.student.id, field.id)}
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={t(`${row.student.name}, ${field.name} out of ${field.fullMarks}`, `${row.student.name}, ${field.name}, पूर्णाङ्क ${field.fullMarks}`)}
                    aria-invalid={invalid(row.student.id, field)}
                    disabled={waiting}
                    className={`mx-auto max-w-[6rem] text-center ${invalid(row.student.id, field) ? '!border-danger !bg-danger-soft' : ''}`}
                    onChange={(event) => onChange(row.student.id, field, event.target.value)}
                    onKeyDown={(event) => onKeyDown(event, index, (studentId) => markBoxId(studentId, field.id))}
                  />
                )}
              </Td>
            ))}
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function StudentName({ row, t }) {
  const { name, rollNumber, section } = row.student;
  const place = [rollNumber && t(`Roll ${rollNumber}`, `रोल ${rollNumber}`), section && t(`Section ${section}`, `सेक्सन ${section}`)].filter(Boolean).join('\u00a0· ');
  return (
    <span className="block min-w-[10rem]">
      <span className="block font-semibold text-ink">{name}</span>
      {place && <span className="block text-xs text-muted">{place}</span>}
    </span>
  );
}
