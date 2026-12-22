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
} from "@/lib/portfolio/portfolio";

export const dynamic = "force-dynamic";

const ROLES = ["STUDENT", "TEACHER"];

/**
 * GET — the signed-in student's or teacher's own portfolio entries, newest
 * first. POST — add one (it starts SELF_ADDED). Students who left their school
 * (lifelong mode) and teachers with no current school use it too.
 */
export const GET = defineRoute({ roles: ROLES, errorMessage: "Failed to load your portfolio" }, async ({ session }) => {
  const owner = await resolvePortfolioOwner(session);
  const rows = await PortfolioEntry.find({ ...owner.filter, isDeleted: { $ne: true } })
    .populate("verification.teacher", "name")
    .populate("verification.school", "schoolName name")
    .sort({ startDate: -1, createdAt: -1 })
    .lean();
  return successResponse(200, "Portfolio loaded", { entries: rows.map(serializePortfolioEntry) });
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
  const entry = await PortfolioEntry.create({ ...entryValue, media, ...owner.filter, ownerType: owner.ownerType });
  return successResponse(201, "Added to your portfolio", { entry: serializePortfolioEntry(entry.toObject()) });
});
