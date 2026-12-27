import Student from "@/models/Student";
import Notice from "@/models/Notice";
import Event from "@/models/Event";
import EventNotice from "@/models/EventNotice";
import ParticipationRequest from "@/models/ParticipationRequest";
import UserNotification from "@/models/UserNotification";
import UserSurfaceSeenState from "@/models/UserSurfaceSeenState";
import { deskNotice } from "@/lib/desk/deskAlert";
import { getEquivalentGradeValues } from "@/lib/academics/schoolGrades";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import { excludedByChosenFamilies } from "@/lib/notices/noticeTargets";
import { ACTIVE_PARTICIPATION_REQUEST_STATUSES } from "@/lib/events/participationPresentation";
import { loadOrganizerBrands, organizerBrandFor } from "@/lib/talent/organizerBranding";

export function buildStudentLookup(session) {
  return {
    ...buildEventStudentLookupForSession(session),
  };
}

export function matchesStudentGradeFilter(notice, eligibleGradeValues) {
  const noticeGrades = Array.isArray(notice?.grades)
    ? notice.grades.map((grade) => String(grade || "").trim()).filter(Boolean)
    : [];

  if (noticeGrades.length === 0) {
    return true;
  }

  return noticeGrades.some((grade) => eligibleGradeValues.includes(grade));
}

function hasReadEntry(readBy, userId, userType) {
  return Array.isArray(readBy)
    ? readBy.some(
        (entry) =>
          String(entry?.user || "") === String(userId) &&
          String(entry?.userType || "") === String(userType)
      )
    : false;
}

