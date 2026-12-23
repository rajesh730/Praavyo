import {
  successResponse,
  errorResponse,
  validationError,
} from "@/lib/infrastructure/apiResponse";
import Notice from "@/models/Notice";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { buildPagination, escapeRegex, parsePagination } from "@/lib/shared/pagination";
import { publishNoticeRealtimeEvent } from "@/lib/notifications/noticeRealtime";
import { publishNoticeToParents } from "@/lib/notifications/service";
import { pushNoticePublished } from "@/lib/notifications/devicePush";
import { resolveTargetStudents } from "@/lib/notices/noticeTargets";
import { platformAudience } from "@/lib/notices/platformAudience";

export const GET = defineRoute(
  { roles: [], errorMessage: "Failed to fetch notices" },
  async ({ request, session }) => {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const priority = searchParams.get("priority");
    const status = searchParams.get("status");
    const grade = searchParams.get("grade");
    const active = searchParams.get("active") !== "false";
    const audience = searchParams.get("audience"); // 'students', 'teachers', 'parents'
    const scope = String(searchParams.get("scope") || "SCHOOL").toUpperCase();
    const search = String(searchParams.get("search") || "").trim();
    const { page, limit, skip } = parsePagination(searchParams, {
      limit: 20,
      maxLimit: 100,
    });

    const query = { isActive: active, isDeleted: { $ne: true } };

    if (scope === "PLATFORM") {
      if (session.user.role !== "SUPER_ADMIN") {
        return errorResponse(403, "Forbidden", "FORBIDDEN");
      }
      query.scope = "PLATFORM";
    } else {
      query.scope = "SCHOOL";
      query.school = session.user.schoolId || session.user.id;
    }

    // Add filters
    if (type) query.type = type.toUpperCase();
    if (priority) query.priority = priority.toUpperCase();
    if (status) query.status = status.toUpperCase();
    // Filter by audience
    if (audience) {
      query[`targetAudience.${audience}`] = true;
    }

    // Build $and array for conditions that need combining
    const andConditions = [];

    if (search) {
      const safeSearch = escapeRegex(search);
      andConditions.push({
        $or: [
          { title: { $regex: safeSearch, $options: "i" } },
          { content: { $regex: safeSearch, $options: "i" } },
        ],
      });
    }

    if (grade) {
      andConditions.push({
        $or: [{ grades: { $size: 0 } }, { grades: grade }],
      });
    }

    // Only show non-expired notices by default
    if (active) {
      andConditions.push({
        $or: [{ expiryDate: null }, { expiryDate: { $gte: new Date() } }],
      });
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    const [notices, total] = await Promise.all([
      Notice.find(query)
        .select(
          "title content type scope priority status school author event visibility targetAudience grades targetStudents expiryDate isActive publishedAt createdAt updatedAt"
        )
        .populate("author", "name email")
        // Chosen families: names for the school's list and edit form.
        .populate("targetStudents", "name grade")
        .sort({ priority: -1, publishedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notice.countDocuments(query),
    ]);
    const pagination = buildPagination({ page, limit, total });

    return successResponse(200, "Notices loaded", {
      notices,
      total,
      page,
      totalPages: pagination.totalPages,
      pagination,
    });
  }
);

export const POST = defineRoute(
  { roles: [], errorMessage: "Failed to create notice" },
  async ({ request, session }) => {
    const body = await request.json();
    const {
      title,
      content,
      type,
      priority,
      scope,
      status,
      visibility,
      targetAudience,
      grades,
      expiryDate,
      eventId,
      targetStudents,
    } = body;

    if (!title || !content) {
      return validationError("Title and content are required");
    }

    const normalizedScope =
      String(scope || "").toUpperCase() === "PLATFORM" ? "PLATFORM" : "SCHOOL";
    const normalizedVisibility =
      normalizedScope === "PLATFORM"
        ? "PRIVATE"
        : String(visibility || "").toUpperCase() === "PUBLIC"
          ? "PUBLIC"
          : "PRIVATE";
    const normalizedStatus =
      String(status || "").toUpperCase() === "DRAFT" ? "DRAFT" : "PUBLISHED";

    if (normalizedScope === "PLATFORM" && session.user.role !== "SUPER_ADMIN") {
      return errorResponse(403, "Forbidden", "FORBIDDEN");
    }

    if (
      normalizedScope === "SCHOOL" &&
      normalizedVisibility !== "PUBLIC" &&
      !targetAudience?.students &&
      !targetAudience?.teachers &&
      !targetAudience?.parents
    ) {
      return validationError("At least one target audience must be selected");
    }

    const platformTargets = normalizedScope === "PLATFORM" ? platformAudience(targetAudience) : null;
    if (normalizedScope === "PLATFORM" && !platformTargets) {
      return validationError("Choose schools, students without a school, or both");
    }

    // Chosen families: every ticked audience narrows to them (their parents,
    // the students themselves, the teachers of their grades). Empty = whole
    // grades as chosen.
    let chosenStudents = [];
    let noticeGrades = grades || [];
    if (normalizedScope === "SCHOOL") {
      const resolved = await resolveTargetStudents(targetStudents, {
        schoolId: session.user.schoolId || session.user.id,
      });
      if (resolved.error) return validationError(resolved.error);
      chosenStudents = resolved.ids;
      if (chosenStudents.length) noticeGrades = resolved.grades;
    }

    const newNotice = new Notice({
      title: title.trim(),
      content: content.trim(),
      type: type?.toUpperCase() || "GENERAL",
      scope: normalizedScope,
      priority: priority?.toUpperCase() || "NORMAL",
      status: normalizedStatus,
      school:
        normalizedScope === "PLATFORM"
          ? null
          : session.user.schoolId || session.user.id,
      author: session.user.id,
      event: eventId || null,
      visibility: normalizedVisibility,
      targetAudience:
        normalizedScope === "PLATFORM"
          ? platformTargets
          : targetAudience,
      grades: noticeGrades,
      targetStudents: chosenStudents,
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      attachments: [],
      isActive: true,
      publishedAt: normalizedStatus === "PUBLISHED" ? new Date() : null,
    });

    const savedNotice = await newNotice.save();

    // Populate author for response
    await savedNotice.populate("author", "name email");

    if (normalizedStatus === "PUBLISHED") {
      publishNoticeRealtimeEvent({
        scope: savedNotice.scope,
        targetAudience: savedNotice.targetAudience,
      });

      // Persist the durable parent notifications before confirming publish.
      // The delivery service contains email/push failures and never rolls back
      // the already-saved notice, but awaiting it prevents a serverless runtime
      // from freezing the work after the response is sent.
      await publishNoticeToParents(savedNotice._id);
      // Ring the phones and laptops of the schools / students it reaches.
      await pushNoticePublished(savedNotice, { excludeIds: [session.user.id] });
    }

    return successResponse(201, "Notice published successfully", {
      notice: savedNotice,
    });
  }
);
