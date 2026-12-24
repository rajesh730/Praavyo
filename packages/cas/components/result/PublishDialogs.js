'use client';

import { useState } from 'react';
import { Send, Unlock } from 'lucide-react';
import { PUBLISH_KINDS } from '../../lib/client/publishGrades.js';
import ScreenLink from '../navigation/ScreenLink.js';
import { Button } from '../ui/Kit.js';
import Dialog, { DialogButtons, DialogTick } from '../ui/Dialog.js';

/** Which grade is going out now. Shown instead of buttons, so nobody leaves halfway. */
export function PublishProgress({ t, step }) {
  return (
    <div className="mt-4" role="status">
      <p className="text-sm text-ink">
        {step.of > 1
          ? t(`Publishing ${step.grade} (${step.place} of ${step.of})…`, `${step.grade} प्रकाशित हुँदैछ (${step.of} मध्ये ${step.place})…`)
          : t(`Publishing ${step.grade}…`, `${step.grade} प्रकाशित हुँदैछ…`)}
      </p>
      <div className="progress-bar mt-3" aria-hidden />
    </div>
  );
}

/** Publish every ready grade at once. `lines` are the grades, `step` the one going out. */
export function PublishReadyDialog({ t, lines, step, onCancel, onPublish }) {
  const [checked, setChecked] = useState(false);
  const count = lines.length;
  if (step) return <Dialog title={t('Publishing results', 'नतिजा प्रकाशित हुँदैछ')}><PublishProgress t={t} step={step} /></Dialog>;
  return (
    <Dialog title={t(`Publish ${count} grade${count === 1 ? '' : 's'}?`, `${count} कक्षाको नतिजा प्रकाशित गर्ने?`)}>
      <p className="mt-1 text-sm text-muted">{alertsAndLock(t)}</p>
      <ul className="mt-3 divide-y divide-line rounded-control border border-line text-sm">
        {lines.map((line) => (
          <li key={line.grade} className="flex justify-between gap-3 px-3 py-2">
            <span className="font-semibold text-ink">{line.grade}</span>
            <span className="text-muted">{t(`${line.toPublish} student${line.toPublish === 1 ? '' : 's'}`, `${line.toPublish} विद्यार्थी`)}</span>
          </li>
        ))}
      </ul>
      <DialogTick checked={checked} onChange={setChecked}>{resultsChecked(t)}</DialogTick>
      <DialogButtons>
        <Button variant="secondary" onClick={onCancel}>{t('Cancel', 'रद्द गर्नुहोस्')}</Button>
        <Button disabled={!checked} onClick={onPublish}>
          <Send aria-hidden size={14} />{t(`Publish ${count} grade${count === 1 ? '' : 's'}`, `${count} कक्षा प्रकाशित गर्नुहोस्`)}
        </Button>
      </DialogButtons>
    </Dialog>
  );
}

export const alertsAndLock = (t) => t('Each student and their parents get one alert, and the marks lock.', 'हरेक विद्यार्थी र उनका अभिभावकले एउटा सूचना पाउँछन्, र अङ्क लक हुन्छ।');
export const resultsChecked = (t) => t('I have checked these results and they are correct.', 'मैले यी नतिजा जाँचेँ र सही छन्।');

/**
 * Take one grade's results down. One wrong mark doesn't need this: the school
 * corrects that student's card in Published Results.
 */
export function UnpublishDialog({ t, kind, line, examName, year, pending = false, onCancel, onConfirm }) {
  const [checked, setChecked] = useState(false);
  return (
    <Dialog title={t(`Unpublish ${line.grade}?`, `${line.grade} को नतिजा अप्रकाशित गर्ने?`)}>
      <p className="mt-1 text-sm text-muted">{examName}</p>
      <p className="mt-3 text-sm text-ink">
        {t(
          `Students and parents stop seeing these ${line.published} results until you publish them again. The marks open for changes.`,
          `फेरि प्रकाशित नगरेसम्म विद्यार्थी र अभिभावकले यी ${line.published} नतिजा देख्दैनन्। अङ्क सच्याउन खुल्छ।`,
        )}
      </p>
      <p className="mt-3 rounded-control bg-surface-2 px-3 py-2 text-sm text-ink">
        {t("Only one student's mark is wrong?", 'एक जनाको मात्र अङ्क गलत छ?')}{' '}
        <ScreenLink to={PUBLISH_KINDS[kind].screens.published(line)} year={year} className="font-semibold text-brand underline">
          {t('Correct that card', 'त्यही नतिजा पत्र सच्याउनुहोस्')}
        </ScreenLink>{t(', and the others stay.', ', अरूको यथावत् रहन्छ।')}
      </p>
      <DialogTick checked={checked} onChange={setChecked}>{t('Yes, take these results down.', 'हो, यी नतिजा अप्रकाशित गर्नुहोस्।')}</DialogTick>
      <DialogButtons>
        <Button variant="secondary" onClick={onCancel}>{t('Cancel', 'रद्द गर्नुहोस्')}</Button>
        <Button variant="danger" disabled={!checked || pending} onClick={onConfirm}>
          <Unlock aria-hidden size={14} />{t('Unpublish', 'अप्रकाशित गर्नुहोस्')}
        </Button>
      </DialogButtons>
    </Dialog>
  );
}
