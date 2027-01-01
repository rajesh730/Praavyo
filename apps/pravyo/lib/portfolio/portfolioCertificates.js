import Achievement from "@/models/Achievement";
import "@/models/Event";
import "@/models/PerformanceProgram";
import "@/models/Training";
import "@/models/User";
import { getActiveCertificateFilter, isPublicTrainingCertificate } from "@/lib/events/certificates";
import { resolveEventOwnership } from "@/lib/events/eventOwnership";
import { loadOrganizerBrands, organizerBrandFor } from "@/lib/talent/organizerBranding";
import { ORGANIZER_FIELDS, trainingHost } from "@/lib/trainings/trainingHost";
import { formatPlacement } from "@/lib/shared/displayFormat";

/**
 * Portfolio entries made from a Praavyo certificate. The entry only points at
 * the certificate: its title, organisation, type and date are read from it every
 * time, so a correction shows at once and a revoked certificate disappears.
 */

async function loadCertificates(filter) {
  const rows = await Achievement.find({ ...filter, ...getActiveCertificateFilter() })
    .select("student teacher school event program training title placement awardedAt certificateUrl certificateIssuedAt certificateRevokedAt certificateState")
    .populate("school", "schoolName name")
    .populate("event", "title date eventScope eventType publicResultsEnabled eventOwnershipType ownerType ownerId createdBy resultsPublished")
    .populate("program", "title certificatesPublishedAt")
    .populate({ path: "training", select: "title status ownerType organizer", populate: { path: "organizer", select: ORGANIZER_FIELDS } })
    .sort({ awardedAt: -1 })
    .lean();
  // The certificate page opens only once its results are published.
  const open = rows.filter((row) => (row.event ? row.event.resultsPublished : row.program ? row.program.certificatesPublishedAt : row.training));
  const brands = await loadOrganizerBrands(open.map((row) => row.event).filter(Boolean));
  return open.map((row) => describeCertificate(row, brands));
}

const issuerOf = (organisation, schoolName) => (organisation === "Praavyo" ? "PRAAVYO" : organisation === schoolName ? "SCHOOL" : "ORGANISER");

function describeCertificate(row, brands) {
  const schoolName = row.school?.schoolName || row.school?.name || "";
  const url = row.certificateUrl;
  const base = {
    id: String(row._id),
    owner: String(row.student || row.teacher || ""),
    date: row.awardedAt || row.event?.date || null,
    issuedAt: row.certificateIssuedAt || null,
    customKind: "",
    placement: row.placement || "PARTICIPANT",
    url,
  };
  if (row.training) {
    const open = isPublicTrainingCertificate(row);
    const organisation = trainingHost(row.training);
    return { ...base, kind: "COURSE", title: row.training.title || row.title, organisation, issuer: issuerOf(organisation, schoolName), publicUrl: open ? url : "", showsByItself: open };
  }
  if (row.program) {
    // Performance certificates open only for the student's own circle.
    return { ...base, kind: "OTHER", customKind: "Performance", title: row.program.title || row.title, organisation: schoolName, issuer: "SCHOOL", publicUrl: "", showsByItself: false };
  }
  const placement = row.placement || "PARTICIPANT";
  const ownEvent = resolveEventOwnership(row.event) === "SCHOOL_EVENT";
  const organisation = organizerBrandFor(row.event, brands)?.name || (ownEvent ? schoolName : "Praavyo");
  return {
    ...base,
    kind: placement === "PARTICIPANT" ? "COMPETITION" : "AWARD",
    // The place is part of the title, so taking part never reads as winning.
    title: `${row.event.title || row.title} – ${formatPlacement(placement)}`,
    organisation,
    issuer: ownEvent ? "SCHOOL" : issuerOf(organisation, schoolName),
    publicUrl: url,
    // On a public profile without being added by hand (owner, 2027-01-01).
    // Praavyo's and organisers' events also need their public results.
    showsByItself: ownEvent || Boolean(row.event.publicResultsEnabled),
  };
}

/** Every certificate the owner can add. `filter`: { student } or { teacher }. */
export const listOwnCertificates = (filter) => loadCertificates(filter);

/**
 * Fill entries made from a certificate with what the certificate says now, and
 * drop those whose certificate is no longer valid. Other entries pass through.
 */
export async function attachCertificates(entries) {
  const ids = entries.map((entry) => entry.certificate).filter(Boolean);
  if (!ids.length) return entries;
  const byId = new Map((await loadCertificates({ _id: { $in: ids } })).map((row) => [row.id, row]));
  return entries.flatMap((entry) => {
    if (!entry.certificate) return [entry];
    const found = byId.get(String(entry.certificate));
    if (!found || found.owner !== String(entry.student || entry.teacher || "")) return [];
    return [{
      ...entry,
      kind: found.kind,
      customKind: found.customKind,
      title: found.title,
      organisation: found.organisation,
      startDate: found.date,
      endDate: null,
      verification: { status: "VERIFIED", decidedByName: found.organisation, decidedAt: found.issuedAt },
      certificateInfo: { id: found.id, url: found.url, publicUrl: found.publicUrl },
    }];
  });
}
