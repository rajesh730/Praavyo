export function getActiveCertificateFilter() {
  return {
    certificateIssuedAt: { $ne: null },
    certificateUrl: { $type: "string", $ne: "" },
    // Revoked certificates never count as issued (matches a missing field too).
    certificateRevokedAt: null,
    $or: [
      { certificateState: "CERTIFICATE_ACTIVE" },
      { certificateState: { $exists: false } },
    ],
  };
}

export function isActiveCertificateRecord(achievement) {
  return Boolean(
    achievement?.certificateIssuedAt &&
      achievement?.certificateUrl &&
      !achievement?.certificateRevokedAt &&
      (achievement.certificateState === "CERTIFICATE_ACTIVE" ||
        achievement.certificateState === undefined)
  );
}

/**
 * May the student and their family see this record yet? Not while the school is
 * still checking the results, and never once it is revoked. `event` must be
 * populated with `resultsPublished`.
 */
export function isResultOut(achievement) {
  if (achievement?.certificateRevokedAt) return false;
  return Boolean(isActiveCertificateRecord(achievement) || !achievement?.event || achievement.event.resultsPublished);
}

/** Achievements are prizes; taking part only gives a certificate. */
export const isPrize = (achievement) => (achievement?.placement || "PARTICIPANT") !== "PARTICIPANT";
/** The same rule for a database search. */
export const ONLY_PRIZES = { placement: { $nin: ["PARTICIPANT", "", null] } };

/**
 * Training statuses the public site shows (/trainings, /trainings/[id]).
 * Shared with the certificate page so the two can never disagree.
 */
export const PUBLIC_TRAINING_STATUSES = ["PUBLISHED", "CLOSED"];

/**
 * A training certificate is public (owner, 2026-11-06: trainings are
 * "completely public") once issued and while its training is on the public
 * site — the public training page lists it with a View link, so anyone who
 * clicks that link must be able to open it. Needs `training` populated with
 * `status` and `ownerType`. Program (performance) certificates stay private.
 */
export function isPublicTrainingCertificate(achievement) {
  return Boolean(
    achievement?.training &&
      // An organisation's training, like its events, is for the invited schools
      // only and is not on the public site.
      achievement.training.ownerType !== "ORGANIZER" &&
      PUBLIC_TRAINING_STATUSES.includes(achievement.training.status) &&
      isActiveCertificateRecord(achievement)
  );
}
