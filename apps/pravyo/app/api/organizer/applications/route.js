import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import TalentOrganizerApplication from "@pravyo/db/models/TalentOrganizerApplication";
import { resolveTalentCategories } from "@/lib/talent/talentCatalog";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { notifyAdminsOfApplication } from "@/lib/notifications/organizerNotifications";
import { keepApplicationLogo, readApplicationLogo } from "@/lib/media/applicationLogo";
import { canonicalDistrict } from "@/lib/location/nepalLocations";

export const dynamic = "force-dynamic";

function clean(value, max) { return String(value || "").replace(/\s+/g, " ").trim().slice(0, max); }
function validUrl(value) { return !value || /^https?:\/\/[^\s]+$/i.test(value); }

export const POST = defineRoute({ roles: null, errorMessage: "Failed to submit organiser application" }, async ({ request }) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rate = await applyRateLimit({ key: `organizer-application:${ip}`, windowMs: 10 * 60 * 1000, max: 5 });
  if (!rate.ok) throw new APIError(`Too many applications. Try again in ${rate.retryAfter} seconds.`, 429, "RATE_LIMITED");

  const body = await request.json().catch(() => null);
  const organizationName = clean(body?.organizationName, 160);
  const organizationType = clean(body?.organizationType, 80);
  const contactName = clean(body?.contactName, 120);
  const email = clean(body?.email, 180).toLowerCase();
  const phone = clean(body?.phone, 40);
  // One of Nepal's 77 districts, stored with its standard name.
  const district = canonicalDistrict(body?.district);
  const purpose = clean(body?.purpose, 800);
  const website = clean(body?.website, 300);
  const evidenceUrl = clean(body?.evidenceUrl, 300);
  const interests = await resolveTalentCategories(body?.interests);
  if (clean(body?.district, 80) && !district) throw new APIError("Choose your district from the list", 400, "VALIDATION_ERROR");
  if (!organizationName || !organizationType || !contactName || !phone || !district || !purpose || !/^\S+@\S+\.\S+$/.test(email) || interests.length === 0) {
    throw new APIError("Complete the organisation, contact, location, purpose, and talent fields", 400, "VALIDATION_ERROR");
  }
  if (!validUrl(website) || !validUrl(evidenceUrl)) throw new APIError("Website and evidence must be valid http or https links", 400, "VALIDATION_ERROR");
  const logo = readApplicationLogo(body?.logo);
  if (logo === false) throw new APIError("This logo cannot be used. Choose another picture.", 400, "VALIDATION_ERROR");
  if (await TalentOrganizerApplication.exists({ email, status: "PENDING" })) throw new APIError("An application from this email is already under review", 409, "DUPLICATE_APPLICATION");

  const row = await TalentOrganizerApplication.create({ organizationName, organizationType, contactName, email, phone, district, purpose, interests, website, evidenceUrl });
  const logoAsset = logo && await keepApplicationLogo(row._id, logo);
  if (logoAsset) await TalentOrganizerApplication.updateOne({ _id: row._id }, { $set: { logoAsset } });
  runAfterResponse(() => notifyAdminsOfApplication({ id: row._id, organizationName, district }));
  return successResponse(201, "Application submitted", { applicationId: String(row._id), logoFailed: Boolean(logo && !logoAsset) });
});

