'use client';

import { Save } from 'lucide-react';
import { Button } from './Kit.js';

/**
 * Saving a list of marks: what is not saved yet, beside the button. On a
 * phone it stays at the bottom of the screen.
 *
 * `changes`: how many are not saved. `problem`: what has to be put right, in
 * red. `blocked`: it can't be saved until then. Inside a form, leave `onSave`
 * out and the button sends the form.
 */
export default function SaveBar({ changes, saved, problem, blocked = false, pending, label, onSave, t }) {
  return (
    <div className="action-bar">
      <p className="min-w-0 flex-1 text-sm" role="status">
        {problem ? <span className="text-danger">{problem}</span>
          : changes ? <span className="font-semibold text-ink">{t(`${changes} not saved yet`, `${changes} सुरक्षित भएको छैन`)}</span>
            : <span className="text-muted">{saved ? t('All saved', 'सबै सुरक्षित भयो') : t('No changes', 'परिवर्तन छैन')}</span>}
      </p>
      <Button type={onSave ? 'button' : 'submit'} onClick={onSave} disabled={pending || blocked || !changes}>
        <Save size={18} aria-hidden /> {pending ? t('Saving…', 'सुरक्षित हुँदैछ…') : label}
      </Button>
    </div>
  );
}
