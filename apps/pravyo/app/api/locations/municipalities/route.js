import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import User from "@/models/User";
import {
  canonicalDistrict,
  isUsableMunicipality,
  knownMunicipalities,
  municipalityKey,
} from "@/lib/location/nepalLocations";

export const dynamic = "force-dynamic";

const escapeRegex = (value) => String(value || "").replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");

/**
 * GET ?district=Bhaktapur: municipality suggestions for one district. Listed
 * names first, then the names schools in that district registered with, one
 * entry per municipality (spellings folded by municipalityKey), with how many
 * active schools each reaches.
 */
export const GET = defineRoute(
  { roles: ["ORGANIZER", "SUPER_ADMIN"], errorMessage: "Failed to load municipalities" },
  async ({ request }) => {
    const district = canonicalDistrict(new URL(request.url).searchParams.get("district"));
    if (!district) throw new APIError("Choose a district", 400, "VALIDATION_ERROR");

    const schools = await User.find({
      role: "SCHOOL_ADMIN",
      status: { $in: ["APPROVED", "SUBSCRIBED"] },
      district: { $regex: `^\\s*${escapeRegex(district)}(\\s+district)?\\s*$`, $options: "i" },
    })
      .select("municipality")
      .lean();

    const options = new Map();
    for (const name of knownMunicipalities(district)) {
      options.set(municipalityKey(name), { name, schools: 0 });
    }
    for (const school of schools) {
      if (!isUsableMunicipality(school.municipality)) continue;
      const key = municipalityKey(school.municipality);
      const current = options.get(key) || { name: String(school.municipality).replace(/\s+/g, " ").trim(), schools: 0 };
      current.schools += 1;
      options.set(key, current);
    }

    const municipalities = [...options.values()].sort(
      (a, b) => b.schools - a.schools || a.name.localeCompare(b.name)
    );
    return successResponse(200, "Municipalities loaded", { district, municipalities });
  }
);
