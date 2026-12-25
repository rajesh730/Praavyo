'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MAX_FIELDS, MAX_FULL_MARKS, legacyStructure, newFieldId, structureProblems } from '@pravyo/core/internalMarkScheme';
import { useCas } from '../layout/CasLayout.js';
import { useCasMutation, useCasQuery } from '../../lib/client/useCas.js';
import { Alert, Button, Card, Field, Input, Spinner } from '../ui/Kit.js';
import MarkLines, { SaveOrUndo } from './MarkLines.js';

/**
 * Internal Exam only (CAS never reads this): one school-wide marks
 * structure used by every Internal Exam of every grade.
 *
 *   Full marks = Theory (TH) + Internal / Practical (INT)
 *   INT        = Full marks − TH, shared out over the school's own fields
 *
 * Inputs hold the text the person typed, so clearing a box leaves it empty
 * instead of snapping back to 0 (which then read "034").
 */

const SUGGESTED_FIELDS = ['Class Test', 'Weekly Test', 'Assignment', 'Project Work', 'Practical', 'Attendance'];

const round2 = (value) => Math.round(value * 100) / 100;
const asNumber = (text) => (String(text ?? '').trim() === '' ? null : Number(text));
const isMarks = (value) => typeof value === 'number' && Number.isFinite(value);
const toText = (value) => (isMarks(Number(value)) && value !== null && value !== '' ? String(Number(value)) : '');
/** Tidy a typed number once the box loses focus: "034" → "34", "10.50" → "10.5". */
const tidy = (text) => {
  const value = asNumber(text);
  return isMarks(value) ? String(round2(value)) : String(text ?? '').trim();
};

function formFrom(structure) {
  const source = structure || legacyStructure();
  const theory = Number(source.theoryFullMarks) || 0;
  const internal = Number(source.internalFullMarks) || 0;
  return {
    total: toText(round2(theory + internal)),
    theory: toText(theory),
    fields: (source.fields || []).map((field) => ({ id: field.id, name: field.name, fullMarks: toText(field.fullMarks) })),
  };
}

/** The structure the server stores, from the form; null parts stay null. */
function structureFrom(form) {
  const total = asNumber(form.total);
  const theory = asNumber(form.theory);
  const internal = isMarks(total) && isMarks(theory) ? round2(total - theory) : null;
  return {
    totalFullMarks: total,
    theoryFullMarks: theory,
    internalFullMarks: internal,
    fields: form.fields.map((field) => ({ id: field.id, name: field.name.trim(), fullMarks: asNumber(field.fullMarks) })),
  };
}

