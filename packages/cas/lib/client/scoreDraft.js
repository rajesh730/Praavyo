/**
 * The scores of a CAS book page as they are typed, before they are saved: the
 * rules the mark book and the correction of a published card share. The server
 * checks them again.
 */

/** A score at or below this may be reassessed; mirrors canReassess on the server. */
const REASSESS_MAX = 3;

/** Outcome → its scores as saved. */
export const scoresOf = (rows) => Object.fromEntries(rows.map((row) => [row.outcome, {
  revision: row.revision ?? 0,
  regularDate: row.regularDate || '',
  regularLevel: row.regularLevel ?? null,
  remedialDate: row.remedialDate || '',
  remedialLevel: row.remedialLevel ?? null,
}]));

/** One outcome's scores after a change. A cleared score has no date, and extra support can't stand without the first score. */
export function changeScore(score, patch) {
  const next = { ...score, ...patch };
  if (patch.regularLevel === null) return { ...next, regularDate: '', remedialLevel: null, remedialDate: '' };
  if (patch.remedialLevel === null) return { ...next, remedialDate: '' };
  return next;
}

/** The regular score is chosen, or cleared with null. A first score is dated today. */
export function scoreRegular(score, level, today) {
  return changeScore(score, {
    regularLevel: level,
    regularDate: level !== null && !score.regularDate ? today : score.regularDate,
    // Extra support is only kept while the regular score can be reassessed.
    ...(score.remedialLevel != null && level > REASSESS_MAX ? { remedialLevel: null } : {}),
  });
}

/** The score after extra support is chosen, or cleared with null. */
export function scoreRemedial(score, level, today) {
  return changeScore(score, {
    remedialLevel: level,
    remedialDate: level !== null && !score.remedialDate ? today : score.remedialDate,
  });
}

/** Whether a score after extra support can be chosen. `accepted` is the outcome's best score so far. */
export const mayReassess = (score, accepted) => score.regularLevel != null && accepted != null && accepted <= REASSESS_MAX;

/** How an accepted score is coloured: '' (none yet), 'needs' support, may get 'support', or 'ok'. */
export function statusOfLevel(level) {
  if (level == null) return '';
  if (level < REASSESS_MAX) return 'needs';
  return level === REASSESS_MAX ? 'support' : 'ok';
}
