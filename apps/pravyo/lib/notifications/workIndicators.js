import User from "@/models/User";
import Student from "@/models/Student";
import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import ParticipationRequest from "@/models/ParticipationRequest";
import Achievement from "@/models/Achievement";
import StudentTransfer from "@/models/StudentTransfer";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import MagazineIssue from "@/models/MagazineIssue";
import UserSurfaceSeenState from "@/models/UserSurfaceSeenState";
import Feedback from "@/models/Feedback";
import AbsenceNote from "@/models/AbsenceNote";
import SchoolInquiry from "@/models/SchoolInquiry";
import Conversation from "@/models/Conversation";
import { getSchoolNotificationPayload } from "@/lib/notifications/schoolNotifications";
import { getStudentNotificationPayload } from "@/lib/notifications/studentNotifications";
import { isAfterEndOfDay } from "@pravyo/core/eventDates";
import { getEventWorkflowStatus } from "@pravyo/core/eventWorkflow";
import Training from "@/models/Training";
import TrainingRegistration from "@/models/TrainingRegistration";
import TalentOpportunity from "@pravyo/db/models/TalentOpportunity";
import UserNotification from "@/models/UserNotification";
import TalentOrganizerApplication from "@pravyo/db/models/TalentOrganizerApplication";
import { countPendingReviews } from "@/lib/talent/organizerReviews";
import { waitingPhotosQuery } from "@/lib/students/studentPhotos";
import { PRAAVYO_HOUSE } from "@/lib/chat/followRules";
import { waitingFollowers } from "@/lib/chat/follows";
import { unreadChats } from "@/lib/chat/chat";
import { reportedMessages } from "@/lib/chat/schoolChat";
import { STUDENTS_SEEN } from "@/lib/notifications/adminNotifications";
import { totalOf, writingToReadByStudent } from "@/lib/writing/writingToRead";

// School-event workflow stages that are waiting on the admin to act. Everything
// else (open-and-waiting, rounds running, completed) is not a to-do.
import { buildStudentLookupForSession } from "@/lib/students/studentIdentity";
const SCHOOL_EVENT_ACTION_STATUSES = ["REGISTRATION_CLOSED", "RESULTS_DRAFT"];

function emptyIndicatorMap() {
  return {};
}

function normalizeCount(value) {
  return Math.max(0, Number(value) || 0);
}

function addIndicator(indicators, key, count, meta = {}) {
  const normalizedCount = normalizeCount(count);
  indicators[key] = {
    count: normalizedCount,
    tone: meta.tone || "action",
    label: meta.label || String(normalizedCount),
  };
}

function schoolIdsForSession(session) {
  return Array.from(
    new Set(
      [session?.user?.id, session?.user?.schoolId]
        .filter(Boolean)
        .map((value) => String(value))
    )
  );
}

function buildStudentLookup(session) {
  return {
    ...buildStudentLookupForSession(session),
  };
}

async function getSuperAdminIndicators(session) {
  const indicators = emptyIndicatorMap();
  // Who joined since the list was last opened; the first time, in the last week.
  const seen = await UserSurfaceSeenState.findOne({ user: session.user.id, surface: STUDENTS_SEEN }).select("seenAt").lean();
  const since = seen?.seenAt || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    pendingSchools,
    pendingEvents,
    newFeedback,
    pendingOffers,
    unfinishedEvents,
    organizerApplications,
    newStudents,
    writingToRead,
    reportedChats,
  ] = await Promise.all([
    User.countDocuments({ role: "SCHOOL_ADMIN", status: "PENDING" }),
    // Organisation events are decided in Approvals with their other offers.
    Event.countDocuments({ status: "PENDING", lifecycleStatus: { $ne: "ARCHIVED" }, ownerType: { $ne: "ORGANIZER" } }),
    Feedback.countDocuments({ status: "NEW" }),
    countPendingReviews(),
    // Praavyo's own events whose day is over without results.
    Event.countDocuments({
      eventScope: "PLATFORM",
      ownerType: { $ne: "ORGANIZER" },
      status: "APPROVED",
      lifecycleStatus: "ACTIVE",
      resultsPublished: { $ne: true },
      date: { $lt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    }),
    TalentOrganizerApplication.countDocuments({ status: "PENDING" }),
    Student.countDocuments({ status: "INDEPENDENT", createdAt: { $gt: since } }),
    writingToReadByStudent(),
    reportedMessages(PRAAVYO_HOUSE),
  ]);

  addIndicator(indicators, "admin.organizerApplications", organizerApplications);
  addIndicator(indicators, "admin.approvals", pendingSchools + pendingOffers);
  addIndicator(indicators, "admin.events", pendingEvents + unfinishedEvents);
  addIndicator(indicators, "admin.feedback", newFeedback);
  addIndicator(indicators, STUDENTS_SEEN, newStudents + totalOf(writingToRead) + reportedChats, { tone: "new" });

  return indicators;
}

