import { lockMessage, photoLock } from "@/lib/students/photoLock";
import { randomUUID } from "node:crypto";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import { bucketForVisibility, isR2Configured, putR2Object } from "@/lib/media/r2Storage";
import { isWebP } from "@/lib/media/webp";
import MediaAsset from "@/models/MediaAsset";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import { buildEventStudentLookupForSession, buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { errorResponse, successResponse, validationError } from "@/lib/infrastructure/apiResponse";

const TOPIC_GIVERS = ["SCHOOL_ADMIN", "TEACHER", "ORGANIZER", "SUPER_ADMIN"];

const PURPOSES = {
  SCHOOL_LOGO: { role: "SCHOOL_ADMIN", visibility: "PUBLIC", maxBytes: 800_000 },
  SCHOOL_COVER: { role: "SCHOOL_ADMIN", visibility: "PUBLIC", maxBytes: 1_500_000 },
  // Printed on the right of every report card; guardians load it too.
  REPORT_CARD_IMAGE: { role: "SCHOOL_ADMIN", visibility: "PUBLIC", maxBytes: 800_000 },
  WRITING_IMAGE: { role: "STUDENT", visibility: "PRIVATE", maxBytes: 1_200_000 },
  PORTFOLIO_IMAGE: { role: "STUDENT_OR_TEACHER", visibility: "PRIVATE", maxBytes: 1_500_000 },
  // At a school, seen by others only after approval (lib/students/studentPhotos.js).
  PROFILE_PHOTO: { role: "STUDENT", visibility: "PRIVATE", maxBytes: 400_000 },
  // School Gallery photos, served to the school's own website.
  GALLERY_IMAGE: { role: "SCHOOL_ADMIN", visibility: "PUBLIC", maxBytes: 1_200_000 },
  // A talent organiser's logo, on its events and certificates. The asset's
  // `school` field holds the organiser's own account id.
  ORGANIZER_LOGO: { role: "ORGANIZER", visibility: "PUBLIC", maxBytes: 800_000 },
  // The cover and the photos of its public profile.
  ORGANIZER_COVER: { role: "ORGANIZER", visibility: "PUBLIC", maxBytes: 1_500_000 },
  // The picture of a research topic (lib/khoj/topicDesk.js).
  KHOJ_IMAGE: { roles: TOPIC_GIVERS, visibility: "PUBLIC", maxBytes: 1_200_000 },
  ORGANIZER_PHOTO: { role: "ORGANIZER", visibility: "PUBLIC", maxBytes: 1_200_000 },
};

function uploadFailureResponse(error) {
  const code = String(error?.name || error?.Code || error?.code || "");
  const status = Number(error?.$metadata?.httpStatusCode || 0);

  if (code === "NoSuchBucket") {
    return errorResponse(
      503,
      "The configured R2 bucket was not found. Check the bucket name in Vercel.",
      "STORAGE_BUCKET_NOT_FOUND"
    );
  }
  if (code === "AccessDenied" || status === 403) {
    return errorResponse(
      503,
      "R2 denied the upload. Give the R2 access key Object Read & Write permission for this bucket.",
      "STORAGE_ACCESS_DENIED"
    );
  }
  if (
    ["InvalidAccessKeyId", "SignatureDoesNotMatch", "InvalidToken"].includes(code) ||
    status === 401
  ) {
    return errorResponse(
      503,
      "R2 credentials or the S3 endpoint do not match. Check the Access Key ID, Secret Access Key, and endpoint in Vercel.",
      "STORAGE_CREDENTIALS_INVALID"
    );
  }
  if (error?.message === "R2_ENDPOINT_INVALID") {
    return errorResponse(
      503,
      "R2_ENDPOINT must be the HTTPS S3 endpoint from Cloudflare without a bucket name or extra path.",
      "STORAGE_ENDPOINT_INVALID"
    );
  }
  if (code === "AbortError" || code === "TimeoutError") {
    return errorResponse(
      504,
      "R2 did not respond in time. Check that R2_ENDPOINT is the S3 endpoint for the same account as the access key.",
      "STORAGE_TIMEOUT"
    );
  }
  if (
    ["ValidationError", "MongoServerError", "MongooseError"].includes(code)
  ) {
    return errorResponse(
      500,
      "The image reached storage, but its media record could not be saved.",
      "MEDIA_RECORD_FAILED"
    );
  }

  return errorResponse(
    502,
    "The image could not be stored. Check the R2 endpoint, bucket names, and token permissions.",
    "STORAGE_UPLOAD_FAILED"
  );
}

export async function POST(request) {
  try {
    const { session, error } = await requireApiSession();
    if (error) return error;
    const form = await request.formData().catch(() => null);
    if (!form) return validationError("Expected an image upload.");

    const purpose = String(form.get("purpose") || "").toUpperCase();
    const policy = PURPOSES[purpose];
    const portfolioUpload = purpose === "PORTFOLIO_IMAGE";
    const roles = policy?.roles || (portfolioUpload ? ["STUDENT", "TEACHER"] : [policy?.role]);
    if (!policy || !roles.includes(session.user.role)) {
      return errorResponse(403, "You cannot upload this type of image.", "FORBIDDEN");
    }
    if (!isR2Configured()) {
      return errorResponse(503, "R2 storage is not configured.", "STORAGE_NOT_CONFIGURED");
    }

    const file = form.get("file");
    if (!file || typeof file.arrayBuffer !== "function") {
      return validationError("No image received.");
    }
    if (file.type !== "image/webp" || file.size < 1 || file.size > policy.maxBytes) {
      return validationError("Upload a compressed WebP image within the allowed size.");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!isWebP(buffer)) return validationError("The uploaded file is not a valid WebP image.");

    await connectDB();
    let school = session.user.id;
    let ownerStudent = null;
    let ownerTeacher = null;
    if (session.user.role === "STUDENT") {
      // Writing: students at a school or with none yet. The portfolio and
      // the profile photo are the student's own, also after leaving school.
      const lookup = portfolioUpload || purpose === "PROFILE_PHOTO" ? buildOwnRecordsLookupForSession : buildEventStudentLookupForSession;
      const student = await Student.findOne(lookup(session))
        .select("_id school status")
        .lean();
      if (!student) return errorResponse(404, "Student profile not found.");
      const lock = purpose === "PROFILE_PHOTO" ? await photoLock(student) : null;
      if (lock) return errorResponse(403, lockMessage(lock), "PHOTO_LOCKED");
      school = student.school || null;
      ownerStudent = student._id;
    } else if (portfolioUpload && session.user.role === "TEACHER") {
      const teacher = await Teacher.findOne({ _id: session.user.id, isDeleted: { $ne: true } })
        .select("_id school")
        .lean();
      if (!teacher) return errorResponse(404, "Teacher profile not found.");
      school = teacher.school || null;
      ownerTeacher = teacher._id;
    }

    const extension = "webp";
    if (purpose === "KHOJ_IMAGE" && session.user.role !== "SCHOOL_ADMIN") school = null;
    const key = purpose === "KHOJ_IMAGE"
      ? `topics/${session.user.id}/${randomUUID()}.${extension}`
      : policy.role === "ORGANIZER"
      ? `organizers/${school}/${purpose.toLowerCase()}/${randomUUID()}.${extension}`
      : school
        ? `schools/${school}/${purpose.toLowerCase()}/${randomUUID()}.${extension}`
        : `people/${ownerStudent || ownerTeacher}/${purpose.toLowerCase()}/${randomUUID()}.${extension}`;
    await putR2Object({
      key,
      body: buffer,
      contentType: file.type,
      visibility: policy.visibility,
    });

    const asset = await MediaAsset.create({
      school,
      ownerStudent,
      ownerTeacher,
      purpose,
      visibility: policy.visibility,
      storageKey: key,
      bucket: bucketForVisibility(policy.visibility),
      mimeType: file.type,
      sizeBytes: file.size,
      width: Number(form.get("width")) || 0,
      height: Number(form.get("height")) || 0,
      originalName: String(form.get("originalName") || "").slice(0, 255),
      uploadedBy: session.user.id,
    });

    return successResponse(201, "Image uploaded", {
      asset: {
        id: String(asset._id),
        url: `/api/media/r2/${asset._id}`,
        width: asset.width,
        height: asset.height,
        sizeBytes: asset.sizeBytes,
      },
    });
  } catch (uploadError) {
    console.error("Media upload failed:", uploadError);
    return uploadFailureResponse(uploadError);
  }
}
