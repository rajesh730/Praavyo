'use client';

import { useEffect, useState } from 'react';
import { askConfirm } from '@pravyo/ui/dialogs';
import OptionsMenu from '@pravyo/ui/optionsMenu';
import useIsPhone from '@pravyo/ui/useIsPhone';
import { ChevronDown, Pen as FaPen, Plus as FaPlus, Save as FaSave, Trash2 as FaTrash } from 'lucide-react';
import { Alert, Button, Field, Input } from '../ui/Kit.js';
import { useCas } from '../layout/CasLayout.js';
import {
  AssessmentAreaCell, BookColgroup, BookHead, ToolsCell, bookEntries, bookLanguage, joinEntries, rowTools,
} from '../book/BookTableParts.js';

const TEXT_FIELDS = ['titleEn', 'titleNe'];

/** A row's assessment areas and tools: each a list of English/Nepali entries. */
const LISTS = {
  aspects: ['assessmentAspect', 'assessmentAspectNe'],
  tools: ['assessmentTool', 'assessmentToolNe'],
};
const blankEntry = () => ({ en: '', ne: '' });
const withBlank = (entries) => (entries.length ? entries : [blankEntry()]);

let nextRowKey = 0;
const blankRow = () => ({
  key: `new-${(nextRowKey += 1)}`,
  ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, ''])),
  aspects: [blankEntry()],
  tools: [blankEntry()],
  scored: false,
});

/** The row's list fields as the server stores them. */
function listFields(row) {
  const fields = {};
  for (const [list, [enField, neField]] of Object.entries(LISTS)) {
    const { en, ne } = joinEntries(row[list]);
    fields[enField] = en;
    fields[neField] = ne;
  }
  return fields;
}

function makeDraft(theme, rows) {
  return {
    titleEn: theme.titleEn || '',
    titleNe: theme.titleNe || '',
    workingHours: theme.workingHours == null ? '' : String(theme.workingHours),
    rows: rows.map((row) => ({
      key: row.id,
      id: row.id,
      ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, row[field] || ''])),
      aspects: withBlank(bookEntries(row.assessmentAspect, row.assessmentAspectNe)),
      tools: withBlank(bookEntries(row.assessmentTool, row.assessmentToolNe)),
      // Kept so the read-only view of a frozen row can show the book material.
      descriptors: row.descriptors || [],
      indicators: row.indicators || [],
      scored: Boolean(row.scored),
    })),
  };
}

const hasText = (row) =>
  TEXT_FIELDS.some((field) => row[field].trim()) ||
  Object.values(listFields(row)).some(Boolean);

/** What a save would send: an added row nobody typed into does not count. */
const savedShape = (draft) =>
  JSON.stringify({
    ...draft,
    rows: draft.rows
      .filter((row) => row.id || hasText(row))
      .map(({ aspects, tools, ...row }) => ({ ...row, ...listFields({ aspects, tools }) })),
  });

/**
 * One theme on the Curriculum screen: a closed row until it is opened.
 *
 * Opened on a computer it is the assessment book itself, identical to the one
 * a teacher fills in; on a phone the same rows stand under each other. While
 * editing, every cell the school owns is open (name, hours, rows added,
 * reworded or deleted) and nothing is written until "Save changes", which
 * commits the whole theme at once.
 */