export default function InternalAssessmentConfiguration() {
  const { api, t } = useCas();
  const path = api.internal('/scheme');
  const query = useCasQuery(path);
  const { run, pending, error, success, setError } = useCasMutation();
  const saved = query.data?.scheme || null;
  const scope = `school:${saved?.revision ?? 'new'}`;

  const [formState, setFormState] = useState({ scope: '', form: formFrom(null) });
  const [draft, setDraft] = useState({ name: '', fullMarks: '' });
  const nameRef = useRef(null);
  const marksRef = useRef(null);
  const form = formState.scope === scope ? formState.form : formFrom(saved?.default);

  useEffect(() => {
    setFormState({ scope, form: formFrom(saved?.default) });
    setDraft({ name: '', fullMarks: '' });
  }, [scope, saved]);

  const structure = useMemo(() => structureFrom(form), [form]);
  const { totalFullMarks: total, theoryFullMarks: theory, internalFullMarks: internal } = structure;
  const allocated = round2(structure.fields.reduce((sum, field) => sum + (isMarks(field.fullMarks) ? field.fullMarks : 0), 0));
  const remaining = isMarks(internal) ? round2(internal - allocated) : null;

  const problems = useMemo(() => {
    if (!isMarks(total) || total <= 0) return [t('Enter the full marks of the exam, for example 100.', 'परीक्षाको पूर्णाङ्क लेख्नुहोस्, जस्तै १००।')];
    if (total > MAX_FULL_MARKS) return [t(`Full marks cannot be more than ${MAX_FULL_MARKS}.`, `पूर्णाङ्क ${MAX_FULL_MARKS} भन्दा बढी हुन सक्दैन।`)];
    if (!isMarks(theory) || theory < 0) return [t('Enter the theoretical full marks (0 if there is no theory paper).', 'सैद्धान्तिक पूर्णाङ्क लेख्नुहोस् (सैद्धान्तिक परीक्षा नभए ०)।')];
    if (theory > total) return [t(`Theoretical marks (${theory}) cannot be more than the full marks (${total}).`, `सैद्धान्तिक अङ्क (${theory}) पूर्णाङ्क (${total}) भन्दा बढी हुन सक्दैन।`)];
    if (structure.fields.some((field) => !field.name)) return [t('Every field needs a name.', 'हरेक शीर्षकको नाम लेख्नुहोस्।')];
    if (structure.fields.some((field) => !(field.fullMarks > 0))) return [t('Every field needs full marks above 0.', 'हरेक शीर्षकको पूर्णाङ्क ० भन्दा बढी लेख्नुहोस्।')];
    if (structure.fields.length && !(internal > 0)) return [t('Remove the fields, or lower the theory marks.', 'शीर्षक हटाउनुहोस्, वा सैद्धान्तिक अङ्क घटाउनुहोस्।')];
    if (structure.fields.length && remaining > 0) return [t(`Share the remaining ${remaining} marks.`, `बाँकी ${remaining} अङ्क बाँड्नुहोस्।`)];
    if (structure.fields.length && remaining < 0) return [t(`Take ${-remaining} marks away from the fields.`, `शीर्षकबाट ${-remaining} अङ्क घटाउनुहोस्।`)];
    return structureProblems(structure, { totalFullMarks: total });
  }, [structure, total, theory, internal, remaining, t]);

  const savedForm = formFrom(saved?.default);
  const dirty = JSON.stringify(structureFrom(savedForm)) !== JSON.stringify(structure);

  const setForm = (patch) => setFormState({ scope, form: { ...form, ...patch } });
  const updateField = (index, patch) => setForm({ fields: form.fields.map((field, current) => (current === index ? { ...field, ...patch } : field)) });
  const removeField = (index) => setForm({ fields: form.fields.filter((_, current) => current !== index) });

  function pickSuggestion(name) {
    setDraft({ name, fullMarks: draft.fullMarks || (remaining > 0 ? String(remaining) : '') });
    marksRef.current?.focus();
  }

  function addField(event) {
    event?.preventDefault();
    const name = draft.name.trim();
    const fullMarks = asNumber(draft.fullMarks);
    if (!name) {
      setError(t('Enter a field name, for example Class Test.', 'शीर्षक लेख्नुहोस्, जस्तै कक्षा परीक्षण।'));
      nameRef.current?.focus();
      return;
    }
    if (!isMarks(fullMarks) || fullMarks <= 0) {
      setError(t('Enter full marks above 0 for this field.', 'यस शीर्षकको पूर्णाङ्क ० भन्दा बढी लेख्नुहोस्।'));
      marksRef.current?.focus();
      return;
    }
    if (isMarks(remaining) && fullMarks > remaining) {
      setError(remaining > 0
        ? t(`Only ${remaining} internal marks are left. Enter ${remaining} or less.`, `${remaining} आन्तरिक अङ्क मात्र बाँकी छ। ${remaining} वा कम लेख्नुहोस्।`)
        : t('All internal marks are already allocated. Lower another field first.', 'सबै आन्तरिक अङ्क बाँडिइसकेको छ। पहिले अर्को शीर्षक घटाउनुहोस्।'));
      marksRef.current?.focus();
      return;
    }
    if (form.fields.length >= MAX_FIELDS) {
      setError(t(`You can add up to ${MAX_FIELDS} fields.`, `अधिकतम ${MAX_FIELDS} शीर्षक थप्न सकिन्छ।`));
      return;
    }
    if (form.fields.some((field) => field.name.trim().toLowerCase() === name.toLowerCase())) {
      setError(t(`"${name}" has already been added.`, `"${name}" पहिले नै थपिएको छ।`));
      nameRef.current?.focus();
      return;
    }
    setError(null);
    const fields = [...form.fields, { id: newFieldId(), name, fullMarks: String(round2(fullMarks)) }];
    setForm({ fields });
    const left = isMarks(internal) ? round2(internal - allocated - fullMarks) : 0;
    setDraft({ name: '', fullMarks: left > 0 ? String(left) : '' });
    nameRef.current?.focus();
  }

  function splitEqually() {
    if (!form.fields.length || !(internal > 0)) return;
    const share = Math.floor((internal / form.fields.length) * 100) / 100;
    const last = round2(internal - share * (form.fields.length - 1));
    setForm({ fields: form.fields.map((field, index) => ({ ...field, fullMarks: String(index === form.fields.length - 1 ? last : share) })) });
  }

  function reset() {
    setFormState({ scope, form: savedForm });
    setDraft({ name: '', fullMarks: '' });
    setError(null);
  }

  async function save() {
    if (problems.length) {
      setError(problems[0]);
      return;
    }
    const result = await run(path, {
      method: 'PUT',
      body: { revision: saved?.revision || 0, default: structure, subjects: [] },
    }, { successMessage: t('Assessment structure saved. Subjects without their own full marks now use it.', 'मूल्याङ्कन संरचना सुरक्षित भयो। आफ्नै पूर्णाङ्क नभएका विषयमा यही लागू हुन्छ।') });
    if (result.ok) query.reload();
  }

  return (
    <Card
      title={t('Assessment structure', 'मूल्याङ्कन संरचना')}
      description={t('For every subject with no full marks of its own (Settings → Subjects).', 'आफ्नै पूर्णाङ्क नभएका सबै विषयका लागि (सेटिङ → विषय)।')}
      actions={<SaveOrUndo dirty={dirty} pending={pending} problem={problems[0]} label={t('Save structure', 'संरचना सुरक्षित गर्नुहोस्')} onUndo={reset} onSave={save} t={t} />}
    >
      {query.loading ? <Spinner label={t('Loading assessment structure…', 'मूल्याङ्कन संरचना लोड हुँदैछ…')} /> : (
        <>
          <Alert tone="danger">{error || query.error}</Alert>
          <Alert tone="success">{success}</Alert>

          <div className="grid max-w-2xl grid-cols-3 items-end gap-x-3">
            <Field label={t('Full marks', 'पूर्णाङ्क')} required>
              <Input
                type="number" inputMode="decimal" min={1} max={MAX_FULL_MARKS} step="any" placeholder="100"
                value={form.total}
                aria-invalid={!isMarks(total) || total <= 0}
                onChange={(event) => setForm({ total: event.target.value })}
                onBlur={() => setForm({ total: tidy(form.total) })}
              />
            </Field>
            <Field label={t('Theory (TH)', 'सैद्धान्तिक (TH)')} required>
              <Input
                type="number" inputMode="decimal" min={0} max={MAX_FULL_MARKS} step="any" placeholder="50"
                value={form.theory}
                aria-invalid={!isMarks(theory) || theory < 0 || (isMarks(total) && theory > total)}
                onChange={(event) => setForm({ theory: event.target.value })}
                onBlur={() => setForm({ theory: tidy(form.theory) })}
              />
            </Field>
            <Field label={t('Internal (INT)', 'आन्तरिक (INT)')}>
              <Input
                readOnly tabIndex={-1}
                value={isMarks(internal) && internal >= 0 ? String(internal) : ''}
                placeholder="–"
                title={t('Full marks − Theoretical marks', 'पूर्णाङ्क − सैद्धान्तिक अङ्क')}
                aria-invalid={isMarks(internal) && internal < 0}
                className="cursor-default bg-surface-2 font-semibold"
              />
            </Field>
          </div>

          {(internal > 0 || form.fields.length > 0) && (
            <div className="border-t border-line pt-4">
              <div className="mb-3 flex max-w-2xl items-center justify-between gap-3">
                <h3 className="min-w-0 text-sm font-semibold text-ink">{t('How the internal marks are shared', 'आन्तरिक अङ्कको बाँडफाँड')}</h3>
                {form.fields.length > 1 && internal > 0 && (
                  <Button variant="secondary" className="btn-sm shrink-0" onClick={splitEqually}>{t('Split equally', 'बराबर बाँड्नुहोस्')}</Button>
                )}
              </div>
              <MarkLines
                heading={t('Field', 'शीर्षक')}
                placeholder={t('e.g. Class Test', 'जस्तै कक्षा परीक्षण')}
                marksPlaceholder={remaining > 0 ? String(remaining) : '10'}
                lines={form.fields}
                isMarks={(text) => asNumber(text) > 0}
                tidy={tidy}
                onChange={updateField}
                onRemove={removeField}
                draft={draft}
                onDraft={setDraft}
                onAdd={form.fields.length < MAX_FIELDS ? addField : undefined}
                nameRef={nameRef}
                marksRef={marksRef}
                t={t}
              />
              {form.fields.length ? isMarks(internal) && (
                <p className={`mt-3 text-sm font-semibold ${remaining === 0 ? 'text-success' : remaining < 0 ? 'text-danger' : 'text-warning'}`}>
                  {t(`${allocated} of ${internal} shared`, `${internal} मध्ये ${allocated} बाँडियो`)}
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted">{t(`With no fields, teachers type one internal mark out of ${internal}.`, `शीर्षक नभए शिक्षकले ${internal} मध्ये एउटै आन्तरिक अङ्क लेख्नुहुन्छ।`)}</p>
              )}
              {remaining > 0 && form.fields.length < MAX_FIELDS && (
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('Common fields', 'प्रचलित शीर्षक')}>
                  {SUGGESTED_FIELDS.filter((name) => !form.fields.some((field) => field.name.trim().toLowerCase() === name.toLowerCase())).map((name) => (
                    <button key={name} type="button" className="btn btn-soft btn-sm" onClick={() => pickSuggestion(name)}>{name}</button>
                  ))}
                </div>
              )}
            </div>
          )}

        </>
      )}
    </Card>
  );
}
