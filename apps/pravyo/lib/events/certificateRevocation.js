import RetiredCertificateCode from "@pravyo/db/models/RetiredCertificateCode";
import { buildCertificateCode, buildCertificatePath } from "@/lib/events/results";
import { canManageEventRounds } from "@/lib/events/eventRoundAccess";

/**
 * Revoking and reissuing certificates.
 *
 * A certificate code is printed and carried for years, so a wrong certificate
 * must stop verifying the moment it is withdrawn or corrected:
 *   - revoke: the certificate stops being valid; /verify says "revoked".
 *   - reissue: the corrected certificate gets a NEW code (…-R1, -R2); the old
 *     code is recorded as REPLACED, so an old printout no longer verifies.
 * Every retired code is kept in RetiredCertificateCode with what it said.
 */

/**
 * A new code for the n-th reissue: the original code with "-R<n>". The
 * original is built from the id and year, so reissuing in the same year would
 * otherwise produce the very same code.
 */
export function buildReissuedCertificateCode(id, issuedAt, reissueNumber) {
  return `${buildCertificateCode(id, issuedAt)}-R${Math.max(1, Number(reissueNumber) || 1)}`;
}

/**
 * Record codes as retired. `rows` are achievements (or plain snapshots) with
 * certificateCode; codes already retired are updated (a revoked code that is
 * later replaced reads "replaced"). Best effort per row; returns the count.
 */
export async function retireCertificateCodes(rows = [], { kind, reason = "", actor = null } = {}) {
  let retired = 0;
  for (const row of rows) {
    const code = String(row?.certificateCode || "").trim().toUpperCase();
    if (!code) continue;
    await RetiredCertificateCode.updateOne(
      { code },
      {
        $set: {
          kind,
          reason: String(reason || "").slice(0, 300),
          retiredAt: new Date(),
          retiredBy: actor?.id || null,
          retiredByRole: actor?.role || "",
        },
        $setOnInsert: {
          achievement: row._id || null,
          recipientName: row.certificateRecipientName || row.teamName || "",
          title: row.title || "",
          issuedAt: row.certificateIssuedAt || null,
        },
      },
      { upsert: true }
    );
    retired += 1;
  }
  return retired;
}

/** How many times this certificate was already reissued. */
async function reissueCount(achievementId) {
  return RetiredCertificateCode.countDocuments({ achievement: achievementId, kind: "REPLACED" });
}

/**
 * Who may revoke or reissue a certificate:
 *   - SUPER_ADMIN, always;
 *   - an event certificate: whoever manages the event's rounds;
 *   - a program (performance) certificate: the school that ran the program;
 *   - a training certificate: whoever ran it, so Praavyo (SUPER_ADMIN) or the
 *     organisation whose training it is.
 * `achievement.event` must be populated for event certificates, `achievement.training`
 * (ownerType, organizer) for training ones.
 */
export function canManageCertificate(session, achievement) {
  const role = session?.user?.role;
  if (role === "SUPER_ADMIN") return true;
  if (!achievement) return false;
  if (achievement.training) {
    const { ownerType, organizer } = achievement.training;
    return role === "ORGANIZER" && ownerType === "ORGANIZER" && String(organizer?._id || organizer || "") === String(session.user.id);
  }
  if (achievement.program) {
    return role === "SCHOOL_ADMIN" && String(session.user.id) === String(achievement.school?._id || achievement.school || "");
  }
  if (achievement.event && typeof achievement.event === "object") {
    return canManageEventRounds(session, achievement.event);
  }
  return false;
}

/** Revoke an issued certificate. Returns the saved achievement. */
export async function revokeCertificate(achievement, { reason, actor }) {
  if (!achievement.certificateIssuedAt || !achievement.certificateCode) {
    throw Object.assign(new Error("Only an issued certificate can be revoked"), { status: 400 });
  }
  if (achievement.certificateRevokedAt) {
    throw Object.assign(new Error("This certificate is already revoked"), { status: 409 });
  }
  await retireCertificateCodes([achievement], { kind: "REVOKED", reason, actor });
  achievement.certificateRevokedAt = new Date();
  achievement.certificateRevokedReason = String(reason || "").slice(0, 300);
  achievement.isPublic = false;
  await achievement.save();
  return achievement;
}

