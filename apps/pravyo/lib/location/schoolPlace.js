/** The place in an older school's address, which is one text: "…, Suryabinayak, Ward 4, …, Bhaktapur, Bagmati Province, Postal Code 44800". */
function placeFromText(location) {
  const parts = String(location || "").split(",").map((part) => part.trim()).filter(Boolean);
  const postal = parts.findIndex((part) => /^postal code/i.test(part));
  const place = postal >= 0 ? parts.slice(0, postal) : parts;
  const ward = place.findIndex((part) => /^ward\s/i.test(part));
  return { province: place.at(-1) || "", district: place.at(-2) || "", municipality: (ward > 0 ? place[ward - 1] : place.at(-3)) || "" };
}

/** Where a school is: what is saved, and what its address says for the rest. */
export function placeOf(school) {
  const text = placeFromText(school.schoolLocation);
  return {
    province: school.province || text.province,
    district: school.district || text.district,
    municipality: school.municipality || text.municipality,
  };
}

/** "Suryabinayak, Bhaktapur": where a school is, in two words (one when they are the same); its whole address when that is all there is. */
export function shortPlace(school) {
  const { municipality, district } = placeOf(school);
  return [...new Set([municipality, district].filter(Boolean))].join(", ") || school.schoolLocation || "";
}
