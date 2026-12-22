import {
  TALENT_CATEGORIES,
  cleanTalentCategories,
  isTalentProfileDiscoverable,
  serializeTalentProfile,
  validTalentItem,
} from "@/lib/talent/talentDiscovery";

describe("talent discovery taxonomy", () => {
  it("contains broad categories and validates controlled talent values", () => {
    expect(TALENT_CATEGORIES.length).toBeGreaterThanOrEqual(18);
    expect(validTalentItem("SPORTS", "Football")).toBe(true);
    expect(validTalentItem("SPORTS", "Unknown invented talent")).toBe(false);
    expect(cleanTalentCategories([
      { category: "sports", item: "Football" },
      { category: "SPORTS", item: "Football" },
      { category: "MUSIC", item: "Singing" },
    ])).toEqual([
      { category: "SPORTS", item: "Football" },
      { category: "MUSIC", item: "Singing" },
    ]);
  });
});

describe("talent discovery visibility", () => {
  const activeStudent = { _id: "student-1", school: "school-1", status: "ACTIVE" };

  it("allows either student opt-in or current-school approval, but not a stale school approval", () => {
    expect(isTalentProfileDiscoverable({ studentOptIn: true }, activeStudent)).toBe(true);
    expect(isTalentProfileDiscoverable({ schoolApproval: { status: "APPROVED", school: "school-1", studentPermissionConfirmed: true } }, activeStudent)).toBe(true);
    expect(isTalentProfileDiscoverable({ schoolApproval: { status: "APPROVED", school: "school-2", studentPermissionConfirmed: true } }, activeStudent)).toBe(false);
  });

  it("keeps identity out of the profile serializer", () => {
    const serialized = serializeTalentProfile({ _id: "profile-1", studentOptIn: true, categories: [{ category: "SPORTS", item: "Football" }] }, activeStudent);
    expect(serialized).toMatchObject({ id: "profile-1", discoverable: true });
    expect(serialized).not.toHaveProperty("student");
  });
});

