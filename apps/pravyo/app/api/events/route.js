import { NextResponse } from "next/server";
import { notifyIndependentsOfOpenEvent } from "@/lib/notifications/openEventNotifications";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { canManageEventRecord, requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Event from "@/models/Event";
import EventNotice from "@/models/EventNotice";
import ParticipationRequest from "@/models/ParticipationRequest";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import {
  ensureSchoolInvitationsForPublishedEvents,
  syncEventSchoolInvitations,
} from "@/lib/events/eventInvitations";
import { validateEventDates } from "@pravyo/core/eventDates";
import { validateEventCapacity } from "@/lib/events/eventCapacity";
import { normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { buildEventPresentationState } from "@/lib/events/eventPresentation";
import { buildSchoolParticipationPresentation } from "@/lib/events/participationPresentation";
import {
  isTeamEventLike,
  resolveParticipationFormat,
} from "@/lib/events/eventParticipationFormat";
// Event-catalog rules live in the domain layer (docs/architecture/system-architecture.md §2).
import {
  buildTeamKey,
  describeEventForFamilies,
  groupRequestsByEvent,
  validateTeamRules,
} from "@/lib/events/eventCatalog";
import { publishEventRealtimeUpdate } from "@/lib/events/eventRealtime";
import { loadOrganizerBrands, organizerBrandFor } from "@/lib/talent/organizerBranding";
import { resolveOpenToIndependents } from "@/lib/events/independentEntry";
import { ensureEventNotice } from "@/lib/events/eventNotices";
import { ensureActiveAcademicYear } from "@/lib/students/studentEnrollment";
import { activeSchoolTeacherIds } from "@/lib/events/eventManagers";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { cleanEventTime, cleanPlace } from "@/lib/events/eventWhen";
import { audienceChangeProblem, isForSomeSchools } from "@/lib/events/platformAudience";
import { assertSelectedSchoolsActive, cleanAudienceTargeting } from "@/lib/schools/schoolAudience";
import { recordActivity, actorFrom } from "@pravyo/db/platformTracking";
import {
  getRegistrationWorkflowStatus,
  normalizeEventWorkflowStatus,
} from "@pravyo/core/eventWorkflow";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (
      !session ||
      !["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"].includes(session.user.role)
    ) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const {
      title,
      description,
      date,
      schoolId,
      eventScope,
      eventType,
      registrationMode,
      participationFormat,
      registrationDeadline,
      maxParticipants,
      maxParticipantsPerSchool,
      minTeamSize,
      maxTeamSize,
      eligibleGrades,
      assignedMentors,
      openToIndependents,
      targeting,
      location,
      startTime,
      endTime,
    } = await req.json();

    if (!title || !description || !date) {
      return NextResponse.json(
        { message: "All fields are required" },
        { status: 400 }
      );
    }

    const dateValidationMessage = validateEventDates({
      date,
      registrationDeadline,
    });
    if (dateValidationMessage) {
      return NextResponse.json(
        { message: dateValidationMessage },
        { status: 400 }
      );
    }

    const capacityValidation = validateEventCapacity({
      maxParticipants,
      maxParticipantsPerSchool,
    });
    if (capacityValidation.message) {
      return NextResponse.json(
        { message: capacityValidation.message },
        { status: 400 }
      );
    }

    const resolvedParticipationFormat = resolveParticipationFormat(
      participationFormat,
      minTeamSize,
      maxTeamSize
    );
    const teamValidationMessage = validateTeamRules({
      participationFormat: resolvedParticipationFormat,
      minTeamSize,
      maxTeamSize,
    });
    if (teamValidationMessage) {
      return NextResponse.json(
        { message: teamValidationMessage },
        { status: 400 }
      );
    }

    await connectDB();

    const status = session.user.role === "TEACHER" ? "PENDING" : "APPROVED";

    const normalizedScope =
      session.user.role === "SUPER_ADMIN"
        ? eventScope || "PLATFORM"
        : "SCHOOL";
    const isSchoolOwnedEvent = normalizedScope === "SCHOOL";

    let school = null;
    if (normalizedScope === "SCHOOL") {
      school =
        session.user.role === "SUPER_ADMIN"
          ? schoolId || null
          : session.user.schoolId || null;

      if (!school) {
        return NextResponse.json(
          { message: "SCHOOL events require a valid school" },
          { status: 400 }
        );
      }
    }

    let resolvedVisibility = "PUBLIC";
    if (status !== "APPROVED" && resolvedVisibility === "PUBLIC") {
      resolvedVisibility = "INVITED";
    }

    const ownerId = normalizedScope === "SCHOOL" ? school : session.user.id;
    const ownerType = normalizedScope === "SCHOOL" ? "SCHOOL" : "PLATFORM";
    // Stamp school events with the owning school's current academic session.
    const eventAcademicYear =
      isSchoolOwnedEvent && school
        ? await ensureActiveAcademicYear(school)
        : null;
    const resolvedRegistrationMode =
      resolvedParticipationFormat === "TEAM"
        ? "THROUGH_SCHOOL"
        : !isSchoolOwnedEvent
        ? "THROUGH_SCHOOL"
        : registrationMode === "DIRECT"
        ? "DIRECT"
        : "THROUGH_SCHOOL";
    const opensToIndependents = resolveOpenToIndependents({
      requested: openToIndependents === true,
      eventScope: normalizedScope,
      participationFormat: resolvedParticipationFormat,
    });
    let audience = null;
    if (!isSchoolOwnedEvent && targeting) {
      audience = cleanAudienceTargeting(targeting);
      await assertSelectedSchoolsActive(audience);
      const problem = await audienceChangeProblem({ _id: null, openToIndependents: opensToIndependents }, audience);
      if (problem) return NextResponse.json({ message: problem }, { status: 400 });
    }

    const newEvent = await Event.create({
      location: cleanPlace(location),
      startTime: cleanEventTime(startTime),
      endTime: cleanEventTime(endTime),
      ...(audience ? { targeting: audience } : {}),
      title,
      description,
      date,
      createdBy: session.user.id,
      school,
      academicYear: eventAcademicYear?.year || "",
      academicYearStart: eventAcademicYear?.yearStart ?? null,
      eventScope: normalizedScope,
      ownerType,
      ownerId,
      eventType: isSchoolOwnedEvent ? "COMPETITION" : eventType || "COMPETITION",
      visibility: resolvedVisibility,
      registrationMode: resolvedRegistrationMode,
      participationFormat: resolvedParticipationFormat,
      openToIndependents: opensToIndependents,
      featuredOnLanding: false,
      publicHighlightsEnabled: status === "APPROVED",
      registrationDeadline: registrationDeadline || null,
      maxParticipants: capacityValidation.totalStudentCapacity,
      maxParticipantsPerSchool: isSchoolOwnedEvent
        ? null
        : capacityValidation.maxStudentsPerSchool,
      minTeamSize:
        resolvedParticipationFormat === "TEAM" && minTeamSize !== ""
          ? Number(minTeamSize) || null
          : null,
      maxTeamSize:
        resolvedParticipationFormat === "TEAM" && maxTeamSize !== ""
          ? Number(maxTeamSize) || null
          : null,
      eligibleGrades: Array.isArray(eligibleGrades)
        ? eligibleGrades.map(normalizeGradeValue).filter(Boolean)
        : [],
      // School events: the teachers the school picked to manage it. A teacher
      // creating an event cannot hand it to others; as its creator they
      // already manage it.
      assignedMentors:
        normalizedScope === "SCHOOL"
          ? session.user.role === "TEACHER"
            ? []
            : await activeSchoolTeacherIds(assignedMentors, school)
          : Array.isArray(assignedMentors)
          ? assignedMentors
          : [],
      status,
    });

    if (normalizedScope === "PLATFORM" && status === "APPROVED") {
      try {
        await syncEventSchoolInvitations(newEvent._id, {
          createdBy: session.user.id,
        });
      } catch (invitationError) {
        console.error("Sync Event Invitations Error:", invitationError);
      }
      runAfterResponse(() => notifyIndependentsOfOpenEvent(newEvent));
    }

    try {
      if (normalizedScope === "SCHOOL") {
        await ensureEventNotice({
          event: newEvent,
          schoolId: school,
          authorId: session.user.id,
          // Written for a guardian as much as a student: this same text is the
          // subject and body of the announcement that lands in the parent's
          // inbox, so "Open Student Events" — a staff screen name — would have
          // been meaningless to half its readers.
          title: `New event: ${newEvent.title}`,
          content: describeEventForFamilies(newEvent),
        });
      }
    } catch (noticeError) {
      console.error("Create School Event Notice Error:", noticeError);
    }

    publishEventRealtimeUpdate("event-created", {
      event: newEvent,
      schoolId: school,
      eventScope: normalizedScope,
    });

    await recordActivity({
      action: "EVENT_CREATED",
      actor: actorFrom(session),
      school: school || null,
      target: { type: "Event", id: newEvent._id, name: newEvent.title },
      summary: `Created ${normalizedScope === "PLATFORM" ? "platform" : "school"} event "${newEvent.title}"`,
      details: { scope: normalizedScope, status, date: newEvent.date || null },
      req,
    });

    return NextResponse.json(
      { message: "Event created successfully", event: newEvent },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof APIError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Create Event Error:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function GET(req) {
  try {
    // Management lists only. Students, guardians and organisations have their
    // own endpoints, which show just what they may see.
    const { session, error: authError } = await requireApiSession(["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"]);
    if (authError) return authError;

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    // Block unsubscribed schools
    if (
      session.user.role === "SCHOOL_ADMIN" &&
      session.user.status === "UNSUBSCRIBED"
    ) {
      return NextResponse.json(
        { message: "Subscription inactive" },
        { status: 403 }
      );
    }

    await connectDB();
    const summaryMode = req.nextUrl.searchParams.get("summary") === "1";

    let query = {};
    let currentSchoolId = null;
    let schoolIdStrings = [];

    if (
      session.user.role === "SCHOOL_ADMIN" ||
      session.user.role === "TEACHER"
    ) {
      const mongoose = (await import("mongoose")).default;

      // Resolve schoolId from session (SCHOOL_ADMIN uses own id; TEACHER was hydrated in auth callbacks)
      const resolvedSchoolId = session.user.schoolId || session.user.id;
      const schoolObjectId = resolvedSchoolId
        ? new mongoose.Types.ObjectId(resolvedSchoolId)
        : null;
      currentSchoolId = schoolObjectId;
      schoolIdStrings = Array.from(
        new Set(
          [session.user.schoolId, session.user.id]
            .filter(Boolean)
            .map((value) => String(value))
        )
      );

      if (session.user.role === "SCHOOL_ADMIN" && schoolObjectId) {
        await ensureSchoolInvitationsForPublishedEvents(schoolObjectId);
      }

      // A school's internal feed should include:
      // - its own school-owned events
      // - approved platform-wide events
      const schoolOwnedCondition = schoolObjectId ? { school: schoolObjectId } : null;
      // Archived platform events are pulled out of circulation, so schools must
      // not see them. (A school still sees its own archived events because the
      // school-owned condition below carries no lifecycle filter.)
      const visibleConditions = [
        {
          eventScope: "PLATFORM",
          status: "APPROVED",
          lifecycleStatus: { $ne: "ARCHIVED" },
        },
      ];

      if (schoolOwnedCondition) {
        visibleConditions.push(schoolOwnedCondition);
      }

      query = { $or: visibleConditions };

      if (session.user.role === "TEACHER") {
        const teacherConditions = [
          {
            eventScope: "PLATFORM",
            status: "APPROVED",
            lifecycleStatus: { $ne: "ARCHIVED" },
          },
        ];

        if (schoolOwnedCondition) {
          teacherConditions.push({
            school: schoolObjectId,
            status: "APPROVED",
          });
          teacherConditions.push({
            school: schoolObjectId,
            createdBy: session.user.id,
          });
        }

        query = { $or: teacherConditions };
      }
    }

    // If Super Admin, query remains {} (fetch all)

    let events;
    try {
      // For admin, populate participant school details
      if (session.user.role === "SUPER_ADMIN") {
        events = await Event.find(query)
          .sort({ createdAt: -1, _id: -1 })
          .populate("assignedMentors", "name subject roles")
          .lean();
      } else {
        // For schools/teachers, just get basic data
        events = await Event.find(query)
          .sort({ createdAt: -1, _id: -1 })
          .populate("assignedMentors", "name subject roles")
          .lean();
      }
    } catch (queryError) {
      console.error("Query Error:", queryError.message);
      throw queryError;
    }

    const schoolInvitationMap = new Map();
    if (session.user.role === "SCHOOL_ADMIN" && currentSchoolId) {
      const invitations = await EventSchoolInvitation.find({
        school: { $in: schoolIdStrings },
        event: { $in: events.map((event) => event._id) },
      })
        .select(
          "event status notifiedAt readAt decisionAt reason studentSelfRegistration"
        )
        .lean();

      invitations.forEach((invitation) => {
        schoolInvitationMap.set(String(invitation.event), invitation);
      });
    }

    // An organisation's event, or one Praavyo sent to some schools only: a
    // school sees it once invited, its teachers once the school has joined.
    const needsInvitation = (event) => event.eventScope === "PLATFORM" && isForSomeSchools(event);
    if (["SCHOOL_ADMIN", "TEACHER"].includes(session.user.role) && events.some(needsInvitation)) {
      const reached = new Set(
        (
          await EventSchoolInvitation.find({
            school: { $in: schoolIdStrings },
            event: { $in: events.filter(needsInvitation).map((event) => event._id) },
            status: session.user.role === "TEACHER" ? "APPROVED" : { $ne: "WITHDRAWN" },
          }).distinct("event")
        ).map(String)
      );
      events = events.filter((event) => !needsInvitation(event) || reached.has(String(event._id)));
    }

    const eventIds = events.map((event) => event._id);

    const [
      summaryRequests,
      detailedRequests,
      schoolRequests,
      eventNotices,
      approvedInvitations,
    ] = await Promise.all([
      ParticipationRequest.find({
        event: { $in: eventIds },
        status: { $in: ["PENDING", "APPROVED", "ENROLLED", "REJECTED"] },
      })
        .select("event school status teamName")
        .lean(),
      session.user.role === "SUPER_ADMIN" && !summaryMode
        ? ParticipationRequest.find({
            event: { $in: eventIds },
          })
            .populate(
              "school",
              "schoolName email principalName principalPhone schoolPhone"
            )
            .populate("student", "name grade")
            .populate("captainStudent", "name")
            .lean()
        : Promise.resolve([]),
      session.user.role === "SCHOOL_ADMIN"
        ? ParticipationRequest.find({
            event: { $in: eventIds },
            school: { $in: schoolIdStrings },
          })
            .select(
              "event status contactPerson contactPhone teamName captainStudent notes student requestedAt approvedAt enrollmentConfirmedAt"
            )
            .lean()
        : Promise.resolve([]),
      EventNotice.find({
        event: { $in: eventIds },
        round: null,
        status: "PUBLISHED",
        visibility: "PUBLIC",
        isDeleted: { $ne: true },
      })
        .select("event title message type publishedAt createdAt")
        .sort({ publishedAt: -1, createdAt: -1 })
        .lean(),
      EventSchoolInvitation.find({
        event: { $in: eventIds },
        status: "APPROVED",
      })
        .select("event school")
        .lean(),
    ]);

    const summaryRequestsByEvent = groupRequestsByEvent(summaryRequests);
    const detailedRequestsByEvent = groupRequestsByEvent(detailedRequests);
    const schoolRequestsByEvent = groupRequestsByEvent(schoolRequests);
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
    const approvedInvitationSchoolsByEvent = new Map();
    approvedInvitations.forEach((invitation) => {
      const eventId = String(invitation.event || "");
      const schoolId = String(invitation.school || "");
      if (!eventId || !schoolId) return;
      if (!approvedInvitationSchoolsByEvent.has(eventId)) {
        approvedInvitationSchoolsByEvent.set(eventId, new Set());
      }
      approvedInvitationSchoolsByEvent.get(eventId).add(schoolId);
    });

    // Talent organisers' names and logos, for "Hosted by" on their events.
    const organizerBrands = await loadOrganizerBrands(events);

    // Add computed fields for frontend compatibility
    const eventsWithParticipation = events.map((event) => {
        const eventObj = { ...event };
        eventObj.organizerBrand = organizerBrandFor(event, organizerBrands);

        // The same rule the manage page enforces, so a teacher is only offered
        // "Manage Event" on events their school gave them (or they created).
        eventObj.canManage = canManageEventRecord(session, event);

        // Map fields to frontend expectations
        eventObj.deadline = event.registrationDeadline;
        eventObj.capacity = event.maxParticipants;
        eventObj.totalStudentCapacity = event.maxParticipants;
        eventObj.isPlatformEvent = event.eventScope === "PLATFORM";
        eventObj.isSchoolEvent = event.eventScope === "SCHOOL";
        eventObj.eventOwnershipType =
          event.eventOwnershipType ||
          (event.eventScope === "SCHOOL"
            ? "SCHOOL_EVENT"
            : "PLATFORM_EVENT");
        const storedWorkflowStatus = normalizeEventWorkflowStatus(
          event.eventWorkflowStatus
        );
        eventObj.eventWorkflowStatus =
          ["DRAFT", "OPEN_FOR_REGISTRATION", "REGISTRATION_CLOSED"].includes(
            storedWorkflowStatus
          )
            ? getRegistrationWorkflowStatus(event)
            : storedWorkflowStatus;
        if (session.user.role === "SCHOOL_ADMIN") {
          const invitation = schoolInvitationMap.get(String(event._id));
          eventObj.schoolInvitationStatus = invitation?.status || null;
          eventObj.schoolInvitation = invitation || null;
          eventObj.studentSelfRegistration = Boolean(
            invitation?.studentSelfRegistration
          );
        }

        // Calculate real-time counts from ParticipationRequest
        // This ensures Super Admin sees all activity (Pending + Approved)
        const allRequests = summaryRequestsByEvent.get(String(event._id)) || [];

        const isTeamEvent = isTeamEventLike(event);
        eventObj.participationFormat = resolveParticipationFormat(
          event.participationFormat,
          event.minTeamSize,
          event.maxTeamSize
        );
        const requestEntryKey = (request) =>
          isTeamEvent
            ? buildTeamKey(request)
            : String(request.school?._id || request.school || "");

        const enrolledRequestsOnly = allRequests.filter((r) =>
          ["APPROVED", "ENROLLED"].includes(String(r.status || "").toUpperCase())
        );
        const uniqueSchools = new Set(
          allRequests
            .filter((r) => ["APPROVED", "ENROLLED"].includes(String(r.status || "").toUpperCase()))
            .map((r) => (r.school ? String(r.school) : ""))
            .filter(Boolean)
        );
        const approvedInvitationSchools =
          approvedInvitationSchoolsByEvent.get(String(event._id)) || new Set();
        approvedInvitationSchools.forEach((schoolId) => uniqueSchools.add(schoolId));
        const uniqueTeams = new Set(enrolledRequestsOnly.map(buildTeamKey));
        const pendingEntries = new Set(
          allRequests
            .filter((r) => String(r.status || "").toUpperCase() === "PENDING")
            .map(requestEntryKey)
            .filter(Boolean)
        );
        const approvedEntries = new Set(
          allRequests
            .filter((r) => ["APPROVED", "ENROLLED"].includes(String(r.status || "").toUpperCase()))
            .map(requestEntryKey)
            .filter(Boolean)
        );
        const rejectedEntries = new Set(
          allRequests
            .filter((r) => String(r.status || "").toUpperCase() === "REJECTED")
            .map(requestEntryKey)
            .filter(Boolean)
        );

        eventObj.schoolCount = uniqueSchools.size;
        eventObj.studentCount = enrolledRequestsOnly.length;
        eventObj.teamCount = uniqueTeams.size;
        eventObj.memberCount = enrolledRequestsOnly.length;
        eventObj.pendingEntryCount = pendingEntries.size;
        eventObj.approvedEntryCount = approvedEntries.size;
        eventObj.rejectedEntryCount = rejectedEntries.size;

        // Keep legacy fields for compatibility if needed, but prefer new ones
        eventObj.enrolled = isTeamEvent ? eventObj.teamCount : eventObj.studentCount;
        eventObj.participantCount = eventObj.schoolCount;
        eventObj.studentCapacityCount = isTeamEvent
          ? eventObj.teamCount
          : eventObj.studentCount;
        eventObj.capacity = event.maxParticipants;
        eventObj.totalStudentCapacity = isTeamEvent ? null : event.maxParticipants;
        eventObj.totalTeamCapacity = isTeamEvent ? event.maxParticipants : null;

        // For Super Admin: Construct detailed participants list from requests
        if (session.user.role === "SUPER_ADMIN" && !summaryMode) {
          const detailedRequestsForEvent =
            detailedRequestsByEvent.get(String(event._id)) || [];

          // Group by school from ParticipationRequest, the registration source of truth.
          const schoolMap = new Map();

          detailedRequestsForEvent.forEach((req) => {
            if (!req.school) return;
            const schoolId = req.school._id.toString();
            const teamKey =
              isTeamEvent
                ? `${schoolId}::${String(req.teamName || "").trim().toLowerCase() || "default-team"}`
                : schoolId;

            if (!schoolMap.has(teamKey)) {
              schoolMap.set(teamKey, {
                school: req.school,
                contactPerson:
                  req.contactPerson || req.school.principalName || "N/A",
                contactPhone:
                  req.contactPhone || req.school.principalPhone || "N/A",
                joinedAt: req.requestedAt,
                students: [],
                notes: req.notes || "Pending Registration",
                status: req.status, // Added status
                teamName: req.teamName || "",
                captainStudent: req.captainStudent || null,
              });
            } else {
              // Update contact info if available in request
              const entry = schoolMap.get(teamKey);
              if (req.contactPerson) entry.contactPerson = req.contactPerson;
              if (req.contactPhone) entry.contactPhone = req.contactPhone;
              if (req.notes) entry.notes = req.notes;
              if (req.teamName) entry.teamName = req.teamName;
              if (req.captainStudent) entry.captainStudent = req.captainStudent;

              // Ensure status is set if it was missing (from initial population)
              if (!entry.status) entry.status = req.status;
              // If any request is PENDING, mark the school as PENDING
              else if (req.status === "PENDING") entry.status = "PENDING";
            }

            const schoolEntry = schoolMap.get(teamKey);
            // Add student if not already there
            if (
              req.student &&
              !schoolEntry.students.find(
                (s) => s._id.toString() === req.student._id.toString()
              )
            ) {
              // Attach requestId to student for easier approval
              const studentWithReq = { ...req.student, requestId: req._id };
              schoolEntry.students.push(studentWithReq);
            }
          });

          eventObj.participants = Array.from(schoolMap.values());
        }

        if (session.user.role === "SCHOOL_ADMIN") {
          const requests = schoolRequestsByEvent.get(String(event._id)) || [];
          Object.assign(eventObj, buildSchoolParticipationPresentation(requests));
        }

        Object.assign(
          eventObj,
          buildEventPresentationState(eventObj, {
            participationStatus: eventObj.participationStatus,
            studentCount: eventObj.myParticipation?.studentCount || 0,
            schoolInvitationStatus: eventObj.schoolInvitationStatus,
          })
        );

        const latestNotice = latestNoticeByEvent.get(String(event._id));
        if (latestNotice) {
          eventObj.latestEventNotice = {
            _id: latestNotice._id,
            title: latestNotice.title,
            message: latestNotice.message,
            type: latestNotice.type,
            publishedAt: latestNotice.publishedAt || latestNotice.createdAt,
          };
          eventObj.eventNoticeCount = noticeCountByEvent.get(String(event._id)) || 1;
        }

        return eventObj;
      });

    return NextResponse.json(
      { events: eventsWithParticipation },
      { status: 200 }
    );
  } catch (error) {
    console.error("Fetch Events Error:", error.message);
    console.error("Stack:", error.stack);
    return NextResponse.json(
      { message: "Internal Server Error", error: error.message },
      { status: 500 }
    );
  }
}
