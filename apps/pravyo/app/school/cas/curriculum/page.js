'use client';

import { useState } from 'react';
import { askConfirm } from '@pravyo/ui/dialogs';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import OptionsMenu from '@pravyo/ui/optionsMenu';
import { BookOpen as FaBookOpen, Pen as FaPen, Plus as FaPlus, Trash2 as FaTrash } from 'lucide-react';
import { useCas } from '@pravyo/cas/components/layout/CasLayout';
import { useCasQuery, useCasMutation } from '@pravyo/cas/lib/client/useCas';
import {
  PageHeader, Card, Button, Field, Input, Select, Alert, Spinner, EmptyState,
} from '@pravyo/cas/components/ui/Kit';
import CurriculumThemeTable from '@pravyo/cas/components/curriculum/CurriculumThemeTable';
import DefaultThemesPanel from '@pravyo/cas/components/curriculum/DefaultThemesPanel';
import { subjectsNeedingCreditHours } from '@pravyo/cas/lib/assessment/casResultSheet';

const emptySubject = (grade) => ({ grade, code: '', titleEn: '', titleNe: '', creditHours: '' });
const emptyTheme = (subject) => ({
  subject,
  titleEn: '',
  titleNe: '',
  workingHours: '',
});
function hoursForInput(value) {
  return value === '' || value == null ? null : Number(value);
}