/**
 * Reissue a certificate (after a correction, or to undo a revoke): a new
 * code, issued now; the old code is recorded as REPLACED.
 */
export async function reissueCertificate(achievement, { reason, actor }) {
  if (!achievement.certificateCode) {
    throw Object.assign(new Error("This certificate has no code to replace"), { status: 400 });
  }
  if (!achievement.certificateIssuedAt && !achievement.certificateRevokedAt) {
    throw Object.assign(new Error("Issue the certificate first"), { status: 400 });
  }
  const now = new Date();
  await retireCertificateCodes([achievement], { kind: "REPLACED", reason, actor });
  achievement.certificateCode = buildReissuedCertificateCode(achievement._id, now, await reissueCount(achievement._id));
  achievement.certificateIssuedAt = now;
  achievement.certificateUrl = achievement.certificateUrl || buildCertificatePath(achievement._id);
  achievement.certificateRevokedAt = null;
  achievement.certificateRevokedReason = "";
  await achievement.save();
  return achievement;
}

/**
 * What /verify should say about a code that is not a valid certificate:
 * `{ kind, reason, retiredAt, recipientName, title }` or null.
 */
export async function findRetiredCertificateCode(code) {
  const value = String(code || "").trim().toUpperCase();
  if (!value) return null;
  return RetiredCertificateCode.findOne({ code: value })
    .select("kind reason retiredAt recipientName title issuedAt")
    .lean();
}

/**
 * Event results are saved as a whole (delete and insert), on publish and on
 * "Reopen for correction" (back to draft). Before that, decide what happens to
 * certificates that were already issued at some point:
 *   - a revoked certificate stays revoked (it needs an explicit reissue);
 *   - when the results are published and the placement differs from the one
 *     printed (`issuedPlacement`, kept through drafts), the certificate gets a
 *     new code and the old code is REPLACED;
 *   - a certificate that is no longer in the results is REVOKED.
 * Mutates `nextAchievements` in place and returns the rows to retire once the
 * new results are saved: `{ replaced, removed }`.
 */
const printedPlacement = (row) => row?.issuedPlacement || (row?.certificateIssuedAt ? row.placement : "") || "";

export async function planRepublishedCertificates(existingAchievements = [], nextAchievements = [], { resultsPublished, now = new Date() } = {}) {
  const existingById = new Map(existingAchievements.map((row) => [String(row._id), row]));
  const nextIds = new Set(nextAchievements.map((row) => String(row._id)));
  const replaced = [];

  const changing = resultsPublished
    ? nextAchievements.filter((next) => {
      const before = existingById.get(String(next._id));
      const printed = printedPlacement(before);
      return printed && !before.certificateRevokedAt && printed !== next.placement;
    })
    : [];
  const counts = changing.length
    ? await RetiredCertificateCode.aggregate([
      { $match: { achievement: { $in: changing.map((row) => row._id) }, kind: "REPLACED" } },
      { $group: { _id: "$achievement", count: { $sum: 1 } } },
    ])
    : [];
  const countById = new Map(counts.map((row) => [String(row._id), row.count]));

  for (const next of nextAchievements) {
    const before = existingById.get(String(next._id));
    if (before?.certificateRevokedAt) {
      next.certificateRevokedAt = before.certificateRevokedAt;
      next.certificateRevokedReason = before.certificateRevokedReason || "";
      next.certificateState = "CERTIFICATE_REVOKED";
      next.issuedPlacement = printedPlacement(before);
      next.isPublic = false;
      continue;
    }
    if (changing.includes(next)) {
      replaced.push(before);
      next.certificateCode = buildReissuedCertificateCode(next._id, now, (countById.get(String(next._id)) || 0) + 1);
    }
    // Published: this placement is what is printed now. Draft: remember what
    // was printed before, for the next publish.
    next.issuedPlacement = resultsPublished ? next.placement || "" : printedPlacement(before);
  }

  const removed = existingAchievements.filter(
    (row) => printedPlacement(row) && !row.certificateRevokedAt && !nextIds.has(String(row._id))
  );
  return { replaced, removed };
}
