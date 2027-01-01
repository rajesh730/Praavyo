import mongoose from "mongoose";
import { requireApiSession, sameId } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import { getR2Object, isMissingR2ObjectError } from "@/lib/media/r2Storage";
import MediaAsset from "@/models/MediaAsset";
import ParentStudentLink from "@/models/ParentStudentLink";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { isOnPublicProfile } from "@/lib/writing/independentWriting";
import { mayOpenProfile } from "@/lib/public/signedInReader";
import { canSeePhoto, isPublicPhoto } from "@/lib/students/studentPhotos";

/** A picture in the portfolio of a public profile. */
async function isPublishedInPortfolio(assetId) {
  const entries = await PortfolioEntry.find({ media: assetId, isDeleted: { $ne: true } })
    .select("student teacher")
    .lean();
  const open = { isDeleted: { $ne: true }, "publicProfile.visibility": "PUBLIC" };
  const [students, teachers] = ["student", "teacher"].map((role) => entries.map((entry) => entry[role]).filter(Boolean));
  if (students.length && (await Student.exists({ ...open, _id: { $in: students }, status: { $nin: HIDDEN_FROM_PUBLIC_STATUSES } }))) return true;
  return Boolean(teachers.length && (await Teacher.exists({ ...open, _id: { $in: teachers } })));
}

async function canReadPrivate(session, asset) {
  if (!session?.user) return false;
  if (asset.purpose === "PROFILE_PHOTO") return canSeePhoto(session, asset);
  if (session.user.role === "SUPER_ADMIN") return true;
  if (asset.purpose === "PORTFOLIO_IMAGE") {
    // On a profile that is open to everyone on Praavyo.
    const entries = await PortfolioEntry.find({ media: asset._id, isDeleted: { $ne: true } }).select("student").lean();
    if (await mayOpenProfile(session, entries.map((entry) => entry.student))) return true;
  }
  if (session.user.role === "SCHOOL_ADMIN") {
    return String(asset.school) === String(session.user.id);
  }
  if (session.user.role === "STUDENT") {
    const student = await Student.findOne(buildOwnRecordsLookupForSession(session))
      .select("_id school status")
      .lean();
    // Their own picture always; the school's only while they study there.
    // sameId is false when either side is empty, so "no school" never matches.
    return Boolean(
      student &&
        (sameId(asset.ownerStudent, student._id) ||
          (student.status === "ACTIVE" && sameId(asset.school, student.school)))
    );
  }
  if (session.user.role === "TEACHER") {
    return Boolean(String(asset.ownerTeacher) === String(session.user.id));
  }
  if (session.user.role === "PARENT" && asset.ownerStudent) {
    return Boolean(
      await ParentStudentLink.exists({
        parent: session.user.id,
        student: asset.ownerStudent,
        status: "ACTIVE",
        canViewPortfolio: true,
      })
    );
  }
  return false;
}

export async function GET(_request, { params }) {
  let asset = null;
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return new Response("Not found", { status: 404 });
    }
    await connectDB();
    asset = await MediaAsset.findOne({ _id: id, status: "READY" }).lean();
    if (!asset) return new Response("Not found", { status: 404 });

    const publiclyPublished = Boolean(
      asset.writing &&
        ((await SchoolMagazineArticle.exists({
          _id: asset.writing,
          isDeleted: { $ne: true },
          $or: [
            { isMagazinePublished: true },
            { isPublished: true },
            { isGlobalWallPublished: true },
            // On the school wall, which the school's own website also shows
            // (Website API writings): its images must load there.
            { status: { $in: ["SUBMITTED", "APPROVED"] }, showOnSchoolWall: { $ne: false } },
          ],
        })) || (await isOnPublicProfile(asset.writing)))
    );
    const permanentlyPublic = asset.visibility === "PUBLIC";
    const portfolioPublished = asset.purpose === "PORTFOLIO_IMAGE" && (await isPublishedInPortfolio(asset._id));
    const photoPublished = asset.purpose === "PROFILE_PHOTO" && (await isPublicPhoto(asset));
    const publicAccess = permanentlyPublic || publiclyPublished || portfolioPublished || photoPublished;

    if (!publicAccess) {
      const { session, error } = await requireApiSession();
      if (error) return error;
      if (!(await canReadPrivate(session, asset))) {
        return new Response("Unauthorized", { status: 401 });
      }
    }

    const object = await getR2Object(asset);
    return new Response(object.Body.transformToWebStream(), {
      headers: {
        "Content-Type": object.ContentType || asset.mimeType,
        "Content-Length": String(object.ContentLength || asset.sizeBytes),
        "Cache-Control":
          permanentlyPublic
            // Storage keys are UUIDs and never overwritten. A new upload has
            // a new URL, so public media can be cached at the browser and CDN
            // without serving a replacement image under an old URL.
            ? "public, max-age=31536000, immutable"
            // A writing asset can be public only because its article is
            // published. Its access must be rechecked after an unpublish.
          : publicAccess
              ? "public, max-age=0, must-revalidate"
            : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (readError) {
    // A missing object is only reported, never "cleaned up". This database is
    // shared by every deployment and by local dev, and each may point at a
    // different bucket (or briefly fail). Marking the asset DELETED and
    // blanking the logo here once wiped live schools' logos and report-card
    // images just because someone opened them from the wrong environment.
    if (asset && isMissingR2ObjectError(readError)) {
      console.warn("R2 object missing for media asset:", String(asset._id), asset.purpose);
      return new Response("Not found", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }
    console.error("R2 media read failed:", readError);
    return new Response("Media unavailable", {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
