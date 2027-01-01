import { cleanCv, cvForm, cvParts, cvToSave, firstAbout } from "@/lib/students/cv";

const ID = "64b000000000000000000001";
const empty = { name: "Ram", grade: "Grade 8", school: { name: "Green School" }, headline: "", bio: "", dreams: [], dreamLabel: "I am curious about", roles: [], education: [], projects: [], awards: [], activities: [], writings: [], skills: [], recommendations: [] };
const full = { ...empty, dreams: ["Science"], awards: [{ key: `award:${ID}`, title: "Chess – 1st Runner Up", placement: "RUNNER_UP" }], skills: [{ name: "Chess" }], recommendations: [{ id: ID, name: "Mr Rai" }] };

describe("a student's CV", () => {
  it("is filled from the first day, with facts only", () => {
    expect(firstAbout(empty)).toBe("I am a Grade 8 student at Green School.");
    expect(firstAbout(full)).toBe("I am a Grade 8 student at Green School. My best result: Chess – 1st Runner Up.");
    expect(firstAbout({ ...empty, grade: "", school: null })).toBe("");
    expect(cvParts(empty, cvForm(empty)).education).toMatchObject([{ name: "Green School", lastGrade: "Grade 8" }]);
  });

  it("keeps following the profile until the student changes the words", () => {
    const form = cvForm(full);
    expect(cvToSave(full, form)).toMatchObject({ about: "", line: "" });
    expect(cvToSave(full, { ...form, about: "My own words" }).about).toBe("My own words");
    expect(cvForm({ ...full, bio: "New bio" }).about).toBe("New bio");
    expect(cvForm(full, { about: "Mine" }).about).toBe("Mine");
  });

  it("leaves out what the student unticked", () => {
    const form = { ...cvForm(full), hidden: [`award:${ID}`, "skills", `recommendation:${ID}`] };
    expect(cvParts(full, form)).toMatchObject({ awards: [], skills: [], recommendations: [] });
    expect(cvParts(full, cvForm(full))).toMatchObject({ awards: [{ title: "Chess – 1st Runner Up" }], skills: ["Chess"] });
  });

  it("checks what is sent", () => {
    expect(cleanCv(null).error).toBeTruthy();
    expect(cleanCv({ email: "ram" }).error).toMatch(/email/);
    expect(cleanCv({ phone: "call me" }).error).toMatch(/phone/);
    const { value } = cleanCv({ about: ` ${"a".repeat(700)}`, languages: ["Nepali", " Nepali ", ""], hidden: ["photo", "password", { $gt: "" }], role: "ADMIN" });
    expect(value).toMatchObject({ languages: ["Nepali"], hidden: ["photo"] });
    expect(value.about).toHaveLength(600);
    expect(value).not.toHaveProperty("role");
  });
});
