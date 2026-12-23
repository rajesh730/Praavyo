import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import "@/models/Teacher";
import "@/models/User";
import {
  cleanPortfolioInput,
  portfolioContentChanged,
  resolvePortfolioOwner,
  serializePortfolioEntry,
  resolvePortfolioMedia,
} from "@/lib/portfolio/portfolio";
import { attachCertificates } from "@/lib/portfolio/portfolioCertificates";

export const dynamic = "force-dynamic";

const ROLES = ["STUDENT", "TEACHER"];

// The owner's own, not removed, entry, or a 404 (never "someone else's").
async function findOwnEntry(session, id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw new APIError("Entry not found", 404, "NOT_FOUND");
  const owner = await resolvePortfolioOwner(session);
  const entry = await PortfolioEntry.findOne({ _id: id, ...owner.filter, isDeleted: { $ne: true } });
  if (!entry) throw new APIError("Entry not found", 404, "NOT_FOUND");
  return { entry, owner };
}

/**
 * PATCH — edit an entry. Changing what a verifier vouched for (title, dates,
 * organisation…) clears the verification, including a pending request: the
 * entry goes back to SELF_ADDED and can be sent for verification again.
 * On an entry made from a certificate only the owner's own words change; the
 * rest belongs to the certificate.
 */
export const PATCH = defineRoute({ roles: ROLES, errorMessage: "Failed to save the entry" }, async ({ request, session, params }) => {
  const { entry, owner } = await findOwnEntry(session, params.id);
  const body = await request.json().catch(() => null);
  if (entry.certificate) {
    const { value, error } = cleanPortfolioInput({ ...body, title: entry.title });
    if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
    entry.set({ description: value.description });
    const [filled] = await attachCertificates([entry.toObject()]);
    if (!filled) throw new APIError("This certificate is no longer valid", 400, "CERTIFICATE_INVALID");
    await entry.save();
    return successResponse(200, "Entry saved", { entry: serializePortfolioEntry(filled) });
  }

  const { value, error } = cleanPortfolioInput(body);
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");

  const media = await resolvePortfolioMedia(owner, value.mediaIds);
  const { mediaIds: _mediaIds, ...entryValue } = value;
  const next = { ...entryValue, media };
  const changed = portfolioContentChanged(entry, next);
  entry.set(next);
  if (changed && entry.verification?.status !== "NONE") {
    entry.verification = { status: "NONE" };
  }
  await entry.save();
  await entry.populate([
    { path: "verification.teacher", select: "name" },
    { path: "verification.school", select: "schoolName name" },
  ]);
  return successResponse(200, changed ? "Entry saved" : "No changes", {
    entry: serializePortfolioEntry(entry.toObject()),
  });
});

/** DELETE — remove an entry from the portfolio (kept, marked removed). */
export const DELETE = defineRoute({ roles: ROLES, errorMessage: "Failed to remove the entry" }, async ({ session, params }) => {
  const { entry } = await findOwnEntry(session, params.id);
  entry.isDeleted = true;
  entry.deletedAt = new Date();
  // A removed entry can no longer be verified through an old link.
  if (entry.verification?.status === "REQUESTED") entry.verification = { status: "NONE" };
  await entry.save();
  return successResponse(200, "Removed from your portfolio", { id: String(entry._id) });
});
