import { defineRoute } from "@/lib/routeHandler";
import { successResponse, APIError } from "@/lib/apiResponse";
import { applyRateLimit } from "@/lib/rateLimit";
import TalentOrganizerApplication from "@pravyo/db/models/TalentOrganizerApplication";
import { cleanTalentCategories, validTalentItem } from "@/lib/talentDiscovery";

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
  const district = clean(body?.district, 80);
  const purpose = clean(body?.purpose, 800);
  const website = clean(body?.website, 300);
  const evidenceUrl = clean(body?.evidenceUrl, 300);
  const interests = cleanTalentCategories(body?.interests);
  if (!organizationName || !organizationType || !contactName || !phone || !district || !purpose || !/^\S+@\S+\.\S+$/.test(email) || interests.length === 0) {
    throw new APIError("Complete the organisation, contact, location, purpose, and talent fields", 400, "VALIDATION_ERROR");
  }
  if (!validUrl(website) || !validUrl(evidenceUrl)) throw new APIError("Website and evidence must be valid http or https links", 400, "VALIDATION_ERROR");
  if (await TalentOrganizerApplication.exists({ email, status: "PENDING" })) throw new APIError("An application from this email is already under review", 409, "DUPLICATE_APPLICATION");

  const row = await TalentOrganizerApplication.create({ organizationName, organizationType, contactName, email, phone, district, purpose, interests, website, evidenceUrl });
  return successResponse(201, "Application submitted", { applicationId: String(row._id) });
});