const SCHOOL_SEEN_SURFACES = [
  "school.platformEvents",
  "school.schoolWall",
  "school.eventInvitations",
  "school.eventRegistrations",
  "school.eventResults",
];

async function getSchoolAdminIndicators(session) {
  const indicators = emptyIndicatorMap();
  const schoolIds = schoolIdsForSession(session);

  // Wave 1: the notification payload and every tracked seen-state in one query
  // each. (This used to be several sequential waves of findOnes — with a remote
  // DB every extra wave is a full network round-trip.)
  const [schoolNotifications, seenStates] = await Promise.all([
    getSchoolNotificationPayload(session, 100),
    UserSurfaceSeenState.find({
      user: session.user.id,
      surface: { $in: SCHOOL_SEEN_SURFACES },
    }).lean(),
  ]);

  const indicatorBaselineAt = new Date();
  const seenBySurface = new Map(
    seenStates.map((state) => [state.surface, state.seenAt])
  );
  const platformEventsSeenAt =
    seenBySurface.get("school.platformEvents") || indicatorBaselineAt;
  const schoolWallSeenAt =
    seenBySurface.get("school.schoolWall") || indicatorBaselineAt;
  const invitationsSeenAt =
    seenBySurface.get("school.eventInvitations") || indicatorBaselineAt;
  const registrationsSeenAt =
    seenBySurface.get("school.eventRegistrations") || indicatorBaselineAt;
  const resultsSeenAt =
    seenBySurface.get("school.eventResults") || indicatorBaselineAt;

  // Establish a "seen" baseline on first encounter so existing content does not
  // all show up as new. These writes only matter for future requests, so they
  // run in the same wave as the counts below.
  const seenBaselineInserts = SCHOOL_SEEN_SURFACES.filter(
    (surface) => !seenBySurface.has(surface)
  ).map((surface) =>
    UserSurfaceSeenState.updateOne(
      { user: session.user.id, surface },
      {
        $setOnInsert: {
          user: session.user.id,
          role: session.user.role,
          surface,
          seenAt: indicatorBaselineAt,
        },
      },
      { upsert: true }
    )
  );

  // Wave 2: every count in a single parallel batch.
  const [
    magazineReview,
    newPlatformInvitations,
    pendingParticipationRequests,
    activeSchoolEvents,
    pendingTransfers,
    newEventInvitations,
    newEventRegistrations,
    newEventResults,
    newInquiries,
    waitingAbsenceNotes,
    unansweredMessages,
    waitingPhotos,
    reportedChats,
  ] = await Promise.all([
    SchoolMagazineArticle.countDocuments({
      school: { $in: schoolIds },
      status: { $in: ["SUBMITTED", "APPROVED"] },
      isDeleted: { $ne: true },
      submittedAt: { $gt: schoolWallSeenAt },
    }),
    EventSchoolInvitation.countDocuments({
      school: { $in: schoolIds },
      status: { $ne: "WITHDRAWN" },
      $or: [
        { notifiedAt: { $gt: platformEventsSeenAt } },
        { createdAt: { $gt: platformEventsSeenAt } },
      ],
    }),
    ParticipationRequest.countDocuments({
      school: { $in: schoolIds },
      status: "PENDING",
    }),
    Event.find({
      eventScope: "SCHOOL",
      school: { $in: schoolIds },
      status: "APPROVED",
      lifecycleStatus: "ACTIVE",
      resultsPublished: { $ne: true },
    })
      .select(
        "eventWorkflowStatus registrationDeadline date status resultsPublished lifecycleStatus"
      )
      .lean(),
    StudentTransfer.countDocuments({
      $or: [
        { fromSchool: { $in: schoolIds }, status: { $in: ["PENDING_RELEASE", "PENDING"] } },
        { toSchool: { $in: schoolIds }, status: "PENDING_ADMISSION" },
      ],
    }),
    EventSchoolInvitation.countDocuments({
      school: { $in: schoolIds },
      status: { $nin: ["WITHDRAWN", "DISAPPROVED"] },
      $or: [
        { notifiedAt: { $gt: invitationsSeenAt } },
        { createdAt: { $gt: invitationsSeenAt } },
      ],
    }),
    ParticipationRequest.countDocuments({
      school: { $in: schoolIds },
      status: { $in: ["PENDING", "APPROVED", "ENROLLED"] },
      $or: [
        { requestedAt: { $gt: registrationsSeenAt } },
        { createdAt: { $gt: registrationsSeenAt } },
      ],
    }),
    Achievement.countDocuments({
      school: { $in: schoolIds },
      // Praavyo training certificates are not event results. (`null` also
      // matches older certificates that have no training field at all.)
      training: null,
      awardedAt: { $gt: resultsSeenAt },
    }),
    SchoolInquiry.countDocuments({ school: { $in: schoolIds }, status: "NEW" }),
    AbsenceNote.countDocuments({ school: { $in: schoolIds }, status: "TEACHER" }),
    // The same rule as the inbox's "waiting for a reply".
    Conversation.countDocuments({
      school: { $in: schoolIds },
      isDeleted: { $ne: true },
      participants: { $elemMatch: { participantType: "STAFF", unreadCount: { $gt: 0 } } },
    }),
    // Must stay the last count: the seen-state writes are spread after it.
    Student.countDocuments(waitingPhotosQuery(session)),
    ...seenBaselineInserts,
  ]);

  // The School Events badge counts only events waiting on the admin (start
  // rounds after registration closes, or publish drafted results) — plus any
  // pending registration approvals — not the total number of active events.
  const schoolEventsNeedingAction = activeSchoolEvents.filter((event) =>
    SCHOOL_EVENT_ACTION_STATUSES.includes(getEventWorkflowStatus(event)) ||
    // Its day is over and it was never closed.
    (event.date && isAfterEndOfDay(event.date))
  ).length;

  const schoolEventsTodo = pendingParticipationRequests + schoolEventsNeedingAction;

  addIndicator(indicators, "school.receivedNotices", schoolNotifications.unreadCount, {
    tone: "new",
    label: `${schoolNotifications.unreadCount} unread notice${
      schoolNotifications.unreadCount === 1 ? "" : "s"
    }`,
  });
  addIndicator(indicators, "school.magazine", magazineReview, {
    tone: "new",
    label: `${magazineReview} new student post${
      magazineReview === 1 ? "" : "s"
    } on the school wall`,
  });
  addIndicator(indicators, "school.inquiries", newInquiries, {
    tone: "new",
    label: `${newInquiries} new inquir${newInquiries === 1 ? "y" : "ies"} from your public page`,
  });
  addIndicator(indicators, "school.parentMessages", unansweredMessages);
  addIndicator(indicators, "school.absenceNotes", waitingAbsenceNotes);
  addIndicator(indicators, "school.studentMessages", reportedChats);
  addIndicator(indicators, "school.studentPhotos", waitingPhotos);
  addIndicator(indicators, "school.studentTransfers", pendingTransfers, {
    label: `${pendingTransfers} student transfer${
      pendingTransfers === 1 ? "" : "s"
    } need your action`,
  });
  addIndicator(indicators, "school.platformEvents", newPlatformInvitations, {
    tone: "new",
    label: `${newPlatformInvitations} new platform event invitation${
      newPlatformInvitations === 1 ? "" : "s"
    }`,
  });
  addIndicator(indicators, "school.schoolEvents", schoolEventsTodo, {
    label: `${schoolEventsTodo} school event${
      schoolEventsTodo === 1 ? "" : "s"
    } need your action`,
  });

  // Per-event-tab "new since you last opened that tab" signals → sub-tab red
  // dots. Each surface is cleared when the school clicks that specific tab.
  addIndicator(indicators, "school.eventInvitations", newEventInvitations, {
    tone: "new",
  });
  addIndicator(indicators, "school.eventRegistrations", newEventRegistrations, {
    tone: "new",
  });
  addIndicator(indicators, "school.eventResults", newEventResults, {
    tone: "new",
  });

  return indicators;
}