export default function CurriculumThemeTable({
  subject,
  theme,
  rows,
  canEdit,
  pending,
  t,
  startEditing = false,
  onSave,
  onDeleteTheme,
}) {
  const isPhone = useIsPhone();
  const { lang, label, number, pick } = bookLanguage(useCas().lang);
  const [editing, setEditing] = useState(() => canEdit && startEditing);
  const [draft, setDraft] = useState(() => {
    const initial = makeDraft(theme, rows);
    if (startEditing && initial.rows.length === 0) initial.rows.push(blankRow());
    return initial;
  });
  const [open, setOpen] = useState(startEditing);
  // The row whose box takes the cursor: the first one of a theme just added.
  const [focusKey, setFocusKey] = useState(() => (startEditing ? draft.rows[0]?.key : null));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const dirty = editing && savedShape(draft) !== savedShape(makeDraft(theme, rows));
  const shownRows = editing ? draft.rows : rows;
  const facts = [
    rows.length
      ? t(`${rows.length} outcome${rows.length === 1 ? '' : 's'}`, `${number(rows.length)} उपलब्धि`)
      : t('No outcomes yet', 'सिकाइ उपलब्धि छैन'),
    theme.workingHours != null && t(`${theme.workingHours} working hours`, `${number(theme.workingHours)} कार्य घण्टा`),
  ].filter(Boolean).join('\u00a0· ');
  const columns = editing ? 9 : 8;
  const themeTitle = pick(theme.titleEn, theme.titleNe);

  useEffect(() => {
    if (!dirty) return undefined;
    const protectDraft = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', protectDraft);
    return () => window.removeEventListener('beforeunload', protectDraft);
  }, [dirty]);

  function startEdit() {
    const next = makeDraft(theme, rows);
    if (next.rows.length === 0) next.rows.push(blankRow());
    setDraft(next);
    setFocusKey(rows.length ? null : next.rows[0].key);
    setError('');
    setNotice('');
    setOpen(true);
    setEditing(true);
  }

  async function cancel() {
    if (dirty && !(await askConfirm({
      title: t('Discard your unsaved changes?', 'सुरक्षित नगरिएका परिवर्तन हटाउने?'),
      confirmLabel: t('Discard', 'हटाउनुहोस्'),
      cancelLabel: t('Keep editing', 'सम्पादन जारी राख्नुहोस्'),
      tone: 'warning',
    }))) return;
    setEditing(false);
    setError('');
  }

  function patchRow(key, patch) {
    setDraft({
      ...draft,
      rows: draft.rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    });
  }

  function addRow() {
    const row = blankRow();
    setDraft({ ...draft, rows: [...draft.rows, row] });
    setFocusKey(row.key);
  }

  function patchEntry(row, list, index, patch) {
    patchRow(row.key, {
      [list]: row[list].map((entry, at) => (at === index ? { ...entry, ...patch } : entry)),
    });
  }

  function addEntry(row, list) {
    patchRow(row.key, { [list]: [...row[list], blankEntry()] });
  }

  function removeEntry(row, list, index) {
    patchRow(row.key, { [list]: withBlank(row[list].filter((_, at) => at !== index)) });
  }

  function deleteRow(key) {
    setDraft({ ...draft, rows: draft.rows.filter((row) => row.key !== key) });
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    // A row added but never typed into is simply dropped.
    const keptRows = draft.rows.filter((row) => row.id || hasText(row));
    if (!draft.titleEn.trim() && !draft.titleNe.trim()) {
      setError(t('Give the theme a name in English or Nepali.', 'थिमको नाम अङ्ग्रेजी वा नेपालीमा लेख्नुहोस्।'));
      return;
    }
    const missing = keptRows.findIndex((row) => !row.titleEn.trim() && !row.titleNe.trim());
    if (missing >= 0) {
      setError(t(
        `Row ${missing + 1} needs a learning outcome in English or Nepali.`,
        `पङ्क्ति ${missing + 1} मा सिकाइ उपलब्धि लेख्नुहोस्।`,
      ));
      return;
    }
    const removed = rows.filter((row) => !keptRows.some((kept) => kept.id === row.id));
    if (removed.length && !(await askConfirm({
      title: t(`Save and delete ${removed.length} row${removed.length === 1 ? '' : 's'}?`, `${removed.length} पङ्क्ति मेटेर सुरक्षित गर्ने?`),
      message: t('Rows that already have scores are archived instead.', 'अङ्कन भइसकेका पङ्क्ति सङ्ग्रहमा राखिन्छन्।'),
      confirmLabel: t('Save and delete', 'मेटेर सुरक्षित गर्नुहोस्'),
      cancelLabel: t('Cancel', 'रद्द गर्नुहोस्'),
    }))) return;

    const hours = String(draft.workingHours).trim();
    const result = await onSave(theme, {
      titleEn: draft.titleEn.trim(),
      titleNe: draft.titleNe.trim(),
      workingHours: hours === '' ? null : Number(hours),
      rows: keptRows.map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, row[field].trim()])),
        ...listFields(row),
      })),
    });
    if (result.ok) {
      setEditing(false);
      setNotice(t('Changes saved.', 'परिवर्तन सुरक्षित भयो।'));
    } else if (!result.pending) {
      setError(result.error);
    }
  }

  function cell(row, key, props) {
    return (
      <textarea
        className={isPhone ? 'input' : 'input cas-book-input cas-book-field'}
        rows={isPhone ? 2 : 3}
        value={row[key]}
        disabled={pending}
        onChange={(event) => patchRow(row.key, { [key]: event.target.value })}
        {...props}
      />
    );
  }

  /** Assessment areas or tools: as many English/Nepali pairs as the outcome needs. */
  function entryEditor(row, rowIndex, list, { noun, add, placeholderEn, placeholderNe }) {
    const entries = row[list];
    const field = isPhone ? 'input col-start-1' : 'input cas-book-input cas-book-field';
    return (
      <div className={isPhone ? 'space-y-2' : 'cas-book-editor'}>
        {entries.map((entry, index) => {
          const which = t(
            `Row ${rowIndex + 1} ${noun} ${index + 1}`,
            `पङ्क्ति ${rowIndex + 1} ${noun} ${index + 1}`,
          );
          return (
            <div key={index} className={isPhone ? 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1.5' : 'cas-book-entry'}>
              <input
                className={field}
                lang="en"
                maxLength={200}
                value={entry.en}
                disabled={pending}
                placeholder={placeholderEn}
                aria-label={`${which} ${t('in English', '(अङ्ग्रेजी)')}`}
                onChange={(event) => patchEntry(row, list, index, { en: event.target.value.replace(/\n/g, ' ') })}
              />
              <input
                className={field}
                lang="ne"
                maxLength={200}
                value={entry.ne}
                disabled={pending}
                placeholder={placeholderNe}
                aria-label={`${which} ${t('in Nepali', '(नेपाली)')}`}
                onChange={(event) => patchEntry(row, list, index, { ne: event.target.value.replace(/\n/g, ' ') })}
              />
              {(entries.length > 1 || entry.en || entry.ne) && (
                <button
                  type="button"
                  className={isPhone ? 'btn-icon col-start-2 row-span-2 row-start-1 text-muted' : 'cas-book-entry-remove'}
                  disabled={pending}
                  onClick={() => removeEntry(row, list, index)}
                >
                  <FaTrash aria-hidden="true" />
                  <span className="sr-only">{t(`Remove ${which}`, `${which} हटाउनुहोस्`)}</span>
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          className={isPhone ? 'btn btn-soft btn-sm' : 'cas-book-entry-add'}
          disabled={pending || entries.length >= 10}
          onClick={() => addEntry(row, list)}
        >
          <FaPlus aria-hidden="true" /> {add}
        </button>
      </div>
    );
  }

  const outcomeCells = (row, index) => (
    <>
      {cell(row, 'titleEn', {
        lang: 'en',
        maxLength: 1000,
        placeholder: t('Learning outcome in English', 'सिकाइ उपलब्धि (अङ्ग्रेजी)'),
        'aria-label': t(`Row ${index + 1} learning outcome in English`, `पङ्क्ति ${index + 1} सिकाइ उपलब्धि (अङ्ग्रेजी)`),
        autoFocus: row.key === focusKey,
      })}
      {cell(row, 'titleNe', {
        lang: 'ne',
        maxLength: 1000,
        placeholder: t('Learning outcome in Nepali', 'सिकाइ उपलब्धि (नेपाली)'),
        'aria-label': t(`Row ${index + 1} learning outcome in Nepali`, `पङ्क्ति ${index + 1} सिकाइ उपलब्धि (नेपाली)`),
      })}
      {row.scored && (
        <span className={isPhone ? 'block text-xs font-semibold text-warning' : 'cas-book-secondary cas-book-scored'}>
          {t('Has recorded scores', 'अङ्कन भइसकेको')}
        </span>
      )}
    </>
  );
  const areaEditor = (row, index) => entryEditor(row, index, 'aspects', {
    noun: t('area', 'पक्ष'),
    add: t('Add area', 'पक्ष थप्नुहोस्'),
    placeholderEn: t('In English, e.g. Listening', 'अङ्ग्रेजीमा, जस्तै: Listening'),
    placeholderNe: t('In Nepali', 'नेपालीमा, जस्तै: सुनाइ'),
  });
  const toolEditor = (row, index) => entryEditor(row, index, 'tools', {
    noun: t('tool', 'साधन'),
    add: t('Add tool', 'साधन थप्नुहोस्'),
    placeholderEn: t('In English, e.g. Observation', 'अङ्ग्रेजीमा, जस्तै: Observation'),
    placeholderNe: t('In Nepali', 'नेपालीमा, जस्तै: अवलोकन'),
  });
  const deleteLabel = (index) => t(`Delete row ${index + 1}`, `पङ्क्ति ${index + 1} मेट्नुहोस्`);

  const book = () => (
    <div
      className="cas-book-scroll"
      tabIndex={0}
      role="region"
      aria-label={t(
        'Theme learning outcomes; scroll horizontally for all columns',
        'थिमका सिकाइ उपलब्धि; सबै स्तम्भ हेर्न दायाँ-बायाँ सार्नुहोस्',
      )}
    >
      <table className="cas-book-table" lang={lang}>
        <caption className="sr-only">
          {pick(subject.titleEn, subject.titleNe)} — {themeTitle}
        </caption>
        <BookColgroup withActions={editing} />
        <BookHead
          label={label}
          withActions={editing}
          actionsLabel={t('Row actions', 'पङ्क्ति कार्य')}
        />
        <tbody>
          {shownRows.map((row, index) => (
            <tr key={editing ? row.key : row.id} className={editing ? 'cas-book-row-editing' : ''}>
              <td className="cas-book-serial">{number(index + 1)}.</td>
              {editing ? (
                <>
                  <td><div className="cas-book-editor">{outcomeCells(row, index)}</div></td>
                  <td>{areaEditor(row, index)}</td>
                  <td>{toolEditor(row, index)}</td>
                </>
              ) : (
                <>
                  <th scope="row" className="cas-book-outcome">
                    {pick(row.titleEn, row.titleNe)}
                  </th>
                  <td>
                    <AssessmentAreaCell row={row} label={label} number={number} pick={pick} />
                  </td>
                  <td><ToolsCell row={row} pick={pick} /></td>
                </>
              )}
              <ScoreCells />
              {editing && (
                <td>
                  <div className="cas-book-row-actions">
                    <button type="button" disabled={pending} onClick={() => deleteRow(row.key)}>
                      <FaTrash aria-hidden="true" />
                      <span className="sr-only">{deleteLabel(index)}</span>
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>
              {label('Total learning outcomes', 'जम्मा सिकाइ उपलब्धि सङ्ख्या')} ={' '}
              {number(shownRows.length)} ({label('theme full marks', 'थिमगत पूर्णाङ्क')} ={' '}
              {number(shownRows.length)} × {number(4)} = {number(shownRows.length * 4)})
            </td>
            <th colSpan={4} scope="row">{label('Total obtained', 'जम्मा प्राप्ताङ्क')}</th>
            <td className="cas-book-total">—</td>
            {columns > 8 && <td colSpan={columns - 8} />}
          </tr>
        </tfoot>
      </table>
    </div>
  );

  if (editing) {
    return (
      <form className="min-w-0 bg-brand-soft p-3 sm:p-4" onSubmit={save}>
        <div className="grid gap-x-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,9rem)]">
          <Field label={`${label('Theme', 'थिम')} ${number(theme.sequence || 1)}\u00a0· ${t('Name', 'नाम')}`} required>
            <Input
              value={draft.titleEn}
              maxLength={200}
              disabled={pending}
              placeholder={t('Name in English', 'अङ्ग्रेजीमा नाम')}
              onChange={(event) => setDraft({ ...draft, titleEn: event.target.value })}
            />
          </Field>
          <Field label={t('Name (Nepali)', 'नाम (नेपाली)')}>
            <Input
              lang="ne"
              className="cas-ne"
              value={draft.titleNe}
              maxLength={200}
              disabled={pending}
              placeholder={t('Name in Nepali', 'नेपालीमा नाम')}
              onChange={(event) => setDraft({ ...draft, titleNe: event.target.value })}
            />
          </Field>
          <Field label={label('Working hours', 'कार्य घण्टा')}>
            <Input
              type="number"
              min="0"
              max="500"
              value={draft.workingHours}
              disabled={pending}
              onChange={(event) => setDraft({ ...draft, workingHours: event.target.value })}
            />
          </Field>
        </div>

        {isPhone ? (
          <ol className="m-0 list-none space-y-3 p-0">
            {draft.rows.map((row, index) => (
              <li key={row.key} className="rounded-card border border-line bg-surface p-3">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{number(index + 1)}. {t('Learning outcome', 'सिकाइ उपलब्धि')}</span>
                  <button type="button" className="btn-icon text-muted" disabled={pending} aria-label={deleteLabel(index)} onClick={() => deleteRow(row.key)}>
                    <FaTrash aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-2">{outcomeCells(row, index)}</div>
                <p className="label mt-3">{t('Assessment areas', 'परीक्षण गर्ने पक्ष')}</p>
                {areaEditor(row, index)}
                <p className="label mt-3">{t('Tools', 'साधन')}</p>
                {toolEditor(row, index)}
              </li>
            ))}
          </ol>
        ) : book()}

        <Button variant="secondary" className="mt-3" disabled={pending} onClick={addRow}>
          <FaPlus aria-hidden="true" /> {t('Add row', 'पङ्क्ति थप्नुहोस्')}
        </Button>
        {error && <div className="mt-3"><Alert tone="danger">{error}</Alert></div>}
        <div className="action-bar mt-3 lg:justify-end">
          <Button variant="secondary" disabled={pending} onClick={cancel}>
            {t('Cancel', 'रद्द')}
          </Button>
          <Button type="submit" className="flex-1 lg:flex-none" disabled={pending}>
            <FaSave aria-hidden="true" />
            {pending ? t('Saving...', 'सुरक्षित हुँदै...') : t('Save changes', 'परिवर्तन सुरक्षित गर्नुहोस्')}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1 pr-2">
        <button
          type="button"
          aria-expanded={open}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left"
          onClick={() => { setOpen(!open); setNotice(''); }}
        >
          <span className="min-w-0 flex-1" lang={lang}>
            <span className="block font-semibold text-ink">
              {label('Theme', 'थिम')} {number(theme.sequence || 1)} : {themeTitle}
            </span>
            <span className="mt-0.5 block text-sm text-muted">{facts}</span>
          </span>
          <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {canEdit && (
          <OptionsMenu
            label={t(`Options for ${themeTitle}`, `${themeTitle} का विकल्प`)}
            title={themeTitle}
            options={[
              { label: t('Edit theme', 'थिम सम्पादन'), icon: FaPen, disabled: pending, onSelect: startEdit },
              // Asks first; a theme with recorded marks is archived, not deleted.
              { label: t('Delete theme', 'थिम मेट्नुहोस्'), icon: FaTrash, danger: true, disabled: pending, onSelect: () => onDeleteTheme(theme) },
            ]}
          />
        )}
      </div>
      {notice && <div className="px-4"><Alert tone="success">{notice}</Alert></div>}
      {open && (rows.length === 0 ? (
        canEdit && (
          <div className="px-4 pb-4">
            <Button variant="secondary" disabled={pending} onClick={startEdit}>
              <FaPlus aria-hidden="true" /> {t('Add outcomes', 'सिकाइ उपलब्धि थप्नुहोस्')}
            </Button>
          </div>
        )
      ) : isPhone ? (
        <CurriculumOutcomes rows={rows} lang={lang} />
      ) : (
        <div className="px-4 pb-4">{book()}</div>
      ))}
    </div>
  );
}

/** The same rows on a phone: what is learned, then how it is assessed. */
export function CurriculumOutcomes({ rows, lang }) {
  const { label, number, pick } = bookLanguage(lang);
  return (
    <ol lang={lang} className="m-0 list-none divide-y divide-line border-t border-line bg-surface-2 p-0">
      {rows.map((row, index) => {
        const areas = bookEntries(row.assessmentAspect, row.assessmentAspectNe).map((entry) => pick(entry.en, entry.ne));
        const tools = rowTools(row, pick);
        return (
          <li key={row.id} className="px-4 py-3 text-sm">
            <p className="text-ink">{number(index + 1)}. {pick(row.titleEn, row.titleNe)}</p>
            <div className="mt-0.5 text-xs text-muted">
              {/* A row without areas prints the book's own level descriptions. */}
              {areas.length > 0
                ? <p>{areas.join(', ')}</p>
                : (row.descriptors?.length > 0 || row.indicators?.length > 0) && <AssessmentAreaCell row={row} label={label} number={number} pick={pick} />}
              {tools.length > 0 && <p>{label('Tools', 'साधन')}: {tools.join(', ')}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The teacher's columns, drawn exactly as the book draws them but inert here. */
function ScoreCells() {
  return (
    <>
      <td><input type="date" className="input cas-book-input" disabled tabIndex={-1} aria-hidden="true" /></td>
      <td>
        <select className="input cas-book-input cas-book-mark" disabled tabIndex={-1} aria-hidden="true" defaultValue="">
          <option value="">—</option>
        </select>
      </td>
      <td><input type="date" className="input cas-book-input" disabled tabIndex={-1} aria-hidden="true" /></td>
      <td>
        <select className="input cas-book-input cas-book-mark" disabled tabIndex={-1} aria-hidden="true" defaultValue="">
          <option value="">—</option>
        </select>
      </td>
    </>
  );
}
