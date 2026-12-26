import { revalidatePath } from "next/cache";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import User from "@/models/User";
import SchoolConfig from "@/models/SchoolConfig";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import { buildGradeLabels, resolveSchoolGrades } from "@/lib/academics/schoolGrades";
import { checkSchoolIemis } from "@/lib/identity/iemisRegistry";
import { recordSettingsAudit } from "@/lib/settings/settingsAudit";
import { emailLanguageOf } from "@/lib/schools/emailLanguage";
import { parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";
import {
  errorResponse,
  successResponse,
  unauthorizedError,
  validationError,
} from "@/lib/infrastructure/apiResponse";

function cleanText(value) {
  return String(value ?? "").trim();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidWebsite(value) {
  if (!value) return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;
    if (!session || session.user.role !== "SCHOOL_ADMIN") {
      return unauthorizedError();
    }

    await connectDB();

    const user = await User.findById(session.user.id).select(
      "schoolName principalName principalPhone email schoolPhone schoolLocation schoolMapEmbedUrl website establishedYear emailLanguage schoolConfig"
    );

    if (!user) {
      return errorResponse(404, "School account not found");
    }

    const derivedGrades = buildGradeLabels(user.schoolConfig);
    let config = await SchoolConfig.findOne({ school: session.user.id }).lean();

    if (!config) {
      config = {
        grades: derivedGrades,
        schoolCode: "",
        iemisNumber: "",
        city: "",
        state: "",
        pincode: "",
      };
    }

    const [totalStudents, totalTeachers, showcaseProfile] = await Promise.all([
      Student.countDocuments({
        school: session.user.id,
        isDeleted: { $ne: true },
      }),
      TeacherMembership.countDocuments({
        school: session.user.id,
        status: { $in: ["ACTIVE", "INACTIVE"] },
      }),
      SchoolShowcaseProfile.findOne({ school: session.user.id })
        .select("logoUrl coverImageUrl")
        .lean(),
    ]);

    const payload = {
      reportCard: {
        logoUrl: showcaseProfile?.logoUrl || showcaseProfile?.coverImageUrl || "",
        imageUrl: config.reportCardImageUrl || "",
      },
      identity: {
        schoolName: user.schoolName || "",
        principalName: user.principalName || "",
        principalPhone: user.principalPhone || "",
        email: user.email || "",
        phone: user.schoolPhone || "",
        address: user.schoolLocation || "",
        mapEmbedUrl: user.schoolMapEmbedUrl || "",
        website: user.website || "",
        establishedYear: user.establishedYear || "",
        emailLanguage: emailLanguageOf(user.emailLanguage),
      },
      config: {
        schoolCode: config.schoolCode || "",
        iemisNumber: config.iemisNumber || "",
        city: config.city || "",
        state: config.state || "",
        pincode: config.pincode || "",
        grades: resolveSchoolGrades(user.schoolConfig, config),
      },
      stats: {
        totalStudents,
        totalTeachers,
        totalGrades:
          resolveSchoolGrades(user.schoolConfig, config).length || 0,
      },
    };

    return successResponse(200, "School settings retrieved", payload);
  } catch (error) {
    console.error("School settings GET error:", error);
    return errorResponse(500, "Failed to load school settings");
  }
}

export async function PUT(req) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;
    if (!session || session.user.role !== "SCHOOL_ADMIN") {
      return unauthorizedError();
    }

    const body = await req.json();
    const identity = body.identity || {};
    const configBody = body.config || {};

    await connectDB();

    const [existingUser, existingConfig] = await Promise.all([
      User.findById(session.user.id).select(
        "schoolName principalName principalPhone email schoolPhone schoolLocation schoolMapEmbedUrl website establishedYear emailLanguage"
      ),
      SchoolConfig.findOne({ school: session.user.id }),
    ]);

    if (!existingUser) {
      return errorResponse(404, "School account not found");
    }

    const userUpdate = {};
    if (identity.schoolName !== undefined) {
      userUpdate.schoolName = cleanText(identity.schoolName);
      if (!userUpdate.schoolName) {
        return validationError("School name is required.");
      }
    }
    if (identity.principalName !== undefined) {
      userUpdate.principalName = cleanText(identity.principalName);
    }
    if (identity.principalPhone !== undefined) {
      userUpdate.principalPhone = cleanText(identity.principalPhone);
    }
    if (identity.email !== undefined) {
      const email = cleanText(identity.email).toLowerCase();
      if (!email || !isValidEmail(email)) {
        return validationError("A valid official email is required.");
      }

      const emailOwner = await User.findOne({
        email,
        _id: { $ne: session.user.id },
      }).select("_id");
      if (emailOwner) {
        return validationError("That email address is already in use.");
      }
      userUpdate.email = email;
    }
    if (identity.phone !== undefined) userUpdate.schoolPhone = cleanText(identity.phone);
    if (identity.address !== undefined) {
      userUpdate.schoolLocation = cleanText(identity.address);
    }
    if (identity.mapEmbedUrl !== undefined) {
      const { url, error: mapError } = parseGoogleMapEmbed(identity.mapEmbedUrl);
      if (mapError) return validationError(mapError);
      userUpdate.schoolMapEmbedUrl = url;
    }
    if (identity.website !== undefined) {
      userUpdate.website = cleanText(identity.website);
      if (!isValidWebsite(userUpdate.website)) {
        return validationError("Website must start with http:// or https://.");
      }
    }
    if (identity.emailLanguage !== undefined) {
      userUpdate.emailLanguage = emailLanguageOf(identity.emailLanguage);
    }
    if (identity.establishedYear !== undefined) {
      const year = cleanText(identity.establishedYear);
      const numericYear = Number(year);
      if (
        year &&
        (!Number.isInteger(numericYear) ||
          numericYear < 1800 ||
          numericYear > new Date().getFullYear())
      ) {
        return validationError("Established year must be a valid year.");
      }
      userUpdate.establishedYear = year ? numericYear : null;
    }

    // Checked before anything is saved: the school's IEMIS registration
    // number is unique across schools and, once saved, cannot be cleared.
    // A school registered before it became compulsory may leave it empty
    // ("enter it later") and still save its other settings.
    let checkedIemis = null;
    if (configBody.iemisNumber !== undefined) {
      const submitted = String(configBody.iemisNumber || "").trim();
      const hasSaved = submitted
        ? false
        : await SchoolConfig.exists({ school: session.user.id, iemisNumber: { $nin: ["", null] } });
      if (submitted || hasSaved) {
        const { iemisNumber, error: iemisError } = await checkSchoolIemis(configBody.iemisNumber, { exceptSchool: session.user.id });
        if (iemisError) return validationError(iemisError);
        checkedIemis = iemisNumber;
      }
    }

    const updatedUser =
      Object.keys(userUpdate).length > 0
        ? await User.findByIdAndUpdate(session.user.id, userUpdate, {
            new: true,
            runValidators: true,
          })
        : existingUser;

    const configUpdate = {};
    if (configBody.schoolCode !== undefined) {
      configUpdate.schoolCode = cleanText(configBody.schoolCode);
    }
    if (checkedIemis !== null) configUpdate.iemisNumber = checkedIemis;
    if (configBody.city !== undefined) configUpdate.city = cleanText(configBody.city);
    if (configBody.state !== undefined) configUpdate.state = cleanText(configBody.state);
    if (configBody.pincode !== undefined) configUpdate.pincode = cleanText(configBody.pincode);

    const config =
      Object.keys(configUpdate).length > 0
        ? await SchoolConfig.findOneAndUpdate(
            { school: session.user.id },
            configUpdate,
            { new: true, upsert: true, runValidators: true }
          )
        : existingConfig;

    await recordSettingsAudit({
      entityType: "SCHOOL_SETTINGS",
      entityId: session.user.id,
      action: "UPDATE",
      performedBy: session.user.id,
      role: session.user.role,
      before: {
        identity: {
          schoolName: existingUser?.schoolName || "",
          principalName: existingUser?.principalName || "",
          principalPhone: existingUser?.principalPhone || "",
          email: existingUser?.email || "",
          phone: existingUser?.schoolPhone || "",
          address: existingUser?.schoolLocation || "",
          mapEmbedUrl: existingUser?.schoolMapEmbedUrl || "",
          website: existingUser?.website || "",
          establishedYear: existingUser?.establishedYear || "",
          emailLanguage: emailLanguageOf(existingUser?.emailLanguage),
        },
        config: {
          schoolCode: existingConfig?.schoolCode || "",
          iemisNumber: existingConfig?.iemisNumber || "",
          city: existingConfig?.city || "",
          state: existingConfig?.state || "",
          pincode: existingConfig?.pincode || "",
        },
      },
      after: {
        identity: {
          schoolName: updatedUser?.schoolName || "",
          principalName: updatedUser?.principalName || "",
          principalPhone: updatedUser?.principalPhone || "",
          email: updatedUser?.email || "",
          phone: updatedUser?.schoolPhone || "",
          address: updatedUser?.schoolLocation || "",
          mapEmbedUrl: updatedUser?.schoolMapEmbedUrl || "",
          website: updatedUser?.website || "",
          establishedYear: updatedUser?.establishedYear || "",
          emailLanguage: emailLanguageOf(updatedUser?.emailLanguage),
        },
        config: {
          schoolCode: config?.schoolCode || "",
          iemisNumber: config?.iemisNumber || "",
          city: config?.city || "",
          state: config?.state || "",
          pincode: config?.pincode || "",
        },
      },
    });

    // Name, address and map show on the public school page; refresh it now
    // instead of after its page cache runs out.
    if (Object.keys(userUpdate).length > 0) {
      revalidatePath(`/schools/${session.user.id}`);
    }

    return successResponse(200, "School settings updated", {
      identity: {
        schoolName: updatedUser.schoolName || "",
        principalName: updatedUser.principalName || "",
        principalPhone: updatedUser.principalPhone || "",
        email: updatedUser.email || "",
        phone: updatedUser.schoolPhone || "",
        address: updatedUser.schoolLocation || "",
        mapEmbedUrl: updatedUser.schoolMapEmbedUrl || "",
        website: updatedUser.website || "",
        establishedYear: updatedUser.establishedYear || "",
        emailLanguage: emailLanguageOf(updatedUser.emailLanguage),
      },
      config: {
        schoolCode: config?.schoolCode || "",
        iemisNumber: config?.iemisNumber || "",
        city: config?.city || "",
        state: config?.state || "",
        pincode: config?.pincode || "",
        grades: config?.grades || [],
      },
    });
  } catch (error) {
    console.error("School settings PUT error:", error);
    if (error?.code === 11000 && error?.keyPattern?.email) {
      return validationError("That email address is already in use.");
    }
    return errorResponse(500, "Failed to save school settings");
  }
}