const STUDENT_SEEN_SURFACES = [
  "student.schoolWall",
  "student.schoolMagazine",
  "student.eventResults",
];

async function getStudentIndicators(session) {
  const indicators = emptyIndicatorMap();

  // Wave 1: the student record, notification payload, and every tracked
  // seen-state — all independent, all in parallel. (This used to be four
  // sequential waves; each wave costs a full network round-trip to the DB.)
  const [student, studentNotifications, seenStates] = await Promise.all([
    Student.findOne(buildStudentLookup(session)).select("_id school grade").lean(),
    getStudentNotificationPayload(session, 100),
    UserSurfaceSeenState.find({
      user: session.user.id,
      surface: { $in: STUDENT_SEEN_SURFACES },
    }).lean(),
  ]);

  if (!student) return indicators;

  const indicatorBaselineAt = new Date();
  const seenBySurface = new Map(
    seenStates.map((state) => [state.surface, state.seenAt])
  );
  const missingSurfaces = STUDENT_SEEN_SURFACES.filter(
    (surface) => !seenBySurface.has(surface)
  );

  const schoolWallSeenAt =
    seenBySurface.get("student.schoolWall") || indicatorBaselineAt;
  const schoolMagazineSeenAt =
    seenBySurface.get("student.schoolMagazine") || indicatorBaselineAt;
  const eventResultsSeenAt =
    seenBySurface.get("student.eventResults") || indicatorBaselineAt;

  // Wave 2: all counts, plus the first-visit baseline writes (which only matter
  // for future requests, so they can share the wave).
  const baselineWrite =
    missingSurfaces.length > 0
      ? UserSurfaceSeenState.bulkWrite(
          missingSurfaces.map((surface) => ({
            updateOne: {
              filter: { user: session.user.id, surface },
              update: {
                $setOnInsert: {
                  user: session.user.id,
                  role: session.user.role,
                  surface,
                  seenAt: indicatorBaselineAt,
                },
              },
              upsert: true,
            },
          }))
        )
      : Promise.resolve();

  const [newSchoolWallPosts, newMagazineIssues, newStudentResults, newChats, newFollowers] =
    await Promise.all([
      // No school: never count another school's posts or issues.
      !student.school ? 0 : SchoolMagazineArticle.countDocuments({
        school: student.school,
        status: { $in: ["SUBMITTED", "APPROVED"] },
        showOnSchoolWall: { $ne: false },
        isDeleted: { $ne: true },
        $or: [
          { submittedAt: { $gt: schoolWallSeenAt } },
          { submittedAt: { $exists: false }, createdAt: { $gt: schoolWallSeenAt } },
        ],
      }),
      !student.school ? 0 : MagazineIssue.countDocuments({
        school: student.school,
        status: "PUBLISHED",
        publishedAt: { $gt: schoolMagazineSeenAt },
      }),
      Achievement.countDocuments({
        student: student._id,
        training: null,
        awardedAt: { $gt: eventResultsSeenAt },
      }),
      // The other numbers still show when this one cannot be counted.
      unreadChats(session).catch(() => 0),
      session.user.independent ? waitingFollowers(student).catch(() => 0) : 0,
      baselineWrite,
    ]);

  const unreadNotifications = studentNotifications.notifications.filter(
    (notification) => !notification.isRead
  );
  const unreadEventNotifications = unreadNotifications.filter(
    (notification) => notification.noticeType === "EVENT"
  );
  const unreadNoticeNotifications = unreadNotifications.filter(
    (notification) => !["EVENT", "DESK"].includes(notification.noticeType)
  );
  // Praavyo Desk's posts stand on the Wall, so its alert is counted there.
  const unreadDesk = unreadNotifications.filter(
    (notification) => notification.noticeType === "DESK"
  );

  addIndicator(indicators, "student.notices", unreadNoticeNotifications.length, {
    tone: "new",
  });
  addIndicator(indicators, "student.events", unreadEventNotifications.length, {
    tone: "new",
  });
  addIndicator(indicators, "student.schoolWall", newSchoolWallPosts + unreadDesk.length, {
    tone: "new",
  });
  addIndicator(indicators, "student.messages", newChats, {
    tone: "new",
  });
  addIndicator(indicators, "student.connections", newFollowers, {
    tone: "new",
  });
  addIndicator(indicators, "student.schoolMagazine", newMagazineIssues, {
    tone: "new",
  });
  addIndicator(indicators, "student.eventResults", newStudentResults, {
    tone: "new",
  });

  return indicators;
}

