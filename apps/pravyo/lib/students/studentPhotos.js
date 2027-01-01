import mongoose from "mongoose";
import MediaAsset from "@/models/MediaAsset";
import ParentStudentLink from "@/models/ParentStudentLink";
import SchoolConfig from "@/models/SchoolConfig";
import Student from "@/models/Student";
import UserNotification from "@/models/UserNotification";
import { recordActivity, actorFrom } from "@pravyo/db/platformTracking";
import { HIDDEN_FROM_PUBLIC_STATUSES, LIFELONG_STATUSES } from "@pravyo/db/studentStatus";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { deleteMediaAssets } from "@/lib/media/mediaCleanup";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";
import { mayOpenProfile } from "@/lib/public/signedInReader";
import { lockMessage, photoLock } from "@/lib/students/photoLock";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";

/**
 * A student's profile photo.
 *
 * `photoUrl` is the photo others may see. At a school a new one waits in
 * `photoRequest`, seen only by the student and the school that approves it.
 * Without a school it is on the profile at once (owner, 2026-12-26); Praavyo
 * only decides photos sent before that. Removing a photo never waits.
 */
const PAGE_SIZE = 24;
const NO_APPROVAL = ["INDEPENDENT", ...LIFELONG_STATUSES];
const MAX_AT_ONCE = 50;
const urlOf = (assetId) => `/api/media/r2/${assetId}`;
const assetIdIn = (url) => /^\/api\/media\/r2\/([a-f0-9]{24})$/i.exec(String(url || ""))?.[1] || null;

/** Photos this person decides about. The school's list is its roster only. */
export function waitingPhotosQuery(session) {
  const waiting = { "photoRequest.status": "PENDING", isDeleted: { $ne: true } };
  return session.user.role === "SUPER_ADMIN"
    ? { ...waiting, status: { $in: NO_APPROVAL } }
    : { ...waiting, status: "ACTIVE", school: session.user.id };
}

export function serializeOwnPhoto(student) {
  const request = student?.photoRequest;
  return {
    url: student?.photoUrl || "",
    request: request?.asset ? { url: urlOf(request.asset), status: request.status, reason: request.reason || "" } : null,
  };
}

async function ownStudent(session) {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select("_id status school photoUrl photoRequest").lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return student;
}

export async function getOwnPhoto(session) {
  const student = await ownStudent(session);
  return { ...serializeOwnPhoto(student), lock: await photoLock(student) };
}

const removeFiles = async (student, ids) => {
  const wanted = ids.filter(Boolean);
  if (wanted.length) await deleteMediaAssets({ _id: { $in: wanted }, ownerStudent: student._id, purpose: "PROFILE_PHOTO" });
};

/** The student sends a photo they uploaded: for the school to approve, or without a school straight onto the profile. */
export async function sendOwnPhoto(session, assetId) {
  if (!mongoose.isValidObjectId(assetId)) throw new APIError("Choose a photo first.", 400, "VALIDATION_ERROR");
  const student = await ownStudent(session);
  const lock = await photoLock(student);
  if (lock) throw new APIError(lockMessage(lock), 403, "PHOTO_LOCKED");
  const asset = await MediaAsset.exists({ _id: assetId, ownerStudent: student._id, purpose: "PROFILE_PHOTO", status: "READY" });
  if (!asset || assetIdIn(student.photoUrl) === String(assetId)) throw new APIError("Choose the photo again.", 400, "VALIDATION_ERROR");
  if (NO_APPROVAL.includes(student.status)) {
    const photoUrl = urlOf(assetId);
    await Student.updateOne({ _id: student._id }, { $set: { photoUrl }, $unset: { photoRequest: 1 } });
    await removeFiles(student, [assetIdIn(student.photoUrl), student.photoRequest?.asset].filter((id) => id && String(id) !== String(assetId)));
    return serializeOwnPhoto({ photoUrl });
  }
  const photoRequest = { asset: assetId, status: "PENDING", reason: "", requestedAt: new Date() };
  await Student.updateOne({ _id: student._id }, { $set: { photoRequest } });
  if (String(student.photoRequest?.asset || "") !== String(assetId)) await removeFiles(student, [student.photoRequest?.asset]);
  publishWorkIndicatorsUpdate("student-photo-sent", { studentId: String(student._id) });
  return serializeOwnPhoto({ ...student, photoRequest });
}

/** Take the photo away at once, with any that is still waiting. */
export async function removeOwnPhoto(session) {
  const student = await ownStudent(session);
  await Student.updateOne({ _id: student._id }, { $set: { photoUrl: "" }, $unset: { photoRequest: 1 } });
  await removeFiles(student, [assetIdIn(student.photoUrl), student.photoRequest?.asset]);
  publishWorkIndicatorsUpdate("student-photo-removed", { studentId: String(student._id) });
  return { ...serializeOwnPhoto(null), lock: await photoLock(student) };
}

// ---------------------------------------------------------------- approval

export async function listWaitingPhotos(session) {
  const query = waitingPhotosQuery(session);
  const [total, rows] = await Promise.all([
    Student.countDocuments(query),
    Student.find(query).select("name grade photoRequest").sort({ "photoRequest.requestedAt": 1, _id: 1 }).limit(PAGE_SIZE).lean(),
  ]);
  return {
    total,
    items: rows.map((row) => ({ studentId: String(row._id), name: row.name, grade: row.grade || "", assetId: String(row.photoRequest.asset), url: urlOf(row.photoRequest.asset) })),
  };
}