export default function CurriculumPage() {
  const { school, actor, t } = useCas();
  const grades = school?.grades || [];
  const canEdit = actor?.role === 'SCHOOL_ADMIN';
  // The super admin edits the platform's default theme library on this page.
  const isLibrary = Boolean(school?.library);

  // Filters are remembered until the page is refreshed.
  const [chosenGrade, setGrade] = useRememberedState('cas-curriculum:grade', '');
  const [chosenSubject, setSubject] = useRememberedState('cas-curriculum:subject', '');
  const [subjectForm, setSubjectForm] = useState(null);
  const [themeForm, setThemeForm] = useState(null);
  // A theme just created opens straight into editing so its rows can be added.
  const [openTheme, setOpenTheme] = useState('');
  const grade = (grades.includes(chosenGrade) && chosenGrade) || grades[0] || '';

  const { data, loading, error, reload } = useCasQuery(
    grade ? `/api/cas/curriculum?grade=${encodeURIComponent(grade)}` : null,
  );
  const { run, pending, error: saveError, success, setError, setSuccess } = useCasMutation();
  const subjects = data || [];
  const subjectId = subjects.some((subject) => subject.id === chosenSubject)
    ? chosenSubject
    : subjects[0]?.id || '';
  const subject = subjects.find((item) => item.id === subjectId) || null;
  const themes = subject?.themes || [];
  const rowsByTheme = new Map();
  for (const theme of themes) rowsByTheme.set(theme.key, []);
  for (const outcome of subject?.outcomes || []) {
    const key = outcome.themeKey || `${outcome.themeNe || ''}|${outcome.themeEn || ''}`;
    if (!rowsByTheme.has(key)) rowsByTheme.set(key, []);
    rowsByTheme.get(key).push(outcome);
  }

  function clearMessages() {
    setError('');
    setSuccess('');
  }

  async function saveSubject(event) {
    event.preventDefault();
    const isEdit = Boolean(subjectForm.id);
    const result = await run('/api/cas/curriculum/subject', {
      method: isEdit ? 'PATCH' : 'POST',
      body: isEdit
        ? {
            subject: subjectForm.id,
            titleEn: subjectForm.titleEn,
            titleNe: subjectForm.titleNe,
            creditHours: hoursForInput(subjectForm.creditHours),
          }
        : {
            grade,
            code: subjectForm.code,
            titleEn: subjectForm.titleEn,
            titleNe: subjectForm.titleNe,
            creditHours: hoursForInput(subjectForm.creditHours),
          },
    }, {
      successMessage: isEdit
        ? t('Subject updated', 'विषय अद्यावधिक भयो')
        : t('Subject added', 'विषय थपियो'),
    });
    if (result.ok) {
      setSubjectForm(null);
      setSubject(result.data.id);
      reload();
    }
  }

  async function removeSubject() {
    if (!subject) return;
    if (!(await askConfirm({
      title: t(`Delete ${subject.titleEn}?`, `${subject.titleNe || subject.titleEn} मेट्ने?`),
      message: t(
        'All its themes and rows are deleted too. A subject that already has scores is archived instead.',
        'यसका सबै थिम तथा पङ्क्ति पनि मेटिन्छन्। अङ्कन भइसकेको विषय सङ्ग्रहमा राखिन्छ।',
      ),
      confirmLabel: t('Delete subject', 'विषय मेट्नुहोस्'),
      cancelLabel: t('Cancel', 'रद्द गर्नुहोस्'),
    }))) return;
    const result = await run('/api/cas/curriculum/subject', {
      method: 'DELETE',
      body: { id: subject.id },
    }, { successMessage: t('Subject removed', 'विषय हटाइयो') });
    if (result.ok) {
      setSubject('');
      reload();
    }
  }

  async function saveTheme(event) {
    event.preventDefault();
    const result = await run('/api/cas/curriculum/theme', {
      method: 'POST',
      body: {
        subject: subjectId,
        titleEn: themeForm.titleEn,
        titleNe: themeForm.titleNe,
        workingHours: hoursForInput(themeForm.workingHours),
      },
    }, { successMessage: t('Theme added. Add its rows, then save.', 'थिम थपियो। पङ्क्ति थपेर सुरक्षित गर्नुहोस्।') });
    if (result.ok) {
      setThemeForm(null);
      setOpenTheme(result.data.key);
      reload();
    }
  }

  async function removeTheme(theme) {
    if (!(await askConfirm({
      title: t(`Delete the theme “${theme.titleEn || theme.titleNe}”?`, `थिम “${theme.titleNe || theme.titleEn}” मेट्ने?`),
      message: t(
        'Its rows are deleted too, in your school only. A theme that already has scores is archived instead, and published results do not change.',
        'यसका पङ्क्ति पनि मेटिन्छन्, तपाईंको विद्यालयमा मात्र। अङ्कन भइसकेको थिम सङ्ग्रहमा राखिन्छ, र प्रकाशित नतिजा बदलिँदैन।',
      ),
      confirmLabel: t('Delete theme', 'थिम मेट्नुहोस्'),
      cancelLabel: t('Cancel', 'रद्द गर्नुहोस्'),
    }))) return;
    const result = await run('/api/cas/curriculum/theme', {
      method: 'DELETE',
      body: { subject: subjectId, themeKey: theme.key },
    }, { successMessage: t('Theme removed', 'थिम हटाइयो') });
    if (result.ok) reload();
  }

  async function saveThemeBook(theme, book) {
    clearMessages();
    const result = await run('/api/cas/curriculum/theme', {
      method: 'PUT',
      body: { subject: subjectId, themeKey: theme.key, ...book },
    });
    if (result.ok) {
      if (openTheme === theme.key) setOpenTheme('');
      reload();
    } else {
      setError('');
    }
    return result;
  }

  function openSubjectForm(value) {
    clearMessages();
    setThemeForm(null);
    setSubjectForm(value);
  }

  function openThemeForm() {
    clearMessages();
    setSubjectForm(null);
    setThemeForm(emptyTheme(subjectId));
  }

  const subjectName = subject ? t(subject.titleEn, subject.titleNe) : '';
  const needsHours = Boolean(subject) && subjectsNeedingCreditHours(subjects, grade).includes(subject);
  const facts = subject && [
    t(`${themes.length} theme${themes.length === 1 ? '' : 's'}`, `${themes.length} थिम`),
    subject.outcomes.length > 0 && t(`${subject.outcomes.length} outcome${subject.outcomes.length === 1 ? '' : 's'}`, `${subject.outcomes.length} उपलब्धि`),
    subject.countsInGpa === false
      ? t('Not counted in GPA', 'GPA मा गनिँदैन')
      : subject.creditHours != null && t(`${subject.creditHours} credit hours`, `${subject.creditHours} क्रेडिट घण्टा`),
  ].filter(Boolean).join('\u00a0· ');

  return (
    <>
      <PageHeader
        title={isLibrary ? t('Default theme library', 'पूर्वनिर्धारित थिम सङ्ग्रह') : t('Curriculum', 'पाठ्यक्रम')}
        description={isLibrary
          ? t('Editing here never changes a school’s copy.', 'यहाँको परिवर्तनले विद्यालयको प्रति बदल्दैन।')
          : undefined}
      />

      <Card>
        <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] sm:gap-x-4">
          <Field label={t('Grade', 'कक्षा')}>
            <Select
              value={grade}
              onChange={(event) => {
                setGrade(event.target.value);
                setSubject('');
                setSubjectForm(null);
                setThemeForm(null);
                setOpenTheme('');
              }}
            >
              {grades.length === 0 && <option value="">{t('No grades yet', 'कक्षा छैन')}</option>}
              {grades.map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
          </Field>
          <Field label={t('Subject', 'विषय')}>
            <Select
              value={subjectId}
              disabled={subjects.length === 0}
              onChange={(event) => {
                setSubject(event.target.value);
                setSubjectForm(null);
                setThemeForm(null);
                setOpenTheme('');
              }}
            >
              {subjects.length === 0 && <option value="">{t('No subjects yet', 'विषय छैन')}</option>}
              {subjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {t(item.titleEn, item.titleNe)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {subject && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <p className="min-w-0 flex-1 basis-56 text-sm text-muted">
              {facts}
              {needsHours && (canEdit ? (
                <>&nbsp;· <button type="button" className="font-semibold text-warning underline" onClick={() => openSubjectForm({ ...subject })}>{t('Add credit hours', 'क्रेडिट घण्टा भर्नुहोस्')}</button></>
              ) : `\u00a0· ${t('No credit hours', 'क्रेडिट घण्टा छैन')}`)}
            </p>
            {canEdit && (
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <Button className="flex-1 sm:flex-none" onClick={openThemeForm}>
                  <FaPlus aria-hidden="true" /> {t('Add theme', 'थिम थप्नुहोस्')}
                </Button>
                <OptionsMenu
                  label={t(`Options for ${subjectName}`, `${subjectName} का विकल्प`)}
                  title={subjectName}
                  options={[
                    { label: t('Edit subject', 'विषय सम्पादन'), icon: FaPen, onSelect: () => openSubjectForm({ ...subject }) },
                    { label: t('Add subject', 'विषय थप्नुहोस्'), icon: FaPlus, onSelect: () => openSubjectForm(emptySubject(grade)) },
                    { label: t('Delete subject', 'विषय मेट्नुहोस्'), icon: FaTrash, danger: true, disabled: pending, onSelect: removeSubject },
                  ]}
                />
              </div>
            )}
          </div>
        )}
      </Card>

      {(error || saveError) && <Alert tone="danger">{error || saveError}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      {canEdit && !isLibrary && subjectId && (
        // Remounts (and refetches) when themes are added or deleted below.
        <DefaultThemesPanel key={`${subjectId}:${themes.length}`} subjectId={subjectId} t={t} onChanged={reload} />
      )}

      {subjectForm && (
        <Card title={subjectForm.id ? t('Edit subject', 'विषय सम्पादन') : t('New subject', 'नयाँ विषय')}>
          <form onSubmit={saveSubject}>
            <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label={t('Code', 'सङ्केत')} required>
                <Input
                  value={subjectForm.code}
                  disabled={Boolean(subjectForm.id)}
                  required
                  maxLength={20}
                  placeholder="ENG"
                  onChange={(event) =>
                    setSubjectForm({ ...subjectForm, code: event.target.value.toUpperCase() })
                  }
                />
              </Field>
              <Field label={t('Subject name', 'विषयको नाम')} required>
                <Input
                  value={subjectForm.titleEn}
                  required
                  maxLength={120}
                  placeholder="English"
                  onChange={(event) =>
                    setSubjectForm({ ...subjectForm, titleEn: event.target.value })
                  }
                />
              </Field>
              <Field label={t('Subject name (Nepali)', 'विषयको नाम (नेपाली)')}>
                <Input
                  lang="ne"
                  className="cas-ne"
                  value={subjectForm.titleNe}
                  maxLength={120}
                  onChange={(event) =>
                    setSubjectForm({ ...subjectForm, titleNe: event.target.value })
                  }
                />
              </Field>
              {subjectForm.countsInGpa !== false && (
                <Field label={t('Credit hours', 'क्रेडिट घण्टा')}>
                  <Input
                    type="number"
                    min="0.5"
                    max="40"
                    step="0.5"
                    value={subjectForm.creditHours ?? ''}
                    placeholder="4"
                    onChange={(event) =>
                      setSubjectForm({ ...subjectForm, creditHours: event.target.value })
                    }
                  />
                </Field>
              )}
            </div>
            <FormActions pending={pending} onCancel={() => setSubjectForm(null)} t={t} />
          </form>
        </Card>
      )}

      {themeForm && (
        <Card title={t('New theme', 'नयाँ थिम')}>
          <form onSubmit={saveTheme}>
            <div className="grid gap-x-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,9rem)]">
              <Field label={t('Theme name', 'थिमको नाम')}>
                <Input
                  value={themeForm.titleEn}
                  maxLength={200}
                  autoFocus
                  placeholder="My Daily Life"
                  onChange={(event) =>
                    setThemeForm({ ...themeForm, titleEn: event.target.value })
                  }
                />
              </Field>
              <Field label={t('Theme name (Nepali)', 'थिमको नाम (नेपाली)')}>
                <Input
                  lang="ne"
                  className="cas-ne"
                  value={themeForm.titleNe}
                  maxLength={200}
                  onChange={(event) =>
                    setThemeForm({ ...themeForm, titleNe: event.target.value })
                  }
                />
              </Field>
              <Field label={t('Working hours', 'कार्य घण्टा')}>
                <Input
                  type="number"
                  min="0"
                  max="500"
                  value={themeForm.workingHours}
                  onChange={(event) =>
                    setThemeForm({ ...themeForm, workingHours: event.target.value })
                  }
                />
              </Field>
            </div>
            <FormActions pending={pending} onCancel={() => setThemeForm(null)} t={t} />
          </form>
        </Card>
      )}

      {loading ? (
        <Spinner />
      ) : !subject ? (
        <Card>
          <EmptyState
            icon={FaBookOpen}
            title={t('No subjects for this grade yet', 'यस कक्षाका लागि विषय छैन')}
            action={
              canEdit && !subjectForm ? (
                <Button onClick={() => openSubjectForm(emptySubject(grade))}>
                  {t('Add subject', 'विषय थप्नुहोस्')}
                </Button>
              ) : null
            }
          />
        </Card>
      ) : themes.length === 0 ? (
        <Card>
          <EmptyState icon={FaBookOpen} title={t('No themes yet', 'थिम छैन')} />
        </Card>
      ) : (
        <div className="card divide-y divide-line">
          {themes.map((theme) => (
            <CurriculumThemeTable
              key={theme.key}
              subject={subject}
              theme={theme}
              rows={rowsByTheme.get(theme.key) || []}
              canEdit={canEdit}
              pending={pending}
              t={t}
              startEditing={openTheme === theme.key}
              onSave={saveThemeBook}
              onDeleteTheme={removeTheme}
            />
          ))}
        </div>
      )}
    </>
  );
}

function FormActions({ pending, onCancel, t }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={pending}>
        {pending ? t('Saving...', 'सुरक्षित हुँदै...') : t('Save', 'सुरक्षित गर्नुहोस्')}
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        {t('Cancel', 'रद्द')}
      </Button>
    </div>
  );
}
