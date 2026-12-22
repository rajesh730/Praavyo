/**
 * Which schools an organiser's event or talent opportunity reaches.
 *
 * One implementation for every "who should receive this?" choice (organiser
 * events, talent opportunities): validating the choice, finding the matching
 * schools, and checking one school against it. Locations are compared through
 * lib/nepalLocations.js, so "Bagmati" reaches schools registered under
 * "Bagmati Province", and a municipality reaches "Suryabinayak" and
 * "Suryabinayak Muncipality" alike, inside the chosen district only.
 */
import mongoose from "mongoose";
import User from "@/models/User";
import { APIError } from "@/lib/infrastructure/apiResponse";
import {
  canonicalDistrict,
  canonicalProvince,
  isUsableMunicipality,
  municipalityKey,
  provinceOfDistrict,
} from "@/lib/location/nepalLocations";

export const REACH_TYPES = ["NATIONWIDE", "PROVINCE", "DISTRICT", "MUNICIPALITY", "SELECTED_SCHOOLS"];
export const ACTIVE_SCHOOL_STATUSES = ["APPROVED", "SUBSCRIBED"];
export const MAX_SELECTED_SCHOOLS = 100;

const squash = (value, max = 120) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
const idOf = (value) => String(value?._id || value || "");
const escapeRegex = (value) => String(value || "").replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");

function invalid(message) {
  return new APIError(message, 400, "VALIDATION_ERROR");
}

/**
 * Validate and canonicalise an audience choice. Throws a 400 APIError naming
 * what is missing. A municipality keeps its district (and province), because
 * municipality names repeat across districts.
 */
export function cleanAudienceTargeting(input = {}) {
  const reachType = String(input?.reachType || "NATIONWIDE").toUpperCase();
  if (!REACH_TYPES.includes(reachType)) throw invalid("Choose a valid audience");

  if (reachType === "NATIONWIDE") {
    return { reachType, province: "", district: "", municipality: "", selectedSchools: [] };
  }

  if (reachType === "SELECTED_SCHOOLS") {
    const raw = Array.isArray(input.selectedSchools) ? input.selectedSchools : [];
    if (raw.length === 0) throw invalid("Select at least one school");
    if (raw.some((id) => !mongoose.Types.ObjectId.isValid(idOf(id)))) {
      throw invalid("One or more selected schools are invalid");
    }
    const ids = [...new Set(raw.map(idOf))];
    if (ids.length > MAX_SELECTED_SCHOOLS) {
      throw invalid(`Choose at most ${MAX_SELECTED_SCHOOLS} schools, or reach a whole district instead`);
    }
    return { reachType, province: "", district: "", municipality: "", selectedSchools: ids };
  }

  if (reachType === "PROVINCE") {
    const province = canonicalProvince(input.province);
    if (!province) throw invalid("Choose a province");
    return { reachType, province, district: "", municipality: "", selectedSchools: [] };
  }

  const district = canonicalDistrict(input.district);
  if (!district) throw invalid("Choose a district");
  const province = provinceOfDistrict(district);
  if (reachType === "DISTRICT") {
    return { reachType, province, district, municipality: "", selectedSchools: [] };
  }

  const municipality = squash(input.municipality);
  if (!isUsableMunicipality(municipality)) throw invalid("Enter the municipality name");
  return { reachType, province, district, municipality, selectedSchools: [] };
}

/** Tolerant exact-name regex: "Bagmati Province" also matches "Bagmati". */
function provinceRegex(province) {
  const core = canonicalProvince(province).replace(/\s*Province$/, "");
  return { $regex: `^\\s*${escapeRegex(core)}(\\s+province)?\\s*$`, $options: "i" };
}

function districtRegex(district) {
  return { $regex: `^\\s*${escapeRegex(canonicalDistrict(district) || squash(district))}(\\s+district)?\\s*$`, $options: "i" };
}

/** Does one school fall inside this audience? `school` needs its location fields. */
export function schoolMatchesAudience(school, targeting = {}) {
  const reachType = String(targeting?.reachType || "NATIONWIDE").toUpperCase();
  if (reachType === "SELECTED_SCHOOLS") {
    const schoolId = idOf(school);
    return (targeting.selectedSchools || []).some((id) => idOf(id) === schoolId);
  }
  if (reachType === "PROVINCE") {
    return Boolean(targeting.province) && canonicalProvince(school?.province) === canonicalProvince(targeting.province);
  }
  if (reachType === "DISTRICT") {
    return Boolean(targeting.district) && canonicalDistrict(school?.district) === canonicalDistrict(targeting.district);
  }
  if (reachType === "MUNICIPALITY") {
    const key = municipalityKey(targeting.municipality);
    if (!key || municipalityKey(school?.municipality) !== key) return false;
    // Older targets saved without a district match on the name alone.
    return !targeting.district || canonicalDistrict(school?.district) === canonicalDistrict(targeting.district);
  }
  return true;
}

/**
 * Ids of the active schools inside this audience. `extraQuery` narrows the
 * school query further (e.g. a status filter).
 */
export async function findAudienceSchoolIds(targeting = {}, extraQuery = {}) {
  const reachType = String(targeting?.reachType || "NATIONWIDE").toUpperCase();
  const query = { role: "SCHOOL_ADMIN", status: { $in: ACTIVE_SCHOOL_STATUSES }, ...extraQuery };

  if (reachType === "SELECTED_SCHOOLS") {
    query._id = { $in: (targeting.selectedSchools || []).map(idOf).filter((id) => mongoose.Types.ObjectId.isValid(id)) };
    return User.find(query).distinct("_id");
  }
  if (reachType === "PROVINCE") {
    if (!canonicalProvince(targeting.province)) return [];
    query.province = provinceRegex(targeting.province);
    return User.find(query).distinct("_id");
  }
  if (reachType === "DISTRICT") {
    if (!targeting.district) return [];
    query.district = districtRegex(targeting.district);
    return User.find(query).distinct("_id");
  }
  if (reachType === "MUNICIPALITY") {
    if (!municipalityKey(targeting.municipality)) return [];
    // Municipality spellings vary, so narrow by district in the database and
    // compare the municipality key here.
    if (targeting.district) query.district = districtRegex(targeting.district);
    const schools = await User.find(query).select("_id district municipality").lean();
    return schools.filter((school) => schoolMatchesAudience(school, targeting)).map((school) => school._id);
  }
  return User.find(query).distinct("_id");
}

/** Every hand-picked school must still be an active school. */
export async function assertSelectedSchoolsActive(targeting) {
  if (targeting.reachType !== "SELECTED_SCHOOLS") return;
  const count = await User.countDocuments({
    _id: { $in: targeting.selectedSchools },
    role: "SCHOOL_ADMIN",
    status: { $in: ACTIVE_SCHOOL_STATUSES },
  });
  if (count !== targeting.selectedSchools.length) throw invalid("One or more selected schools are unavailable");
}

export { describeAudience } from "@/lib/location/nepalLocations";