/**
 * APPROVE or RETURN the photos that were on the screen. Each is matched by its
 * picture, so one the student changed meanwhile is never approved unseen.
 */
export async function decidePhotos({ session, body, request }) {
  const action = String(body?.action || "").toUpperCase();
  if (!["APPROVE", "RETURN"].includes(action)) throw new APIError("Choose approve or return.", 400, "VALIDATION_ERROR");
  const approve = action === "APPROVE";
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : "";
  if (!approve && reason.length < 3) throw new APIError("Tell the student what to change.", 400, "VALIDATION_ERROR");
  const items = Array.isArray(body?.items) ? body.items : [];
  if (!items.length || items.length > MAX_AT_ONCE || items.some((item) => !mongoose.isValidObjectId(item?.studentId) || !mongoose.isValidObjectId(item?.assetId))) {
    throw new APIError("Reload the page and try again.", 400, "VALIDATION_ERROR");
  }

  let done = 0;
  for (const { studentId, assetId } of items) {
    const before = await Student.findOneAndUpdate(
      { ...waitingPhotosQuery(session), _id: studentId, "photoRequest.asset": assetId },
      approve
        ? { $set: { photoUrl: urlOf(assetId) }, $unset: { photoRequest: 1 } }
        : { $set: { "photoRequest.status": "RETURNED", "photoRequest.reason": reason } },
      { new: false }
    ).select("name photoUrl").lean();
    if (!before) continue;
    done += 1;
    if (approve) await removeFiles(before, [assetIdIn(before.photoUrl)]);
    await tellStudent(before._id, approve, reason);
    if (session.user.role === "SUPER_ADMIN") {
      await recordActivity({
        action: approve ? "PHOTO_APPROVED" : "PHOTO_RETURNED",
        actor: actorFrom(session),
        target: { type: "Student", id: before._id, name: before.name },
        summary: `${approve ? "Approved" : "Returned"} the profile photo of ${before.name}`,
        req: request,
      });
    }
  }
  if (!done) throw new APIError("These photos have changed. Reload and look again.", 409, "CHANGED");
  publishWorkIndicatorsUpdate("student-photos-decided", {});
  const word = done === 1 ? "photo" : "photos";
  const skipped = items.length - done;
  return `${done} ${word} ${approve ? "approved" : "returned"}.${skipped ? ` ${skipped} changed in the meantime and still need a look.` : ""}`;
}

/** Best-effort: a failed alert never undoes the decision. */
async function tellStudent(studentId, approved, reason) {
  try {
    const [alert] = await UserNotification.create([{
      targetRole: "STUDENT",
      recipientStudent: studentId,
      school: null,
      category: "GENERAL",
      title: approved ? "Your photo was approved" : "Please change your photo",
      message: approved ? "It is now on your profile." : reason,
      href: "/student/journey/manage",
      metadata: { action: approved ? "PHOTO_APPROVED" : "PHOTO_RETURNED" },
    }]);
    publishRealtimeEvent("student-notifications", { kind: "photo-decided", studentId: String(studentId) });
    await pushUserNotifications([alert]);
  } catch (error) {
    console.error("[studentPhotos] student alert failed:", error.message);
  }
}

// ------------------------------------------------------------ who may see it

/** Anyone may open the approved photo while the student's profile is public. */
export async function isPublicPhoto(asset) {
  return Boolean(
    await Student.exists({
      _id: asset.ownerStudent,
      photoUrl: urlOf(asset._id),
      isDeleted: { $ne: true },
      status: { $nin: HIDDEN_FROM_PUBLIC_STATUSES },
      "publicProfile.visibility": "PUBLIC",
    })
  );
}

/**
 * Stricter than other private pictures: classmates only once the student opens
 * the profile to everyone on Praavyo. The student, their
 * current school and Praavyo see any of them; a linked guardian sees the
 * approved photo unless the school switched photos off in the Parent App.
 */
export async function canSeePhoto(session, asset) {
  const role = session?.user?.role;
  if (role === "SUPER_ADMIN") return true;
  // The student opened their profile to everyone on Praavyo.
  if (await mayOpenProfile(session, asset.ownerStudent, { photoUrl: urlOf(asset._id) })) return true;
  if (role === "STUDENT") return Boolean(await Student.exists({ ...buildOwnRecordsLookupForSession(session), _id: asset.ownerStudent }));
  if (role === "SCHOOL_ADMIN") return Boolean(await Student.exists({ _id: asset.ownerStudent, school: session.user.id, isDeleted: { $ne: true } }));
  if (role !== "PARENT") return false;
  const [link, student] = await Promise.all([
    ParentStudentLink.exists({ parent: session.user.id, student: asset.ownerStudent, status: "ACTIVE" }),
    Student.findOne({ _id: asset.ownerStudent, photoUrl: urlOf(asset._id) }).select("school").lean(),
  ]);
  if (!link || !student) return false;
  const config = student.school ? await SchoolConfig.findOne({ school: student.school }).select("allowStudentPhotoInParentApp").lean() : null;
  return config?.allowStudentPhotoInParentApp !== false;
}
