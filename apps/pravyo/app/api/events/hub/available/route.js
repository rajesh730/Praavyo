import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import dbConnect from "@/lib/infrastructure/db";
import Event from "@/models/Event";
import Student from "@/models/Student";
import ParticipationRequest from "@/models/ParticipationRequest";
import EventNotice from "@/models/EventNotice";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import { buildEventPresentationState } from "@/lib/events/eventPresentation";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { isAfterEndOfDay } from "@pravyo/core/eventDates";
import { getEquivalentGradeValues } from "@/lib/academics/schoolGrades";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import { entryRequirement, isOpenToIndependents } from "@/lib/events/independentEntry";
import { getRegistrationCloseReason } from "@pravyo/core/eventWorkflow";
import { dreamItFits, eventHost } from "@/lib/events/eventHost";
import { loadOrganizerBrands, organizerBrandFor } from "@/lib/talent/organizerBranding";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import User from "@/models/User";

/**
 * GET /api/events/hub/available
 * Returns only ELIGIBLE events for the logged-in student
 * Includes their participation status on each event
 */
export async function GET(req) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await dbConnect();

    // Get student info
    const student = await Student.findOne({
      ...buildEventStudentLookupForSession(session),
    });

    if (!student) {
      return NextResponse.json(
        { message: "Student profile not found" },
        { status: 404 }
      );
    }

    // Joined Praavyo alone: events opened to them take the place of a school's.
    const independent = student.status === "INDEPENDENT";

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const sort = searchParams.get("sort") || "date";
    const page = parseInt(searchParams.get("page") || "1");
    // The screen asks once and sorts by itself, so a full school year fits in
    // one page: with 12, oldest first, the newest events never arrived.
    const limit = 200;
    const skip = (page - 1) * limit;

    // Build search query
    const searchQuery = search
      ? {
          $or: [
            { title: { $regex: search, $options: "i" } },
            { description: { $regex: search, $options: "i" } },
          ],
        }
      : {};

    const studentGradeValues = getEquivalentGradeValues(student.grade);

    // Platform events reach students only after their school approves the
    // invitation. School-owned events of the student's school are always visible.
    const approvedPlatformInvites = independent
      ? []
      : await EventSchoolInvitation.find({
          school: student.school,
          status: "APPROVED",
        })
          .select("event studentSelfRegistration")
          .lean();
    const approvedPlatformEventIds = approvedPlatformInvites.map(
      (invitation) => invitation.event
    );
    // Platform events whose school has opted students into self-registration.
    const selfRegPlatformEventIds = new Set(
      approvedPlatformInvites
        .filter((invitation) => invitation.studentSelfRegistration)
        .map((invitation) => String(invitation.event))
    );

    // Cancelled events the student was registered for stay visible (clearly
    // marked) so they understand why their entry went away — instead of the
    // event silently vanishing. Archived events are hidden from everyone.
    const participatedEventIds = await ParticipationRequest.find({
      student: student._id,
    }).distinct("event");

    const ACTIVE_LIFECYCLE = { $nin: ["ARCHIVED", "CANCELLED"] };
    const scopeConditions = independent
      ? [
          {
            eventScope: "PLATFORM",
            openToIndependents: true,
            participationFormat: { $ne: "TEAM" },
            lifecycleStatus: "ACTIVE",
            resultsPublished: { $ne: true },
          },
          // Joined events stay, also after results or if the option is closed.
          { _id: { $in: participatedEventIds }, lifecycleStatus: ACTIVE_LIFECYCLE },
        ]
      : [{ eventScope: "SCHOOL", school: student.school, lifecycleStatus: ACTIVE_LIFECYCLE }];
    if (approvedPlatformEventIds.length > 0) {
      scopeConditions.push({
        eventScope: "PLATFORM",
        _id: { $in: approvedPlatformEventIds },
        lifecycleStatus: ACTIVE_LIFECYCLE,
      });
    }
    if (!independent) {
      // Joined alone before the school connected them: still theirs to open.
      const joinedAlone = await ParticipationRequest.find({ student: student._id, school: null }).distinct("event");
      if (joinedAlone.length) scopeConditions.push({ _id: { $in: joinedAlone }, lifecycleStatus: ACTIVE_LIFECYCLE });
    }
    if (participatedEventIds.length > 0) {
      scopeConditions.push({
        _id: { $in: participatedEventIds },
        lifecycleStatus: "CANCELLED",
      });
    }

    const baseQuery = {
      status: "APPROVED",
      $and: [{ $or: scopeConditions }, ...(search ? [searchQuery] : [])],
    };

    const eventQuery = Event.find(baseQuery)
      .sort({ [sort]: sort === "date" ? 1 : -1 })
      .skip(skip)
      .limit(limit);
    // Anyone can open an independent account: no staff emails, school contacts
    // or lists of other students.
    const events = await (independent
      ? eventQuery.select("-participants -targeting -assignedMentors")
      : eventQuery.populate("createdBy", "name email")
    ).lean();

    const total = await Event.countDocuments(baseQuery);

    // Get participation requests for this student, aggregate counts, and latest event notices.
    const [requests, allEventRequests, eventNotices] = await Promise.all([
      ParticipationRequest.find({
        student: student._id,
        event: { $in: events.map((e) => e._id) },
      }),
      ParticipationRequest.find({
        event: { $in: events.map((e) => e._id) },
        status: { $in: ["APPROVED", "ENROLLED"] },
      })
        .select("event school status teamName student")
        .lean(),
      EventNotice.find({
        event: { $in: events.map((e) => e._id) },
        round: null,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        isDeleted: { $ne: true },
      })
        .select("event title message type publishedAt createdAt")
        .sort({ publishedAt: -1, createdAt: -1 })
        .lean(),
    ]);

    // Who organises each one: the school, Praavyo or an organisation.
    const [brands, ownSchool, showcase] = await Promise.all([
      loadOrganizerBrands(events),
      student.school ? User.findById(student.school).select("schoolName name").lean() : null,
      student.school ? SchoolShowcaseProfile.findOne({ school: student.school }).select("logoUrl").lean() : null,
    ]);
    const hostOf = (event) =>
      eventHost(event, {
        brand: organizerBrandFor(event, brands),
        school: ownSchool && String(event.school || "") === String(student.school) && { name: ownSchool.schoolName || ownSchool.name, logoUrl: showcase?.logoUrl },
      });
    const dreams = student.publicProfile?.dreams || [];

    const requestMap = new Map();
    // An entry that counts wins over one the student left.
    requests.forEach((req) => {
      const key = req.event.toString();
      const counts = ["PENDING", "APPROVED", "ENROLLED"].includes(req.status);
      if (counts || !requestMap.has(key)) requestMap.set(key, req);
    });
    const requestsByEvent = groupRequestsByEvent(allEventRequests);
    const latestNoticeByEvent = new Map();
    const noticeCountByEvent = new Map();
    eventNotices.forEach((notice) => {
      const key = String(notice.event || "");
      if (!key) return;
      noticeCountByEvent.set(key, (noticeCountByEvent.get(key) || 0) + 1);
      if (!latestNoticeByEvent.has(key)) {
        latestNoticeByEvent.set(key, notice);
      }
    });

    // Enhance events with participation status
    const enrichedEvents = events.map((event) => {
      const request = requestMap.get(event._id.toString());
      const activeRequest =
        request &&
        ["PENDING", "APPROVED", "ENROLLED"].includes(
          String(request.status || "").toUpperCase()
        )
          ? request
          : null;
      const latestNotice = latestNoticeByEvent.get(event._id.toString());
      const eventRequests = requestsByEvent.get(String(event._id)) || [];
      const gradeEligible =
        !Array.isArray(event.eligibleGrades) ||
        event.eligibleGrades.length === 0 ||
        event.eligibleGrades.some((grade) => studentGradeValues.includes(String(grade || "").trim()));
      const participationCounts = getParticipationCounts(event, eventRequests);
      const schoolRequests = eventRequests.filter(
        (item) => String(item.school?._id || item.school || "") === String(student.school || "")
      );
      const schoolParticipationCounts = getParticipationCounts(event, schoolRequests);
      const presentedEvent = {
        ...event,
        userStatus: activeRequest ? activeRequest.status : null,
        participationStatus: activeRequest ? activeRequest.status : null,
        previousParticipationStatus:
          request && !activeRequest ? request.status : null,
        isParticipating: Boolean(activeRequest),
        deadline: event.registrationDeadline,
        capacity: event.maxParticipants,
        enrolled: participationCounts.capacityUnits,
        studentCount: participationCounts.studentCount,
        memberCount: participationCounts.studentCount,
        teamCount: participationCounts.teamCount,
        schoolCount: participationCounts.schoolCount,
        studentCapacityCount: participationCounts.capacityUnits,
        myParticipation: request
          ? {
              studentCount: schoolParticipationCounts.studentCount,
              teamCount: schoolParticipationCounts.teamCount,
            }
          : null,
      };

      // A student may self-register when the event allows it for their school:
      // school events use registrationMode; platform events use the per-school
      // invitation opt-in. Team events stay school-managed.
      const selfRegistrationAllowed = independent
        ? isOpenToIndependents(event)
        : !isTeamEventLike(event) &&
        (event.eventScope === "SCHOOL"
          ? event.registrationMode === "DIRECT"
          : selfRegPlatformEventIds.has(String(event._id)));

      return {
        ...presentedEvent,
        ...(independent && { createdBy: undefined, ownerId: undefined }),
        host: hostOf(event),
        fits: dreamItFits(event, dreams),
        // Taken off by the school: only the school can put them back.
        canRequest: selfRegistrationAllowed && gradeEligible && request?.status !== "REJECTED",
        canWithdraw:
          (selfRegistrationAllowed || independent) &&
          Boolean(activeRequest) &&
          String(activeRequest.status || "").toUpperCase() !== "WITHDRAWN",
        isGradeEligible: gradeEligible,
        isEligible: gradeEligible,
        ineligibilityReason: gradeEligible
          ? null
          : `This event is for ${gradeRangeText(event.eligibleGrades)}.`,
        registrationSupportMode:
          selfRegistrationAllowed && gradeEligible
            ? "STUDENT_DIRECT"
            : "SCHOOL_MANAGED",
        capacityInfo: getCapacityInfo(event, eventRequests),
        daysUntilDeadline: event.registrationDeadline
          ? isAfterEndOfDay(event.registrationDeadline)
            ? -1
            : Math.max(0, Math.ceil((event.registrationDeadline - new Date()) / (1000 * 60 * 60 * 24)))
          : null,
        eventStatus: getEventStatus(event, eventRequests),
        latestEventNotice: latestNotice
          ? {
              _id: latestNotice._id,
              title: latestNotice.title,
              message: latestNotice.message,
              type: latestNotice.type,
              publishedAt: latestNotice.publishedAt || latestNotice.createdAt,
            }
          : null,
        eventNoticeCount: latestNotice
          ? noticeCountByEvent.get(event._id.toString()) || 1
          : 0,
        ...buildEventPresentationState(presentedEvent, {
          participationStatus: activeRequest ? activeRequest.status : null,
          studentCount: activeRequest ? schoolParticipationCounts.studentCount : 0,
        }),
      };
    });

    return NextResponse.json(
      {
        events: enrichedEvents,
        requirement: independent ? entryRequirement(student) : null,
        pagination: {
          current: page,
          total: Math.ceil(total / limit),
          hasMore: skip + limit < total,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching available events:", error);
    return NextResponse.json(
      { message: "Internal server error", error: error.message },
      { status: 500 }
    );
  }
}

function groupRequestsByEvent(requests = []) {
  const grouped = new Map();
  requests.forEach((request) => {
    const eventId = String(request.event || "");
    if (!eventId) return;
    grouped.set(eventId, [...(grouped.get(eventId) || []), request]);
  });
  return grouped;
}

function buildTeamKey(request) {
  return `${String(request.school?._id || request.school || "")}::${String(
    request.teamName || ""
  )
    .trim()
    .toLowerCase() || "default-team"}`;
}

function getParticipationCounts(event, requests = []) {
  const schoolIds = new Set(
    requests
      .map((request) => String(request.school?._id || request.school || ""))
      .filter(Boolean)
  );
  const teamCount = isTeamEventLike(event)
    ? new Set(requests.map(buildTeamKey)).size
    : 0;
  const studentCount = requests.length;

  return {
    schoolCount: schoolIds.size,
    studentCount,
    teamCount,
    capacityUnits: isTeamEventLike(event) ? teamCount : studentCount,
  };
}

function getCapacityInfo(event, requests = []) {
  const filled = getParticipationCounts(event, requests).capacityUnits;

  if (!event.maxParticipants) {
    return {
      unlimited: true,
      total: null,
      filled,
      available: null,
      percentage: 0,
    };
  }

  const total = event.maxParticipants;
  const available = Math.max(0, total - filled);
  const percentage = Math.round((filled / total) * 100);

  return {
    unlimited: false,
    total,
    filled,
    available,
    percentage,
  };
}

function getEventStatus(event, requests = []) {
  const lifecycleStatus = String(event.lifecycleStatus || "").toUpperCase();
  if (["COMPLETED", "ARCHIVED", "CANCELLED"].includes(lifecycleStatus)) {
    return lifecycleStatus;
  }

  const now = new Date();
  const filled = getParticipationCounts(event, requests).capacityUnits;

  const closeReason = getRegistrationCloseReason(event, now);
  if (closeReason === "EVENT_DATE") return "REGISTRATION_EXPIRED";
  if (["DEADLINE", "ORGANIZER"].includes(closeReason)) return "REGISTRATION_CLOSED";

  if (
    event.maxParticipants &&
    filled >= event.maxParticipants
  ) {
    return "FULL";
  }

  if (
    event.maxParticipants &&
    filled > event.maxParticipants * 0.8
  ) {
    return "FILLING";
  }

  return "OPEN";
}
