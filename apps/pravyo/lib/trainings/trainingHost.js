/**
 * Who runs a training: Praavyo, or an organisation whose offer Praavyo
 * approved. No imports, so notices, routes and certificates can all use it.
 * The organisation's name and logo need `training.organizer` populated with
 * ORGANIZER_FIELDS.
 */
export const ORGANIZER_FIELDS = "organizationName name organizationLogoUrl";

export const isOrganizerTraining = (training) => training?.ownerType === "ORGANIZER";

export function trainingHost(training) {
  if (!isOrganizerTraining(training)) return "Praavyo";
  return training.organizer?.organizationName || training.organizer?.name || "The organisation";
}

/** { name, logoUrl } for the certificate, or null for a Praavyo training. */
export function trainingBrand(training) {
  if (!isOrganizerTraining(training)) return null;
  return { name: trainingHost(training), logoUrl: training.organizer?.organizationLogoUrl || "" };
}
