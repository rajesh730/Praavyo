import User from "@/models/User";
import Student from "@/models/Student";
import ParentStudentLink from "@/models/ParentStudentLink";
import UserNotification from "@/models/UserNotification";
import { createParentNotificationsForTargets } from "@/lib/parentNotifications";
import { pushUserNotifications } from "@/lib/devicePush";

const ACTIVE_SCHOOL_STATUSES = ["APPROVED", "SUBSCRIBED"];
const text = (value) => String(value || "").trim();
const lower = (value) => text(value).toLowerCase();
const escapeRegex = (value) => String(value || "").replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
const idOf = (value) => String(value?._id || value || "");

export async function opportunitySchoolIds(opportunity) {
  const targeting = opportunity?.targeting || {};
  const reachType = String(targeting.reachType || "NATIONWIDE").toUpperCase();
  const query = {
    role: "SCHOOL_ADMIN",
    status: { $in: ACTIVE_SCHOOL_STATUSES },
  };
  if (reachType === "SELECTED_SCHOOLS") {
    query._id = { $in: targeting.selectedSchools || [] };
  } else if (reachType === "PROVINCE" && targeting.province) {
    query.province = { $regex: "^" + escapeRegex(targeting.province) + "$", $options: "i" };
  } else if (reachType === "DISTRICT" && targeting.district) {
    query.district = { $regex: "^" + escapeRegex(targeting.district) + "$", $options: "i" };
  } else if (reachType === "MUNICIPALITY" && targeting.municipality) {
    query.municipality = { $regex: "^" + escapeRegex(targeting.municipality) + "$", $options: "i" };
  }
  return User.find(query).distinct("_id");
}

export function opportunityTargetsSchool(opportunity, school) {
  const targeting = opportunity?.targeting || {};
  const reachType = String(targeting.reachType || "NATIONWIDE").toUpperCase();
  const schoolId = idOf(school);
  if (reachType === "SELECTED_SCHOOLS") return (targeting.selectedSchools || []).some((id) => idOf(id) === schoolId);
  if (reachType === "PROVINCE") return lower(school?.province) === lower(targeting.province);
  if (reachType === "DISTRICT") return lower(school?.district) === lower(targeting.district);
  if (reachType === "MUNICIPALITY") return lower(school?.municipality) === lower(targeting.municipality);
  return true;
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
