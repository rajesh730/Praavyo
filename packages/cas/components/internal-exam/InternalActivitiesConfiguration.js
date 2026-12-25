'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_ACTIVITIES, DEFAULT_ACTIVITY_MARKS, MAX_ACTIVITIES, MAX_ACTIVITY_MARKS, activityProblems, newActivityId,
} from '@pravyo/core/internalActivities';
import { useCasMutation, useCasQuery } from '../../lib/client/useCas.js';
import { Alert, Button, Card, Spinner } from '../ui/Kit.js';
import MarkLines, { SaveOrUndo } from './MarkLines.js';

const toForm = (fields) => (fields || []).map((field) => ({ id: field.id, name: field.name, fullMarks: String(field.fullMarks) }));
const fromForm = (fields) => fields.map((field) => ({
  id: field.id,
  name: field.name.trim(),
  fullMarks: field.fullMarks.trim() === '' ? null : Number(field.fullMarks),
}));
const tidy = (text) => {
  const value = String(text ?? '').trim();
  return value && Number.isFinite(Number(value)) ? String(Math.round(Number(value) * 100) / 100) : value;
};

/**
 * Manage Exams → Extra Activities: the school's own activity list, each with
 * its full marks (Discipline / 10, Meditation / 5 …). One list for the whole
 * school; every grade and every internal exam uses it. A school starts with
 * the default eight, each out of 10, until it saves its own.
 */
export default function InternalActivitiesConfiguration({ t }) {
  const path = '/api/cas/internal-exams/activities';
  const query = useCasQuery(path);
  const { run, pending, error, success, setError } = useCasMutation();
  const saved = query.data || null;
  const scope = `activities:${saved?.revision ?? 'new'}`;
  const [formState, setFormState] = useState({ scope: '', fields: [] });
  const [draft, setDraft] = useState({ name: '', fullMarks: String(DEFAULT_ACTIVITY_MARKS) });
  const nameRef = useRef(null);
  const fields = formState.scope === scope ? formState.fields : toForm(saved?.fields);

  useEffect(() => {
    setFormState({ scope, fields: toForm(saved?.fields) });
  }, [scope, saved]);

  const list = useMemo(() => fromForm(fields), [fields]);
  const problems = useMemo(() => activityProblems(list), [list]);
  const dirty = JSON.stringify(list) !== JSON.stringify(fromForm(toForm(saved?.fields)));
  const setFields = (next) => setFormState({ scope, fields: next });
  const update = (index, patch) => setFields(fields.map((field, current) => (current === index ? { ...field, ...patch } : field)));

  function add(event) {
    event?.preventDefault();
    const name = draft.name.trim();
    const fullMarks = Number(draft.fullMarks);
    if (!name) {
      setError(t('Enter an activity name, for example Meditation.', 'क्रियाकलापको नाम लेख्नुहोस्, जस्तै ध्यान।'));
      nameRef.current?.focus();
      return;
    }
    if (!Number.isFinite(fullMarks) || fullMarks <= 0 || fullMarks > MAX_ACTIVITY_MARKS) {
      setError(t(`Enter full marks between 1 and ${MAX_ACTIVITY_MARKS}.`, `१ देखि ${MAX_ACTIVITY_MARKS} सम्म पूर्णाङ्क लेख्नुहोस्।`));
      return;
    }
    if (fields.some((field) => field.name.trim().toLowerCase() === name.toLowerCase())) {
      setError(t(`"${name}" is already on the list.`, `"${name}" पहिले नै सूचीमा छ।`));
      nameRef.current?.focus();
      return;
    }
    if (fields.length >= MAX_ACTIVITIES) {
      setError(t(`You can have up to ${MAX_ACTIVITIES} activities.`, `अधिकतम ${MAX_ACTIVITIES} क्रियाकलाप राख्न सकिन्छ।`));
      return;
    }
    setError(null);
    setFields([...fields, { id: newActivityId(), name, fullMarks: tidy(draft.fullMarks) }]);
    setDraft({ name: '', fullMarks: draft.fullMarks });
    nameRef.current?.focus();
  }

  /** Put back any of the default eight that were removed, keeping the school's own. */
  function restoreDefaults() {
    const present = new Set(fields.map((field) => field.id));
    const missing = DEFAULT_ACTIVITIES.filter((field) => !present.has(field.id));
    if (!missing.length) return;
    setFields([...fields, ...toForm(missing)]);
  }

  async function save() {
    if (problems.length) {
      setError(problems[0]);
      return;
    }
    const result = await run(path, { method: 'PUT', body: { revision: saved?.revision || 0, fields: list } }, {
      successMessage: t('Extra activities saved. Every internal exam not yet published uses them now.', 'अतिरिक्त क्रियाकलाप सुरक्षित भयो। अप्रकाशित सबै आन्तरिक परीक्षामा अब यही लागू हुन्छ।'),
    });
    if (result.ok) query.reload();
  }

  const missingDefaults = DEFAULT_ACTIVITIES.filter((field) => !fields.some((item) => item.id === field.id)).length;

  return (
    <Card
      title={t('Extra activities', 'अतिरिक्त क्रियाकलाप')}
      description={t('Used by every internal exam in every grade.', 'सबै कक्षाका सबै आन्तरिक परीक्षामा लागू हुन्छ।')}
      actions={<SaveOrUndo dirty={dirty} pending={pending} problem={problems[0]} label={t('Save activities', 'क्रियाकलाप सुरक्षित गर्नुहोस्')} onUndo={() => setFields(toForm(saved?.fields))} onSave={save} t={t} />}
    >
      {query.loading ? <Spinner label={t('Loading activities…', 'क्रियाकलाप लोड हुँदैछ…')} /> : (
        <>
          <Alert tone="danger">{error || query.error}</Alert>
          <Alert tone="success">{success}</Alert>

          <MarkLines
            heading={t('Activity', 'क्रियाकलाप')}
            placeholder={t('e.g. Meditation', 'जस्तै ध्यान')}
            lines={fields}
            isMarks={(text) => Number(text) > 0 && Number(text) <= MAX_ACTIVITY_MARKS}
            tidy={tidy}
            onChange={update}
            onRemove={(index) => setFields(fields.filter((_, current) => current !== index))}
            draft={draft}
            onDraft={setDraft}
            onAdd={fields.length < MAX_ACTIVITIES ? add : undefined}
            nameRef={nameRef}
            t={t}
          />

          {!fields.length && (
            <p className="mt-2 text-sm text-muted">{t('With no activities, the report card leaves the Extra Activities box off.', 'क्रियाकलाप नभए नतिजा पत्रमा अतिरिक्त क्रियाकलाप देखिँदैन।')}</p>
          )}
          {missingDefaults > 0 && (
            <div className="mt-3">
              <Button variant="secondary" className="btn-sm" onClick={restoreDefaults}>
                <RotateCcw size={14} aria-hidden /> {t(`Add back ${missingDefaults} removed default${missingDefaults === 1 ? '' : 's'}`, `हटाइएका ${missingDefaults} पूर्वनिर्धारित फिर्ता थप्नुहोस्`)}
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
