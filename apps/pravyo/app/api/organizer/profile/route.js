import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import MediaAsset from "@/models/MediaAsset";
import User from "@/models/User";
import { ORGANIZER_CARD_FIELDS } from "@/lib/talent/organizerBranding";
import { readSocialLinks } from "@/lib/talent/socialLinks";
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
    coverUrl: user?.organizationCoverUrl || "",
    photos: [...(user?.organizationPhotos || [])],
    social: readSocialLinks(user?.organizationSocial).links,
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
  if (body.social !== undefined) {
    const { links, error } = readSocialLinks(body.social);
    if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
    more.organizationSocial = links;
  }
  return { ...more, organizationAbout: about, name, phone, website, district, province: provinceOfDistrict(district), municipality: clean(body.municipality, 120) };
}

const MOST_PHOTOS = 12;

/** The id of a picture this organisation uploaded for this use, "" for none. Anything else is refused. */
async function ownPicture(url, purpose, organizer) {
  const id = assetIdFromUrl(url);
  if (!id) return "";
  if (id === "invalid") throw new APIError("Choose a picture uploaded through this form.", 400, "VALIDATION_ERROR");
  const owns = await MediaAsset.exists({ _id: id, school: organizer, purpose, visibility: "PUBLIC", status: "READY" });
  if (!owns) throw new APIError("This picture does not belong to your organisation.", 400, "VALIDATION_ERROR");
  return id;
}

const change = (filter, update) => User.findOneAndUpdate({ role: "ORGANIZER", ...filter }, update, { new: true, projection: ORGANIZER_CARD_FIELDS }).lean();

/** Set or clear the logo or the cover. The file it replaces is deleted. */
async function setPicture(organizer, field, purpose, value) {
  const url = String(value || "").trim();
  const id = await ownPicture(url, purpose, organizer);
  const previous = await User.findById(organizer).select(field).lean();
  const user = await change({ _id: organizer }, { $set: { [field]: url } });
  const old = assetIdFromUrl(previous?.[field]);
  if (old && old !== "invalid" && old !== id) await deleteMediaAssets({ _id: old, school: organizer, purpose });
  return user;
}

async function addPhoto(organizer, url) {
  const id = await ownPicture(url, "ORGANIZER_PHOTO", organizer);
  if (!id) throw new APIError("Choose a photo.", 400, "VALIDATION_ERROR");
  const user = await change({ _id: organizer, [`organizationPhotos.${MOST_PHOTOS - 1}`]: { $exists: false } }, { $addToSet: { organizationPhotos: url } });
  if (user) return user;
  await deleteMediaAssets({ _id: id, school: organizer, purpose: "ORGANIZER_PHOTO" });
  throw new APIError(`You can show ${MOST_PHOTOS} photos. Delete one first.`, 409, "PHOTOS_FULL");
}

async function removePhoto(organizer, url) {
  const user = await change({ _id: organizer, organizationPhotos: url }, { $pull: { organizationPhotos: url } });
  if (!user) throw new APIError("This photo is already deleted. Refresh the page.", 404, "NOT_FOUND");
  const id = assetIdFromUrl(url);
  if (id && id !== "invalid") await deleteMediaAssets({ _id: id, school: organizer, purpose: "ORGANIZER_PHOTO" });
  return user;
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
 * PATCH { details }: about, contact person, phone, website, social pages and place.
 * PATCH { logoUrl } or { coverUrl }: set or clear it. { addPhoto } or { removePhoto }: one photo.
 * A picture must be one this organiser uploaded for that use (/api/media/upload).
 */
export const PATCH = defineRoute(
  { roles: ["ORGANIZER"], errorMessage: "Failed to update organiser profile" },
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
    const organizer = session.user.id;
    let user;
    if (body?.addPhoto !== undefined) user = await addPhoto(organizer, String(body.addPhoto));
    else if (body?.removePhoto !== undefined) user = await removePhoto(organizer, String(body.removePhoto));
    else if (body?.coverUrl !== undefined) user = await setPicture(organizer, "organizationCoverUrl", "ORGANIZER_COVER", body.coverUrl);
    else if (body?.logoUrl !== undefined) user = await setPicture(organizer, "organizationLogoUrl", "ORGANIZER_LOGO", body.logoUrl);
    else throw new APIError("Nothing to save.", 400, "VALIDATION_ERROR");
    return successResponse(200, "Profile saved", { profile: serialize(user) });
  }
);
