import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { findAudienceSchoolIds, schoolMatchesAudience } from "@/lib/schools/schoolAudience";

const idOf = (value) => String(value?._id || value || "");

// Audience rules live in lib/schoolAudience.js (shared with organiser events).
export async function opportunitySchoolIds(opportunity) {
  return findAudienceSchoolIds(opportunity?.targeting || {});
}

export function opportunityTargetsSchool(opportunity, school) {
  return schoolMatchesAudience(school, opportunity?.targeting || {});
}

function opportunityMessage(opportunity) {
  const deadline = opportunity.registrationDeadline
    ? " Register before " + new Date(opportunity.registrationDeadline).toLocaleDateString("en-GB") + "."
    : "";
  return (opportunity.organizer?.organizationName || "An approved organisation") +
    " is looking for " + opportunity.talent + ". " + opportunity.description + deadline;
}

/**
 * Tell the matching schools about an opportunity the Super Admin approved.
 * Students and parents hear nothing yet: the school decides whether to take
 * part and whom to register, and registering tells that student and family.
 */
export async function notifyTalentOpportunityPublished(opportunity) {
  if (!opportunity?._id || opportunity.status !== "PUBLISHED") return { schools: 0 };
  const schoolIds = await opportunitySchoolIds(opportunity);
  if (!schoolIds.length) return { schools: 0 };

  const entityId = idOf(opportunity._id);
  const documents = schoolIds.map((schoolId) => ({
    targetRole: "SCHOOL_ADMIN",
    recipientUser: schoolId,
    school: schoolId,
    category: "GENERAL",
    type: "GENERAL",
    priority: "ACTION",
    title: ("New opportunity: " + opportunity.title).slice(0, 180),
    message: opportunityMessage(opportunity).slice(0, 1000),
    href: "/school/dashboard?tab=talent-discovery",
    entityId,
    dedupeKey: "talent-opportunity-" + entityId + "-school-" + idOf(schoolId),
    metadata: { opportunityId: entityId, action: "OPPORTUNITY_PUBLISHED" },
  }));
  const result = await UserNotification.bulkWrite(
    documents.map((document) => ({
      updateOne: { filter: { dedupeKey: document.dedupeKey }, update: { $setOnInsert: document }, upsert: true },
    })),
    { ordered: false }
  );
  const insertedIds = Object.values(result?.upsertedIds || {});
  if (insertedIds.length) await pushUserNotifications(await UserNotification.find({ _id: { $in: insertedIds } }).lean());
  return { schools: documents.length };
}
