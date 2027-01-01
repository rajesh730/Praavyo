import { bestAwards, colourOf, CV_DESIGNS, cutPages, journeyOf } from "@/lib/students/cvDesign";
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
    expect(cvParts(full, cvForm(full))).toMatchObject({ awards: [{ title: "Chess – 1st Runner Up" }], skills: [{ name: "Chess", proof: "" }] });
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

  it("keeps the chosen design and colour, and nothing unknown", () => {
    expect(cvForm(empty)).toMatchObject({ design: "sidebar", colour: "" });
    expect(cleanCv({ design: "journey", colour: "wine" }).value).toMatchObject({ design: "journey", colour: "wine" });
    expect(cleanCv({ design: "<b>", colour: { $gt: "" } }).value).toMatchObject({ design: "", colour: "" });
    expect(CV_DESIGNS).toHaveLength(5);
    expect(colourOf({ design: "header", colour: "" })).toBe("green");
    expect(colourOf({ design: "header", colour: "navy" })).toBe("navy");
  });

  it("cuts a long CV between two things, never through one", () => {
    const blocks = Array.from({ length: 10 }, (_, index) => ({ top: 200 + index * 100, bottom: 300 + index * 100 }));
    expect(cutPages(blocks, 1000, 1000)).toEqual([10]);
    expect(cutPages(blocks, 350, 500)).toEqual([3, 8, 10]);
    expect(cutPages([{ top: 0, bottom: 5000 }, { top: 5000, bottom: 5100 }], 900, 1000)).toEqual([1, 2]);
    expect(cutPages([], 900, 1000)).toEqual([0]);
  });

  it("shows prizes in large letters, never taking part as winning", () => {
    const awards = [{ key: "a", title: "Chess – Winner", placement: "WINNER", by: "Green School" }, { key: "b", title: "Quiz – Participant", placement: "PARTICIPANT" }, { key: "c", title: "Course", kind: "COURSE" }];
    expect(bestAwards(awards)).toEqual([{ key: "a", place: "Winner", title: "Chess", by: "Green School" }]);
  });

  it("proves each skill with a different thing where it can", () => {
    const skills = [{ name: "Drawing", proof: ["Kite", "River"], teachers: [] }, { name: "Writing", proof: ["Kite"], teachers: [] }, { name: "Leading", proof: ["Kite", "River"], teachers: [] }, { name: "Maths", proof: [], teachers: ["Mr Rai"] }];
    expect(cvParts({ ...full, skills }, cvForm(full)).skills.map(({ proof }) => proof)).toEqual(["River", "Kite", "Kite", "Confirmed by Mr Rai"]);
  });

  it("tells the journey newest first, and what has no date last", () => {
    const parts = { awards: [{ title: "Prize", date: "2026-05-01", placement: "WINNER" }], roles: [{ title: "No date" }], projects: [{ title: "New", start: "2026-09-01" }], activities: [], writings: [], education: [{ title: "School", start: "2020-04-01" }] };
    expect(journeyOf(parts).map(({ title, label }) => `${title}: ${label}`)).toEqual(["New: Project", "Prize: Prize", "School: School", "No date: Experience"]);
  });
});
