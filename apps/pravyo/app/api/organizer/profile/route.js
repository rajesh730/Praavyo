import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import MediaAsset from "@/models/MediaAsset";
import User from "@/models/User";
import { ORGANIZER_CARD_FIELDS } from "@/lib/talent/organizerBranding";
import { readSpecialities } from "@/lib/talent/specialities";
import { canonicalDistrict, provinceOfDistrict } from "@/lib/location/nepalLocations";
import { parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";
import { deleteMediaAssets } from "@/lib/media/mediaCleanup";

export const dynamic = "force-dynamic";

function assetIdFromUrl(value) {
  const url = String(value || "").trim();
  if (!url) return null;
  const match = url.match(/^\/api\/media\/r2\/([a-f0-9]{24})$/i);
  return match?.[1] || "invalid";
}

function serialize(user) {
  return {
    organizationName: user?.organizationName || "",
    organizationType: user?.organizationType || "",
    name: user?.name || "",
    logoUrl: user?.organizationLogoUrl || "",
    about: user?.organizationAbout || "",
    phone: user?.phone || "",
    email: user?.email || "",
    website: user?.website || "",
    district: user?.district || "",
    municipality: user?.municipality || "",
    specialities: [...(user?.organizationSpecialities || [])],
    mapUrl: user?.organizationMapUrl || "",
  };
}

const clean = (value, max) => String(value || "").replace(/[^\S\n]+/g, " ").trim().slice(0, max);

/** Only what the organisation may change itself; Praavyo checked its name and type. */
function detailsFrom(body) {
  const about = clean(body.about, 800);
  const name = clean(body.name, 120);
  const phone = clean(body.phone, 40);
  const website = clean(body.website, 300);
  const district = canonicalDistrict(body.district);
  if (!name) throw new APIError("Write who schools should ask for.", 400, "VALIDATION_ERROR");
  if (!/^\+?[\d\s-]{7,20}$/.test(phone)) throw new APIError("Write a phone number schools can call.", 400, "VALIDATION_ERROR");
  if (website && !/^https?:\/\/[^\s]+$/i.test(website)) throw new APIError("The website must start with http:// or https://", 400, "VALIDATION_ERROR");
  if (!district) throw new APIError("Choose your district from the list.", 400, "VALIDATION_ERROR");
  // Left out of the request means unchanged, not removed.
  const more = {};
  if (body.specialities !== undefined) more.organizationSpecialities = readSpecialities(body.specialities);
  if (body.mapUrl !== undefined) {
    const { url, error } = parseGoogleMapEmbed(body.mapUrl);
    if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
    more.organizationMapUrl = url;
  }
  return { ...more, organizationAbout: about, name, phone, website, district, province: provinceOfDistrict(district), municipality: clean(body.municipality, 120) };
}

/** GET: the signed-in organiser's name and logo (sidebar, settings). */
export const GET = defineRoute(
  { roles: ["ORGANIZER"], errorMessage: "Failed to load organiser profile" },
  async ({ session }) => {
    const user = await User.findById(session.user.id)
      .select(ORGANIZER_CARD_FIELDS)
      .lean();
    return successResponse(200, "Organiser profile loaded", { profile: serialize(user) });
  }
);

/**
 * PATCH { details }: about, contact person, phone, website and place.
 * PATCH { logoUrl }: set or clear the organiser's logo. The logo must be an
 * ORGANIZER_LOGO image this organiser uploaded (/api/media/upload). A replaced
 * logo's file is removed, like a school's replaced logo.
 */
export const PATCH = defineRoute(
  { roles: ["ORGANIZER"], errorMessage: "Failed to update organiser logo" },
  async ({ request, session }) => {
    const body = await request.json().catch(() => ({}));
    if (body?.details) {
      const saved = await User.findOneAndUpdate(
        { _id: session.user.id, role: "ORGANIZER" },
        { $set: detailsFrom(body.details) },
        { new: true, runValidators: true, projection: ORGANIZER_CARD_FIELDS }
      ).lean();
      return successResponse(200, "Details saved", { profile: serialize(saved) });
    }
    const logoUrl = String(body?.logoUrl || "").trim();
    const assetId = assetIdFromUrl(logoUrl);
    if (assetId === "invalid" || (assetId && !mongoose.Types.ObjectId.isValid(assetId))) {
      throw new APIError("Choose a logo uploaded through this form.", 400, "VALIDATION_ERROR");
    }
    if (assetId) {
      const ownsAsset = await MediaAsset.exists({
        _id: assetId,
        school: session.user.id,
        purpose: "ORGANIZER_LOGO",
        visibility: "PUBLIC",
        status: "READY",
      });
      if (!ownsAsset) throw new APIError("This logo does not belong to your organisation.", 400, "VALIDATION_ERROR");
    }

    const previous = await User.findById(session.user.id).select("organizationLogoUrl").lean();
    const user = await User.findByIdAndUpdate(
      session.user.id,
      { $set: { organizationLogoUrl: logoUrl } },
      { new: true, projection: ORGANIZER_CARD_FIELDS }
    ).lean();

    const previousAssetId = assetIdFromUrl(previous?.organizationLogoUrl);
    if (previousAssetId && previousAssetId !== "invalid" && previousAssetId !== assetId) {
      await deleteMediaAssets({ _id: previousAssetId, school: session.user.id, purpose: "ORGANIZER_LOGO" });
    }

    return successResponse(200, logoUrl ? "Logo updated" : "Logo removed", { profile: serialize(user) });
  }
);
