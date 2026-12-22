jest.mock("@pravyo/db/models/TalentItem", () => ({
  __esModule: true,
  default: {
    find: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
  },
}));

import TalentItem from "@pravyo/db/models/TalentItem";
import {
  addTalentItem,
  cleanTalentLabel,
  loadTalentCatalog,
  resolveTalentCategories,
  resolveTalentItem,
  talentKey,
} from "@/lib/talent/talentCatalog";

const organizer = { user: { id: "507f1f77bcf86cd799439011", role: "ORGANIZER" } };
const leanOf = (value) => ({ select: () => ({ lean: () => Promise.resolve(value), sort: () => ({ lean: () => Promise.resolve(value) }) }) });

beforeEach(() => {
  jest.resetAllMocks();
  TalentItem.findOne.mockReturnValue(leanOf(null));
  TalentItem.countDocuments.mockResolvedValue(0);
});

describe("talent labels", () => {
  it("cleans and capitalises a new talent name", () => {
    expect(cleanTalentLabel("  madal   playing ")).toBe("Madal playing");
    expect(cleanTalentLabel("DJ")).toBe("DJ");
    expect(talentKey("  Hip  Hop ")).toBe("hip hop");
  });

  it("refuses names that are too short, symbol-only or odd", () => {
    expect(() => cleanTalentLabel("a")).toThrow("at least 2");
    expect(() => cleanTalentLabel("1234")).toThrow("letters");
    expect(() => cleanTalentLabel("<script>")).toThrow("Use letters");
    expect(() => cleanTalentLabel("x".repeat(61))).toThrow("under 60");
  });
});

describe("loadTalentCatalog", () => {
  it("puts added talents before the category's Other entry", async () => {
    TalentItem.find.mockReturnValue({ select: () => ({ sort: () => ({ lean: () => Promise.resolve([{ category: "MUSIC", label: "Madal" }]) }) }) });
    const music = (await loadTalentCatalog()).find((row) => row.value === "MUSIC");
    expect(music.addedItems).toEqual(["Madal"]);
    expect(music.items.at(-1)).toBe("Other music");
    expect(music.items.at(-2)).toBe("Madal");
  });
});

describe("resolveTalentItem", () => {
  it("returns the built-in spelling, forgiving case", async () => {
    expect(await resolveTalentItem("MUSIC", "singing")).toBe("Singing");
    expect(TalentItem.findOne).not.toHaveBeenCalled();
  });

  it("returns an active added talent and rejects unknown ones", async () => {
    TalentItem.findOne.mockReturnValueOnce(leanOf({ label: "Madal" }));
    expect(await resolveTalentItem("MUSIC", "MADAL")).toBe("Madal");
    expect(await resolveTalentItem("MUSIC", "Theremin")).toBe("");
    expect(await resolveTalentItem("NOPE", "Singing")).toBe("");
  });

  it("drops invalid and duplicate rows from a list", async () => {
    const rows = await resolveTalentCategories([
      { category: "music", item: "Singing" },
      { category: "MUSIC", item: "singing" },
      { category: "MUSIC", item: "Theremin" },
    ]);
    expect(rows).toEqual([{ category: "MUSIC", item: "Singing" }]);
  });
});

describe("addTalentItem", () => {
  it("returns the built-in talent instead of duplicating it", async () => {
    const result = await addTalentItem({ category: "MUSIC", label: "guitar", session: organizer });
    expect(result).toEqual({ category: "MUSIC", item: "Guitar", created: false });
    expect(TalentItem.create).not.toHaveBeenCalled();
  });

  it("points to the other category when the name already lives there", async () => {
    const result = await addTalentItem({ category: "DANCE", label: "Singing", session: organizer });
    expect(result.conflict.existing).toEqual({ category: "MUSIC", categoryLabel: "Music & singing", item: "Singing" });
    expect(TalentItem.create).not.toHaveBeenCalled();
  });

  it("creates a new talent", async () => {
    TalentItem.create.mockResolvedValue({ label: "Madal" });
    const result = await addTalentItem({ category: "MUSIC", label: "madal", session: organizer });
    expect(result).toEqual({ category: "MUSIC", item: "Madal", created: true });
    expect(TalentItem.create).toHaveBeenCalledWith(expect.objectContaining({ category: "MUSIC", label: "Madal", key: "madal" }));
  });

  it("refuses a talent Praavyo hid", async () => {
    TalentItem.findOne.mockReturnValueOnce(leanOf({ label: "Bad", status: "HIDDEN" }));
    await expect(addTalentItem({ category: "MUSIC", label: "Bad", session: organizer })).rejects.toThrow("removed");
  });

  it("limits how many talents one organiser adds a day", async () => {
    TalentItem.countDocuments.mockResolvedValue(20);
    await expect(addTalentItem({ category: "MUSIC", label: "Madal", session: organizer })).rejects.toThrow("up to 20");
  });

  it("only lets organisers and super admins add", async () => {
    await expect(
      addTalentItem({ category: "MUSIC", label: "Madal", session: { user: { id: "x", role: "STUDENT" } } })
    ).rejects.toThrow("cannot add");
  });

  it("returns the winner when two organisers add the same talent at once", async () => {
    TalentItem.create.mockRejectedValue(Object.assign(new Error("dup"), { code: 11000 }));
    TalentItem.findOne
      .mockReturnValueOnce(leanOf(null))
      .mockReturnValueOnce(leanOf(null))
      .mockReturnValueOnce(leanOf({ label: "Madal", status: "ACTIVE" }));
    const result = await addTalentItem({ category: "MUSIC", label: "madal", session: organizer });
    expect(result).toEqual({ category: "MUSIC", item: "Madal", created: false });
  });
});
