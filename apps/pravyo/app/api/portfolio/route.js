import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import "@/models/Teacher";
import "@/models/User";
import {
  MAX_PORTFOLIO_ENTRIES,
  cleanPortfolioInput,
  resolvePortfolioOwner,
  serializePortfolioEntry,
  resolvePortfolioMedia,
  portfolioVisibility,
  isProfilePublic,
} from "@/lib/portfolio/portfolio";
import { publicProfilePath } from "@/lib/portfolio/teacherPublicProfile";
import { attachCertificates } from "@/lib/portfolio/portfolioCertificates";

export const dynamic = "force-dynamic";

const ROLES = ["STUDENT", "TEACHER"];

/**
 * GET — the signed-in student's or teacher's own portfolio entries, newest
 * first. POST — add one (it starts SELF_ADDED). PATCH { visibility } — make the
 * whole portfolio private or public. Students who left their school
 * (lifelong mode) and teachers with no current school use it too.
 */
export const GET = defineRoute({ roles: ROLES, errorMessage: "Failed to load your portfolio" }, async ({ session }) => {
  const owner = await resolvePortfolioOwner(session);
  const rows = await PortfolioEntry.find({ ...owner.filter, isDeleted: { $ne: true } })
    .populate("verification.teacher", "name")
    .populate("verification.school", "schoolName name")
    .sort({ startDate: -1, createdAt: -1 })
    .lean();
  return successResponse(200, "Portfolio loaded", {
    entries: (await attachCertificates(rows)).map(serializePortfolioEntry),
    visibility: rows.some((row) => row.visibility === "PUBLIC") ? "PUBLIC" : "PRIVATE",
    profilePublic: isProfilePublic(owner),
    publicPath: publicProfilePath(owner.ownerType === "STUDENT" ? "students" : "teachers", owner.filter.student || owner.filter.teacher),
  });
});

export const POST = defineRoute({ roles: ROLES, errorMessage: "Failed to add the entry" }, async ({ request, session }) => {
  const owner = await resolvePortfolioOwner(session);
  const { value, error } = cleanPortfolioInput(await request.json().catch(() => null));
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");

  const count = await PortfolioEntry.countDocuments({ ...owner.filter, isDeleted: { $ne: true } });
  if (count >= MAX_PORTFOLIO_ENTRIES) {
    throw new APIError(`A portfolio holds up to ${MAX_PORTFOLIO_ENTRIES} entries. Remove one to add another.`, 400, "LIMIT_REACHED");
  }

  const media = await resolvePortfolioMedia(owner, value.mediaIds);
  const { mediaIds: _mediaIds, ...entryValue } = value;
  const entry = await PortfolioEntry.create({ ...entryValue, visibility: await portfolioVisibility(owner), media, ...owner.filter, ownerType: owner.ownerType });
  return successResponse(201, "Added to your portfolio", { entry: serializePortfolioEntry(entry.toObject()) });
});

export const PATCH = defineRoute({ roles: ROLES, errorMessage: "Failed to change who can see your portfolio" }, async ({ request, session }) => {
  const owner = await resolvePortfolioOwner(session);
  const visibility = (await request.json().catch(() => null))?.visibility;
  if (!["PRIVATE", "PUBLIC"].includes(visibility)) throw new APIError("Choose private or public", 400, "VALIDATION_ERROR");
  await PortfolioEntry.updateMany({ ...owner.filter, isDeleted: { $ne: true } }, { $set: { visibility } });
  return successResponse(200, visibility === "PUBLIC" ? "Your portfolio is public" : "Your portfolio is private", { visibility });
});
