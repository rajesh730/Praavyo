'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Input } from '../ui/Kit.js';

const LINE = 'grid grid-cols-[minmax(0,1fr)_3.75rem_2.25rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_2.75rem]';
const onlyMarks = (text) => text.replace(/[^\d.]/g, '');

/**
 * A list the school writes itself: a name and its full marks on each line, and
 * an empty line at the end for one more. The internal assessment fields and
 * the extra activities are both such a list.
 *
 * `lines`: [{ id, name, fullMarks }], marks as typed. `isMarks(text)`: marks
 * that can be saved. `tidy(text)`: "034" becomes "34" once the box is left.
 * `draft`, `onDraft`, `onAdd`: the empty line; leave `onAdd` out when the list
 * is full. `nameRef` and `marksRef` go to its two boxes.
 */
export default function MarkLines({
  heading, placeholder, marksPlaceholder = '10', lines, isMarks, tidy, onChange, onRemove,
  draft, onDraft, onAdd, nameRef, marksRef, t,
}) {
  const marksBox = { inputMode: 'decimal', autoComplete: 'off', className: '!px-2 text-center' };
  const addOnEnter = (event) => { if (event.key === 'Enter') onAdd(event); };
  return (
    <div className="max-w-2xl">
      <div className={`${LINE} mb-1.5 text-xs text-muted`} aria-hidden>
        <span>{heading}</span>
        <span className="text-center">{t('Full marks', 'पूर्णाङ्क')}</span>
      </div>
      <ul className="m-0 list-none space-y-2 p-0">
        {lines.map((line, index) => (
          <li key={line.id} className={LINE}>
            <Input
              value={line.name} maxLength={60}
              aria-label={`${heading} ${index + 1}`}
              aria-invalid={!line.name.trim()}
              onChange={(event) => onChange(index, { name: event.target.value })}
            />
            <Input
              {...marksBox}
              value={line.fullMarks}
              aria-label={t(`${line.name || heading}, full marks`, `${line.name || heading}, पूर्णाङ्क`)}
              aria-invalid={!isMarks(line.fullMarks)}
              onChange={(event) => onChange(index, { fullMarks: onlyMarks(event.target.value) })}
              onBlur={() => onChange(index, { fullMarks: tidy(line.fullMarks) })}
            />
            <button type="button" className="btn btn-ghost btn-icon w-full text-danger" aria-label={t(`Remove ${line.name || heading}`, `${line.name || heading} हटाउनुहोस्`)} onClick={() => onRemove(index)}>
              <Trash2 aria-hidden />
            </button>
          </li>
        ))}
        {onAdd && (
          <li className={LINE}>
            <Input
              ref={nameRef} value={draft.name} maxLength={60} placeholder={placeholder}
              aria-label={t(`New: ${heading}`, `नयाँ: ${heading}`)}
              onChange={(event) => onDraft({ ...draft, name: event.target.value })}
              onKeyDown={addOnEnter}
            />
            <Input
              {...marksBox}
              ref={marksRef} value={draft.fullMarks} placeholder={marksPlaceholder}
              aria-label={t('New, full marks', 'नयाँ, पूर्णाङ्क')}
              onChange={(event) => onDraft({ ...draft, fullMarks: onlyMarks(event.target.value) })}
              onBlur={() => onDraft({ ...draft, fullMarks: tidy(draft.fullMarks) })}
              onKeyDown={addOnEnter}
            />
            <button type="button" className="btn btn-primary btn-icon w-full" aria-label={t('Add', 'थप्नुहोस्')} onClick={onAdd}><Plus aria-hidden /></button>
          </li>
        )}
      </ul>
    </div>
  );
}

/**
 * Undo and Save, once something has changed; at the bottom of a phone's
 * screen. `problem`: what has to be put right before it can be saved.
 */
export function SaveOrUndo({ dirty, pending, problem, label, onUndo, onSave, t }) {
  if (!dirty) return null;
  return (
    <div className="action-bar flex-wrap lg:max-w-sm lg:justify-end">
      {problem && <p className="m-0 basis-full text-sm text-danger lg:text-right" role="status">{problem}</p>}
      <button type="button" className="btn btn-ghost" onClick={onUndo} disabled={pending}>{t('Undo changes', 'परिवर्तन रद्द')}</button>
      <button type="button" className="btn btn-primary max-lg:flex-1" onClick={onSave} disabled={pending || Boolean(problem)}>{pending ? t('Saving…', 'सुरक्षित हुँदैछ…') : label}</button>
    </div>
  );
}
