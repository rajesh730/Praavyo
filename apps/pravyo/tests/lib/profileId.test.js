import { profileIdFor, profileIdKey, studentWords } from "@/lib/students/profileIdRules";
import { profileIdOf, studentOfProfileId } from "@/lib/students/profileId";
import ProfileId from "@/models/ProfileId";
import Student from "@/models/Student";

jest.mock("@/models/ProfileId", () => ({ __esModule: true, default: { create: jest.fn(), findById: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { updateOne: jest.fn(), findById: jest.fn() } }));

const answer = (value) => ({ select: () => ({ lean: async () => value }), lean: async () => value });
beforeEach(() => jest.clearAllMocks());

describe("the ID a student shares", () => {
  it("is the first name and a number, and never looks like a sign-in ID", () => {
    expect(profileIdFor("Kiran Joshi", 4821)).toBe("kiran-4821");
    expect(profileIdFor("किरण जोशी", 4821)).toBe("student-4821");
    expect(profileIdKey("STU-2026-123456")).toBe("");
  });

  it("is understood however it is typed", () => {
    for (const typed of ["kiran-4821", "Kiran 4821", "KIRAN4821", "ID: kiran-4821"]) expect([typed, profileIdKey(typed)]).toEqual([typed, "kiran4821"]);
    for (const typed of ["kiran", "4821", "kiran 9", ""]) expect([typed, profileIdKey(typed)]).toEqual([typed, ""]);
  });

  it("is made once, with another number when one is taken", async () => {
    expect(await profileIdOf({ _id: "s1", profileId: "kiran-4821" })).toBe("kiran-4821");
    expect(ProfileId.create).not.toHaveBeenCalled();
    ProfileId.create.mockRejectedValueOnce({ code: 11000 }).mockResolvedValueOnce({});
    Student.findById.mockReturnValue(answer({ profileId: "kiran-5555" }));
    expect(await profileIdOf({ _id: "s1", name: "Kiran" })).toBe("kiran-5555");
    expect(ProfileId.create).toHaveBeenCalledTimes(2);
  });

  it("still leads to a student whose account joined a school's record", async () => {
    ProfileId.findById.mockReturnValue(answer({ student: "old" }));
    Student.findById.mockReturnValue(answer({ _id: "old", status: "MERGED", mergedInto: "new" }));
    expect(await studentOfProfileId("kiran-4821")).toBe("new");
    expect(await studentOfProfileId("kiran")).toBe(null);
  });
});

it("searches every word in any order, and a number only as a grade", () => {
  const fits = (typed, { name, grade, headline = "" }) => studentWords(typed).every((part) => (part.grade ? part.grade.test(grade) : part.$or.some((place) => place.name?.test(name) || place.grade?.test(grade) || place["publicProfile.headline"]?.test(headline))));
  const prakash = { name: "Prakash Bahadur Thapa", grade: "Grade 9", headline: "I write poems, call 9841234567" };
  for (const typed of ["thapa prakash", "prakash grade 9", "pra 9", "poems", "grade 9"]) expect([typed, fits(typed, prakash)]).toEqual([typed, true]);
  for (const typed of ["prakash 10", "9841234567", "thapa sita"]) expect([typed, fits(typed, prakash)]).toEqual([typed, false]);
  expect(fits("1", { name: "Sita", grade: "Grade 10" })).toBe(false);
});