/** What waits for an organisation: its own events, trainings and requests. */
async function getOrganizerIndicators(session) {
  const id = session.user.id;
  const events = { ownerType: "ORGANIZER", ownerId: id, lifecycleStatus: "ACTIVE" };
  const alerts = { targetRole: "ORGANIZER", recipientUser: id, status: "UNREAD", isDeleted: { $ne: true } };
  const trainingIds = await Training.find({ ownerType: "ORGANIZER", organizer: id }).distinct("_id");
  const [results, eventsReturned, attendance, trainingsReturned, opportunitiesReturned, acceptedStudents, joined] = await Promise.all([
    Event.countDocuments({ ...events, status: "APPROVED", resultsPublished: { $ne: true }, date: { $lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
    Event.countDocuments({ ...events, status: "REJECTED" }),
    TrainingRegistration.countDocuments({ training: { $in: trainingIds }, status: "SUBMITTED" }),
    Training.countDocuments({ ownerType: "ORGANIZER", organizer: id, status: "REJECTED" }),
    TalentOpportunity.countDocuments({ organizer: id, status: "REJECTED" }),
    UserNotification.countDocuments({ ...alerts, "metadata.action": "STUDENT_ACCEPTED" }),
    UserNotification.find({ ...alerts, "metadata.action": "EVENT_ENTRIES_JOINED" }).select("metadata").lean(),
  ]);
  const newStudents = joined.reduce((sum, row) => sum + (Number(row.metadata?.count) || 0), 0);
  const indicators = emptyIndicatorMap();
  Object.entries({ results, eventsReturned, attendance, trainingsReturned, opportunitiesReturned }).forEach(([key, count]) => addIndicator(indicators, `organizer.${key}`, count));
  addIndicator(indicators, "organizer.acceptedStudents", acceptedStudents, { tone: "new" });
  addIndicator(indicators, "organizer.newStudents", newStudents, { tone: "new" });
  // The menu's one number for each screen.
  addIndicator(indicators, "organizer.events", results + eventsReturned);
  addIndicator(indicators, "organizer.trainings", attendance + trainingsReturned);
  return indicators;
}

export async function getWorkIndicators(session) {
  if (!session?.user?.role) return emptyIndicatorMap();

  if (session.user.role === "SUPER_ADMIN") {
    return getSuperAdminIndicators(session);
  }

  if (session.user.role === "SCHOOL_ADMIN") {
    return getSchoolAdminIndicators(session);
  }

  if (session.user.role === "STUDENT") {
    return getStudentIndicators(session);
  }

  if (session.user.role === "ORGANIZER") {
    return getOrganizerIndicators(session);
  }

  return emptyIndicatorMap();
}

// ── Short per-user cache ─────────────────────────────────────
// The sidebar polls indicators every 60s per tab, and every page navigation can
// trigger a refetch. Badges tolerate a few seconds of staleness, so a short
// per-instance cache absorbs repeat hits (multiple tabs, quick navigations)
// without re-running the whole query set. Cleared for a user the moment they
// mark a surface seen so badge clears still feel instant.
const INDICATOR_CACHE_TTL_MS = 30000;
const INDICATOR_CACHE_MAX_ENTRIES = 1000;
const indicatorCache = new Map();

export function invalidateWorkIndicatorsCache(userId) {
  indicatorCache.delete(String(userId || ""));
}

export async function getWorkIndicatorsCached(session) {
  const userId = String(session?.user?.id || "");
  if (!userId) return getWorkIndicators(session);

  const cached = indicatorCache.get(userId);
  if (cached && Date.now() - cached.at < INDICATOR_CACHE_TTL_MS) {
    return cached.indicators;
  }

  const indicators = await getWorkIndicators(session);

  if (indicatorCache.size >= INDICATOR_CACHE_MAX_ENTRIES) {
    indicatorCache.clear();
  }
  indicatorCache.set(userId, { at: Date.now(), indicators });

  return indicators;
}