async function getNotificationUnreadBaseline(session) {
  const now = new Date();
  const state = await UserSurfaceSeenState.findOneAndUpdate(
    { user: session.user.id, surface: "student.notifications" },
    {
      $setOnInsert: {
        user: session.user.id,
        role: session.user.role,
        surface: "student.notifications",
        seenAt: now,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  return state?.seenAt || now;
}

function isReadForUser(item, session, userType, unreadAfter) {
  if (hasReadEntry(item.readBy, session.user.id, userType)) {
    return true;
  }

  const publishedAt = new Date(item.publishedAt || item.createdAt || 0).getTime();
  const baselineAt = new Date(unreadAfter || 0).getTime();
  return Number.isFinite(publishedAt) && publishedAt <= baselineAt;
}

/**
 * Events the student entered without a school, so nobody passes the
 * organiser's notices on. The entry stays theirs after a school connects.
 */
async function eventsEnteredAlone(studentId) {
  const ids = await ParticipationRequest.find({
    student: studentId,
    school: null,
    status: { $in: ACTIVE_PARTICIPATION_REQUEST_STATUSES },
  }).distinct("event");
  if (!ids.length) return [];
  return Event.find({ _id: { $in: ids } })
    .select("_id title ownerType eventOwnershipType ownerId createdBy")
    .lean();
}

export async function getStudentNotificationPayload(session, limit = 20) {
  const student = await Student.findOne(buildStudentLookup(session))
    .select("grade school status")
    .lean();

  if (!student) {
    return { error: { message: "Student profile not found", status: 404 } };
  }

  const eligibleGradeValues = getEquivalentGradeValues(student.grade);

  const [unreadAfter, schoolNotices, schoolEvents, userNotifications, platformNotices, ownEvents, desk] = await Promise.all([
    getNotificationUnreadBaseline(session),
    // No school means no school notices: an empty school must never reach the
    // query, where it would match every school.
    !student.school ? [] : Notice.find({
      scope: "SCHOOL",
      school: student.school,
      status: "PUBLISHED",
      isActive: true,
      isDeleted: { $ne: true },
      "targetAudience.students": true,
      $or: [{ expiryDate: null }, { expiryDate: { $gte: new Date() } }],
    })
      .select("title content type event grades targetStudents publishedAt createdAt readBy")
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(Math.max(limit, 50))
      .lean(),
    !student.school ? [] : Event.find({
      eventScope: "SCHOOL",
      school: student.school,
    })
      .select("_id title")
      .lean(),
    UserNotification.find({
      targetRole: "STUDENT",
      recipientStudent: student._id,
      // null: from before a school connected their account.
      school: { $in: [student.school || null, null] },
      isDeleted: { $ne: true },
    })
      .select("title message href category publishedAt createdAt readBy metadata")
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(Math.max(limit, 50))
      .lean(),
    // Praavyo writes directly to students who have no school to pass it on.
    student.status !== "INDEPENDENT" ? [] : Notice.find({
      scope: "PLATFORM",
      status: "PUBLISHED",
      isActive: true,
      isDeleted: { $ne: true },
      "targetAudience.students": true,
      $or: [{ expiryDate: null }, { expiryDate: { $gte: new Date() } }],
    })
      .select("title content publishedAt createdAt readBy")
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(Math.max(limit, 50))
      .lean(),
    eventsEnteredAlone(student._id),
    deskNotice(session.user.id),
  ]);

  const schoolEventIds = schoolEvents.map((event) => event._id);
  const noticeEvents = [...schoolEvents, ...ownEvents];
  const ownEventMap = new Map(ownEvents.map((event) => [String(event._id), event]));
  const brands = await loadOrganizerBrands(ownEvents);
  const eventTitleMap = new Map(
    noticeEvents.map((event) => [String(event._id), event.title || "Event"])
  );

  const schoolNotifications = schoolNotices
    // A notice for chosen families reaches only those students.
    .filter((notice) => !excludedByChosenFamilies(notice, student._id))
    .filter(
      (notice) => notice.event || matchesStudentGradeFilter(notice, eligibleGradeValues)
    )
    .map((notice) => {
      const eventId = notice.event ? String(notice.event) : "";
      return {
        id: String(notice._id),
        noticeType: eventId ? "EVENT" : "SCHOOL",
        storageType: "NOTICE",
        title: notice.title,
        message: notice.content || "",
        publishedAt: notice.publishedAt || notice.createdAt,
        event: eventId
          ? {
              id: eventId,
              title: eventTitleMap.get(eventId) || notice.title || "Event",
            }
          : null,
        // The event inside the student dashboard, not the public event page.
        href: eventId ? `/student/events/${eventId}` : "/student/notices",
        isRead: isReadForUser(notice, session, "STUDENT", unreadAfter),
      };
    });

  const praavyoNotifications = platformNotices.map((notice) => ({
    id: String(notice._id),
    noticeType: "GENERAL",
    storageType: "NOTICE",
    title: notice.title,
    message: notice.content || "",
    publishedAt: notice.publishedAt || notice.createdAt,
    event: null,
    from: "Praavyo",
    href: "/student/notices",
    isRead: isReadForUser(notice, session, "STUDENT", unreadAfter),
  }));

  const personalNotifications = userNotifications.map((notification) => ({
    id: String(notification._id),
    noticeType: notification.category || "MAGAZINE",
    storageType: "USER_NOTIFICATION",
    title: notification.title,
    message: notification.message || "",
    publishedAt: notification.publishedAt || notification.createdAt,
    event: null,
    href: notification.href || "/student/notices",
    isRead: isReadForUser(notification, session, "STUDENT", unreadAfter),
  }));

  let eventNotifications = [];
  if (noticeEvents.length > 0) {
    const eventNotices = await EventNotice.find({
      event: { $in: noticeEvents.map((event) => event._id) },
      round: null,
      status: "PUBLISHED",
      visibility: "PUBLIC",
      isDeleted: { $ne: true },
    })
      .select("event title message publishedAt createdAt readBy")
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(Math.max(limit, 50))
      .lean();

    eventNotifications = eventNotices.map((notice) => ({
      id: String(notice._id),
      noticeType: "EVENT",
      storageType: "EVENT_NOTICE",
      title: notice.title,
      message: notice.message || "",
      publishedAt: notice.publishedAt || notice.createdAt,
      event: {
        id: String(notice.event),
        title: eventTitleMap.get(String(notice.event)) || "Event",
      },
      ...(ownEventMap.has(String(notice.event))
        ? { from: organizerBrandFor(ownEventMap.get(String(notice.event)), brands)?.name || "Praavyo" }
        : {}),
      href: `/student/events/${String(notice.event)}?tab=notices`,
      isRead: isReadForUser(notice, session, "STUDENT", unreadAfter),
    }));
  }

  const notifications = [
    ...personalNotifications,
    ...schoolNotifications,
    ...praavyoNotifications,
    ...eventNotifications,
    ...(desk ? [desk] : []),
  ]
    .sort(
      (a, b) =>
        new Date(b.publishedAt || 0).getTime() -
        new Date(a.publishedAt || 0).getTime()
    )
    .slice(0, limit);

  return {
    notifications,
    unreadCount: notifications.filter((notification) => !notification.isRead)
      .length,
    student,
    schoolEventIds: schoolEventIds.map(String),
  };
}
