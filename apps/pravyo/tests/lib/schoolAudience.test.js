jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { find: jest.fn() },
}));

import User from "@/models/User";
import {
  canonicalDistrict,
  canonicalProvince,
  describeAudience,
  districtsOf,
  isUsableMunicipality,
  municipalityKey,
  NEPAL_DISTRICTS,
  provinceOfDistrict,
} from "@/lib/location/nepalLocations";
import {
  cleanAudienceTargeting,
  findAudienceSchoolIds,
  schoolMatchesAudience,
} from "@/lib/schools/schoolAudience";

describe("nepalLocations", () => {
  it("knows all 7 provinces and 77 districts", () => {
    expect(NEPAL_DISTRICTS).toHaveLength(77);
    expect(new Set(NEPAL_DISTRICTS.map((d) => d.province)).size).toBe(7);
  });

  it("canonicalises loose province input", () => {
    expect(canonicalProvince("Bagmati")).toBe("Bagmati Province");
    expect(canonicalProvince("bagmati province")).toBe("Bagmati Province");
    expect(canonicalProvince("3")).toBe("Bagmati Province");
    expect(canonicalProvince("Province 1")).toBe("Koshi Province");
    expect(canonicalProvince("Atlantis")).toBe("");
  });

  it("has Parasi (Nawalparasi West) in Lumbini and reads old district names", () => {
    expect(provinceOfDistrict("Parasi")).toBe("Lumbini Province");
    expect(provinceOfDistrict("Nawalpur")).toBe("Gandaki Province");
    expect(canonicalDistrict("Nawalparasi West")).toBe("Parasi");
    expect(canonicalDistrict("Nawalparasi (East)")).toBe("Nawalpur");
    expect(canonicalDistrict("Kavre")).toBe("Kavrepalanchok");
  });

  it("canonicalises districts and finds their province", () => {
    expect(canonicalDistrict(" bhaktapur ")).toBe("Bhaktapur");
    expect(canonicalDistrict("Kathmandu District")).toBe("Kathmandu");
    expect(canonicalDistrict("Nowhere")).toBe("");
    expect(provinceOfDistrict("Sunsari")).toBe("Koshi Province");
    expect(districtsOf("Bagmati Province").map((d) => d.name)).toContain("Lalitpur");
    expect(districtsOf("Bagmati Province").map((d) => d.name)).not.toContain("Sunsari");
  });

  it("folds municipality spellings to one key", () => {
    expect(municipalityKey("Suryabinayak Muncipality")).toBe("suryabinayak");
    expect(municipalityKey("suryabinayak")).toBe("suryabinayak");
    expect(municipalityKey("Suryabinayak Municipality")).toBe("suryabinayak");
    expect(municipalityKey("Gadhi Rural Municipality")).toBe("gadhi");
    expect(municipalityKey("Kathmandu Metropolitan City")).toBe("kathmandu");
    expect(municipalityKey("Itahari Sub-Metropolitan City")).toBe("itahari");
  });

  it("rejects ward numbers and empty municipality names", () => {
    expect(isUsableMunicipality("1")).toBe(false);
    expect(isUsableMunicipality("Municipality")).toBe(false);
    expect(isUsableMunicipality("Tokha")).toBe(true);
  });

  it("describes audiences for people", () => {
    expect(describeAudience({ reachType: "NATIONWIDE" })).toBe("All Nepal");
    expect(describeAudience({ reachType: "PROVINCE", province: "Bagmati Province" })).toBe("Bagmati Province");
    expect(describeAudience({ reachType: "PROVINCE", province: "Koshi" })).toBe("Koshi Province");
    expect(describeAudience({ reachType: "DISTRICT", district: "Morang" })).toBe("Morang district");
    expect(describeAudience({ reachType: "MUNICIPALITY", municipality: "Suryabinayak", district: "Bhaktapur" })).toBe("Suryabinayak, Bhaktapur");
    expect(describeAudience({ reachType: "SELECTED_SCHOOLS", selectedSchools: ["a"] })).toBe("1 chosen school");
    expect(describeAudience({ reachType: "SELECTED_SCHOOLS", selectedSchools: ["a", "b", "c"] })).toBe("3 chosen schools");
  });
});

