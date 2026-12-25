/**
 * Nepal locations for audience pickers and matching (client-safe, no I/O).
 *
 * Built on lib/nepalLocationData.js (7 provinces, 77 districts, a partial
 * municipality list). Province and district names are canonical: schools
 * register with exactly these names. Municipality names are free text at
 * registration ("Suryabinayak", "Suryabinayak Muncipality"), so they are
 * compared by `municipalityKey`, which drops the local-level suffix and
 * spelling noise, and always inside one district.
 */
import { nepalLocationData } from "@/lib/location/nepalLocationData";
import { plural } from "@/lib/shared/plural";

const squash = (value) => String(value || "").replace(/\s+/g, " ").trim();
const fold = (value) => squash(value).toLowerCase();

export const NEPAL_PROVINCES = nepalLocationData.provinces.map((province) => ({
  id: province.id,
  name: province.name,
  nepaliName: province.nepaliName,
}));

/** Every district with its province: [{ name, province, provinceId }]. */
export const NEPAL_DISTRICTS = NEPAL_PROVINCES.flatMap((province) =>
  (nepalLocationData.districts[province.id] || []).map((district) => ({
    id: district.id,
    name: district.name,
    province: province.name,
    provinceId: province.id,
  }))
).sort((a, b) => a.name.localeCompare(b.name));

const districtByKey = new Map(NEPAL_DISTRICTS.map((district) => [fold(district.name), district]));

// Older or official names that schools may have typed.
const DISTRICT_ALIASES = {
  "nawalparasi west": "Parasi",
  "nawalparasi (west)": "Parasi",
  "nawalparasi bardaghat susta west": "Parasi",
  "nawalparasi (bardaghat susta west)": "Parasi",
  "nawalparasi east": "Nawalpur",
  "nawalparasi (east)": "Nawalpur",
  "nawalparasi bardaghat susta east": "Nawalpur",
  "nawalparasi (bardaghat susta east)": "Nawalpur",
  "eastern rukum": "Rukum East",
  "western rukum": "Rukum West",
  "kavre": "Kavrepalanchok",
  "kavrepalanchowk": "Kavrepalanchok",
  "sindhupalchowk": "Sindhupalchok",
  "tanahu": "Tanahun",
};

/**
 * Canonical province name for loose input: "Bagmati", "bagmati province",
 * "Province 3" and "3" all give "Bagmati Province". Unknown input gives "".
 */
export function canonicalProvince(input) {
  const value = fold(input).replace(/\s*pradesh$/, "").replace(/\s*province$/, "");
  if (!value) return "";
  const number = value.replace(/^province\s*(no\.?)?\s*/, "");
  const byNumber = /^\d$/.test(number) ? NEPAL_PROVINCES.find((p) => String(p.id) === number) : null;
  if (byNumber) return byNumber.name;
  const match = NEPAL_PROVINCES.find(
    (province) => fold(province.name).replace(/\s*province$/, "") === value
  );
  return match?.name || "";
}

/** Canonical district name ("bhaktapur " gives "Bhaktapur"), or "". */
export function canonicalDistrict(input) {
  const value = fold(input).replace(/\s*district$/, "");
  if (!value) return "";
  const alias = DISTRICT_ALIASES[value];
  return districtByKey.get(alias ? fold(alias) : value)?.name || "";
}

/** Districts of one province (canonical names), or all 77 when none given. */
export function districtsOf(province) {
  const name = canonicalProvince(province);
  return name ? NEPAL_DISTRICTS.filter((district) => district.province === name) : NEPAL_DISTRICTS;
}

/** The province a district belongs to, or "". */
export function provinceOfDistrict(district) {
  return districtByKey.get(fold(canonicalDistrict(district)))?.province || "";
}

// Local-level suffixes, longest first, including common misspellings seen in
// school registrations ("Muncipality").
const MUNICIPALITY_SUFFIXES = [
  "sub-metropolitan city",
  "sub metropolitan city",
  "metropolitan city",
  "rural municipality",
  "rural muncipality",
  "gaunpalika",
  "gaupalika",
  "nagarpalika",
  "upamahanagarpalika",
  "mahanagarpalika",
  "municipality",
  "muncipality",
  "municipal",
  "mun.",
  "vdc",
];

/**
 * Comparable key for a municipality name: "Suryabinayak Muncipality" and
 * "suryabinayak" both give "suryabinayak". Not a display value.
 */
export function municipalityKey(input) {
  let value = fold(input).replace(/[(),]/g, " ").replace(/\s+/g, " ").trim();
  let changed = true;
  while (changed && value) {
    changed = false;
    for (const suffix of MUNICIPALITY_SUFFIXES) {
      if (value === suffix) return "";
      if (value.endsWith(` ${suffix}`)) {
        value = value.slice(0, -suffix.length - 1).trim();
        changed = true;
      }
    }
  }
  return value.replace(/[^a-z0-9ऀ-ॿ ]/g, "").replace(/\s+/g, " ").trim();
}

/** A usable municipality name: at least two letters, not a bare ward number. */
export function isUsableMunicipality(input) {
  const key = municipalityKey(input);
  return key.length >= 2 && /[a-zऀ-ॿ]/.test(key);
}

/** Who hears about it, in words: "Koshi Province", "Morang district", "Suryabinayak, Bhaktapur", "3 chosen schools". */
export function describeAudience(targeting = {}) {
  const reachType = String(targeting?.reachType || "NATIONWIDE").toUpperCase();
  const { province, district, municipality, selectedSchools = [] } = targeting || {};
  if (reachType === "PROVINCE") return province ? `${province.replace(/\s*province$/i, "")} Province` : "Province not chosen";
  if (reachType === "DISTRICT") return district ? `${district} district` : "District not chosen";
  if (reachType === "MUNICIPALITY") return [...new Set([municipality, district].filter(Boolean))].join(", ") || "Municipality not chosen";
  if (reachType === "SELECTED_SCHOOLS") return plural(selectedSchools.length, "chosen school");
  return "All Nepal";
}

/** Listed municipalities for a district (partial data), without "Other". */
export function knownMunicipalities(district) {
  const match = districtByKey.get(fold(canonicalDistrict(district)));
  if (!match) return [];
  return (nepalLocationData.municipalities[match.id] || [])
    .filter((row) => row.type !== "Custom")
    .map((row) => row.name);
}
