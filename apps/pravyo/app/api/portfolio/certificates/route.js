import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import { MAX_PORTFOLIO_ENTRIES, portfolioVisibility, resolvePortfolioOwner } from "@/lib/portfolio/portfolio";
import { listOwnCertificates } from "@/lib/portfolio/portfolioCertificates";

export const dynamic = "force-dynamic";

const ROLES = ["STUDENT", "TEACHER"];

const addedIds = async (owner) =>
  new Set((await PortfolioEntry.distinct("certificate", { ...owner.filter, isDeleted: { $ne: true } })).filter(Boolean).map(String));

/** GET — the owner's Praavyo certificates, and which are in the portfolio. */
export const GET = defineRoute({ roles: ROLES, errorMessage: "Failed to load your certificates" }, async ({ session }) => {
  const owner = await resolvePortfolioOwner(session);
  const [certificates, added] = await Promise.all([listOwnCertificates(owner.filter), addedIds(owner)]);
  return successResponse(200, "Certificates loaded", {
    certificates: certificates.map(({ id, kind, customKind, title, organisation, date }) => ({ id, kind, customKind, title, organisation, date, added: added.has(id) })),
  });
});

/** POST — { certificateIds } — add them, as visible as the rest of the portfolio. */
export const POST = defineRoute({ roles: ROLES, errorMessage: "Failed to add the certificate" }, async ({ request, session }) => {
  const owner = await resolvePortfolioOwner(session);
  const body = await request.json().catch(() => null);
  const wanted = new Set((Array.isArray(body?.certificateIds) ? body.certificateIds : []).map(String));
  if (!wanted.size) throw new APIError("Choose a certificate", 400, "VALIDATION_ERROR");

  // Looked up among the owner's own valid certificates, never by id alone.
  const [certificates, added] = await Promise.all([listOwnCertificates(owner.filter), addedIds(owner)]);
  const chosen = certificates.filter((row) => wanted.has(row.id));
  if (chosen.length !== wanted.size) throw new APIError("Certificate not found", 404, "NOT_FOUND");
  const fresh = chosen.filter((row) => !added.has(row.id));

  const count = await PortfolioEntry.countDocuments({ ...owner.filter, isDeleted: { $ne: true } });
  if (count + fresh.length > MAX_PORTFOLIO_ENTRIES) {
    throw new APIError(`A portfolio holds up to ${MAX_PORTFOLIO_ENTRIES} entries. Remove one to add another.`, 400, "LIMIT_REACHED");
  }

  const visibility = await portfolioVisibility(owner);
  for (const row of fresh) {
    try {
      await PortfolioEntry.create({
        ...owner.filter,
        ownerType: owner.ownerType,
        visibility,
        certificate: row.id,
        kind: row.kind,
        title: String(row.title).slice(0, 120),
        organisation: String(row.organisation).slice(0, 120),
        startDate: row.date,
      });
    } catch (error) {
      // Tapped twice: the unique index already holds it.
      if (error?.code !== 11000) throw error;
    }
  }
  return successResponse(201, "Added to your portfolio", { added: fresh.length });
});