describe("cleanAudienceTargeting", () => {
  it("stores canonical names and keeps the district with a municipality", () => {
    expect(cleanAudienceTargeting({ reachType: "province", province: "bagmati" })).toEqual({
      reachType: "PROVINCE", province: "Bagmati Province", district: "", municipality: "", selectedSchools: [],
    });
    expect(cleanAudienceTargeting({ reachType: "MUNICIPALITY", district: "bhaktapur", municipality: " Suryabinayak " })).toEqual({
      reachType: "MUNICIPALITY", province: "Bagmati Province", district: "Bhaktapur", municipality: "Suryabinayak", selectedSchools: [],
    });
  });

  it("refuses unknown places and missing details", () => {
    expect(() => cleanAudienceTargeting({ reachType: "PROVINCE", province: "Atlantis" })).toThrow("Choose a province");
    expect(() => cleanAudienceTargeting({ reachType: "DISTRICT", district: "" })).toThrow("Choose a district");
    expect(() => cleanAudienceTargeting({ reachType: "MUNICIPALITY", district: "Bhaktapur", municipality: "1" })).toThrow("municipality");
    expect(() => cleanAudienceTargeting({ reachType: "SELECTED_SCHOOLS", selectedSchools: [] })).toThrow("Select at least one school");
    expect(() => cleanAudienceTargeting({ reachType: "SELECTED_SCHOOLS", selectedSchools: ["nope"] })).toThrow("invalid");
    expect(() => cleanAudienceTargeting({ reachType: "MOON" })).toThrow("valid audience");
  });
});

describe("schoolMatchesAudience", () => {
  const school = { _id: "s1", province: "Bagmati Province", district: "Bhaktapur", municipality: "Suryabinayak Muncipality" };

  it("matches province and district by standard name", () => {
    expect(schoolMatchesAudience(school, { reachType: "PROVINCE", province: "Bagmati" })).toBe(true);
    expect(schoolMatchesAudience(school, { reachType: "DISTRICT", district: "bhaktapur" })).toBe(true);
    expect(schoolMatchesAudience(school, { reachType: "DISTRICT", district: "Lalitpur" })).toBe(false);
  });

  it("matches a municipality across spellings, inside its district only", () => {
    expect(schoolMatchesAudience(school, { reachType: "MUNICIPALITY", district: "Bhaktapur", municipality: "Suryabinayak" })).toBe(true);
    expect(schoolMatchesAudience(school, { reachType: "MUNICIPALITY", district: "Kathmandu", municipality: "Suryabinayak" })).toBe(false);
    // Older targets saved without a district still match on the name.
    expect(schoolMatchesAudience(school, { reachType: "MUNICIPALITY", municipality: "suryabinayak municipality" })).toBe(true);
  });

  it("matches selected schools by id and everyone for nationwide", () => {
    expect(schoolMatchesAudience(school, { reachType: "SELECTED_SCHOOLS", selectedSchools: ["s1"] })).toBe(true);
    expect(schoolMatchesAudience(school, { reachType: "SELECTED_SCHOOLS", selectedSchools: ["s2"] })).toBe(false);
    expect(schoolMatchesAudience(school, {})).toBe(true);
  });
});

describe("findAudienceSchoolIds", () => {
  beforeEach(() => User.find.mockReset());

  it("finds municipality schools through the district, then the folded name", async () => {
    const lean = jest.fn().mockResolvedValue([
      { _id: "a", district: "Bhaktapur", municipality: "Suryabinayak" },
      { _id: "b", district: "Bhaktapur", municipality: "Suryabinayak Muncipality" },
      { _id: "c", district: "Bhaktapur", municipality: "Changunarayan Municipality" },
    ]);
    User.find.mockReturnValue({ select: () => ({ lean }) });

    const ids = await findAudienceSchoolIds({ reachType: "MUNICIPALITY", district: "Bhaktapur", municipality: "Suryabinayak" });

    expect(ids).toEqual(["a", "b"]);
    const query = User.find.mock.calls[0][0];
    expect(query.role).toBe("SCHOOL_ADMIN");
    expect(query.district.$regex).toContain("Bhaktapur");
  });

  it("reaches nobody, not everybody, when a province target is broken", async () => {
    expect(await findAudienceSchoolIds({ reachType: "PROVINCE", province: "" })).toEqual([]);
    expect(User.find).not.toHaveBeenCalled();
  });

  it("queries a province with a tolerant regex", async () => {
    const distinct = jest.fn().mockResolvedValue(["x"]);
    User.find.mockReturnValue({ distinct });
    await findAudienceSchoolIds({ reachType: "PROVINCE", province: "Bagmati Province" });
    const regex = new RegExp(User.find.mock.calls[0][0].province.$regex, "i");
    expect(regex.test("Bagmati Province")).toBe(true);
    expect(regex.test("bagmati")).toBe(true);
    expect(regex.test("Bagmati Provincial")).toBe(false);
  });
});
