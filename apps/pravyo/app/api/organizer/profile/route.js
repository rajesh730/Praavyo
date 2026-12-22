import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import MediaAsset from "@/models/MediaAsset";
import User from "@/models/User";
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
  };
}

/** GET: the signed-in organiser's name and logo (sidebar, settings). */
export const GET = defineRoute(
  { roles: ["ORGANIZER"], errorMessage: "Failed to load organiser profile" },
  async ({ session }) => {
    const user = await User.findById(session.user.id)
      .select("name organizationName organizationType organizationLogoUrl")
      .lean();
    return successResponse(200, "Organiser profile loaded", { profile: serialize(user) });
  }
);

/**
 * PATCH { logoUrl }: set or clear the organiser's logo. The logo must be an
 * ORGANIZER_LOGO image this organiser uploaded (/api/media/upload). A replaced
 * logo's file is removed, like a school's replaced logo.
 */
export const PATCH = defineRoute(
  { roles: ["ORGANIZER"], errorMessage: "Failed to update organiser logo" },
  async ({ request, session }) => {
    const body = await request.json().catch(() => ({}));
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
      { new: true, projection: "name organizationName organizationType organizationLogoUrl" }
    ).lean();

    const previousAssetId = assetIdFromUrl(previous?.organizationLogoUrl);
    if (previousAssetId && previousAssetId !== "invalid" && previousAssetId !== assetId) {
      await deleteMediaAssets({ _id: previousAssetId, school: session.user.id, purpose: "ORGANIZER_LOGO" });
    }

    return successResponse(200, logoUrl ? "Logo updated" : "Logo removed", { profile: serialize(user) });
  }
);
