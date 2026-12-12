import Student from "@/models/Student";
import ParentStudentLink from "@/models/ParentStudentLink";
import UserNotification from "@/models/UserNotification";
import { createParentNotificationsForTargets } from "@/lib/parentNotifications";
import { pushUserNotifications } from "@/lib/devicePush";
import { findAudienceSchoolIds, schoolMatchesAudience } from "@/lib/schoolAudience";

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

export async function notifyTalentOpportunityPublished(opportunity) {
  if (!opportunity?._id || opportunity.status !== "PUBLISHED") return { schools: 0, students: 0, parents: 0 };

  const schoolIds = await opportunitySchoolIds(opportunity);
  if (!schoolIds.length) return { schools: 0, students: 0, parents: 0 };

  const entityId = idOf(opportunity._id);
  const title = "New opportunity: " + opportunity.title;
  const message = opportunityMessage(opportunity);
  const schoolDocs = schoolIds.map((schoolId) => ({
    targetRole: "SCHOOL_ADMIN",
    recipientUser: schoolId,
    school: schoolId,
    category: "GENERAL",
    type: "GENERAL",
    priority: "ACTION",
    title,
    message,
    href: "/school/dashboard?tab=talent-discovery",
    entityId,
    dedupeKey: "talent-opportunity-" + entityId + "-school-" + idOf(schoolId),
    metadata: { opportunityId: entityId, action: "OPPORTUNITY_PUBLISHED" },
  }));

  const students = await Student.find({
    school: { $in: schoolIds },
    status: "ACTIVE",
    isDeleted: { $ne: true },
    ...(Array.isArray(opportunity.eligibleGrades) && opportunity.eligibleGrades.length
      ? { grade: { $in: opportunity.eligibleGrades } }
      : {}),
  }).select("_id school").lean();

  const studentDocs = students.map((student) => ({
    targetRole: "STUDENT",
    recipientStudent: student._id,
    school: student.school,
    category: "GENERAL",
    type: "GENERAL",
    priority: "INFO",
    title,
    message,
    href: "/student/journey?section=talent#talent-discovery",
    entityId,
    dedupeKey: "talent-opportunity-" + entityId + "-student-" + idOf(student._id),
    metadata: { opportunityId: entityId, action: "OPPORTUNITY_PUBLISHED" },
  }));

  const documents = [...schoolDocs, ...studentDocs];
  let createdRows = [];
  if (documents.length) {
    const result = await UserNotification.bulkWrite(
      documents.map((document) => ({
        updateOne: {
          filter: { dedupeKey: document.dedupeKey },
          update: { $setOnInsert: document },
          upsert: true,
        },
      })),
      { ordered: false }
    );
    const insertedIds = Object.values(result?.upsertedIds || {});
    if (insertedIds.length) {
      createdRows = await UserNotification.find({ _id: { $in: insertedIds } }).lean();
    }
  }
  await pushUserNotifications(createdRows);

  const links = await ParentStudentLink.find({
    student: { $in: students.map((student) => student._id) },
    status: "ACTIVE",
  }).select("parent student").lean();
  const parentResult = await createParentNotificationsForTargets({
    targets: links.map((link) => ({ parentId: link.parent, studentId: link.student })),
    type: "GENERAL",
    priority: "INFO",
    title,
    body: message,
    actionUrl: "/parent/notifications",
    entityId,
    dedupeKey: "talent-opportunity-" + entityId,
    enforceCategoryPermission: false,
  });

  return {
    schools: schoolDocs.length,
    students: studentDocs.length,
    parents: parentResult.sent || 0,
  };
}
