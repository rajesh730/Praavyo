import MediaAsset from "@/models/MediaAsset";
import { deleteMediaAssets } from "@/lib/media/mediaCleanup";

const idOf = (image) => String(image?.asset || image?.id || "");

/** A writing's one picture, its cover: it must be the student's own upload. */
export async function resolveWritingCover({ coverImage, studentId, schoolId, writingId }) {
  if (!coverImage) return null;
  const id = idOf(coverImage);
  if (!/^[0-9a-f]{24}$/i.test(id)) throw new Error("The cover image is invalid.");

  const own = { _id: id, ownerStudent: studentId };
  const asset = await MediaAsset.findOne({
    ...own,
    // Writing without a school: the owner check above is enough.
    ...(schoolId ? { school: schoolId } : {}),
    purpose: "WRITING_IMAGE",
    status: "READY",
  }).lean();
  if (!asset) throw new Error("The cover image does not belong to this student.");
  if (writingId) await MediaAsset.updateOne(own, { $set: { writing: writingId } });

  return {
    asset: id,
    url: `/api/media/r2/${id}`,
    altText: String(coverImage.altText || "").trim().slice(0, 240),
  };
}

export async function cleanupRemovedWritingMedia({ previousCover = null, nextCover = null, studentId, writingId }) {
  const removed = idOf(previousCover);
  if (!removed || removed === idOf(nextCover)) return;
  await deleteMediaAssets({
    _id: { $in: [removed] },
    ownerStudent: studentId,
    writing: writingId,
    purpose: "WRITING_IMAGE",
  });
}
