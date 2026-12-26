import { randomUUID } from "node:crypto";
import { deleteMediaAssets } from "@/lib/media/mediaCleanup";
import { bucketForVisibility, getR2Object, isR2Configured, putR2Object } from "@/lib/media/r2Storage";
import { isWebP } from "@/lib/media/webp";
import MediaAsset from "@/models/MediaAsset";

/**
 * The logo an organisation sends with its application. The form is open to
 * anyone, so the picture stays private, for Super Admin only, until the
 * organisation is approved. Declined, it is deleted.
 */
export const APPLICATION_LOGO_BYTES = 300_000;
const PURPOSE = "ORGANIZER_LOGO";
const START = "data:image/webp;base64,";

/** The picture in a request: its bytes, null when none was sent, or false when it cannot be used. */
export function readApplicationLogo(value) {
  if (!value) return null;
  if (typeof value !== "string" || !value.startsWith(START) || value.length > START.length + APPLICATION_LOGO_BYTES * 1.4) return false;
  const buffer = Buffer.from(value.slice(START.length), "base64");
  return buffer.length <= APPLICATION_LOGO_BYTES && isWebP(buffer) ? buffer : false;
}

async function store({ key, body, visibility, ...asset }) {
  await putR2Object({ key, body, contentType: "image/webp", visibility });
  return MediaAsset.create({ ...asset, purpose: PURPOSE, visibility, storageKey: key, bucket: bucketForVisibility(visibility), mimeType: "image/webp", sizeBytes: body.length });
}

/** Keeps the logo with its application. Null when it could not be saved: the application counts without it. */
export async function keepApplicationLogo(applicationId, body) {
  try {
    if (!isR2Configured()) return null;
    const asset = await store({ key: `organizers/applications/${applicationId}/${randomUUID()}.webp`, body, visibility: "PRIVATE", uploadedBy: applicationId });
    return asset._id;
  } catch (error) {
    console.error("[applicationLogo] not saved:", error.message);
    return null;
  }
}

/** On approval: a public copy that belongs to the new account. Gives its address, or "" when that failed. */
export async function publishApplicationLogo(assetId, organizerId) {
  try {
    const kept = await MediaAsset.findOne({ _id: assetId, purpose: PURPOSE, visibility: "PRIVATE", status: "READY" }).lean();
    if (!kept) return "";
    const body = Buffer.from(await (await getR2Object(kept)).Body.transformToByteArray());
    const asset = await store({ key: `organizers/${organizerId}/${PURPOSE.toLowerCase()}/${randomUUID()}.webp`, body, visibility: "PUBLIC", school: organizerId, uploadedBy: organizerId });
    await dropApplicationLogo(assetId);
    return `/api/media/r2/${asset._id}`;
  } catch (error) {
    console.error("[applicationLogo] not published:", error.message);
    return "";
  }
}

export const dropApplicationLogo = (assetId) => deleteMediaAssets({ _id: assetId, purpose: PURPOSE, visibility: "PRIVATE" });
