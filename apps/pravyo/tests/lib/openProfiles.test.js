import { readFileSync } from "node:fs";
import path from "node:path";
import FirstProfileCard from "@/components/student/FirstProfileCard";
import useAnswer from "@/lib/client/useAnswer";
import { openAtStart, serializeStudentPublicProfile } from "@/lib/portfolio/studentPublicProfile";
import { planVisibility } from "@/lib/students/profileVisibility";
import { profileIdPart } from "@/lib/students/profileIdRules";
import { wordsToKeep } from "@/lib/students/schoolConnection";
import Student from "@/models/Student";
import { actions, draw, words } from "../helpers/drawnScreen";

jest.mock("@/lib/client/useAnswer", () => ({ __esModule: true, default: jest.fn() }));

const seen = (publicProfile) => serializeStudentPublicProfile({ _id: "s1", publicProfile });

describe("profiles are open on Praavyo by default", () => {
  it.each(["app/api/students/route.js", "app/api/students/register/route.js", "app/api/students/bulk-register/route.js", "lib/students/independentStudents.js"])("for every student made in %s", (file) => {
    const source = readFileSync(path.join(process.cwd(), file), "utf8");
    const made = source.match(/Student\.create\(\{|new Student\(\{|studentsToCreate\.push\(\{/g).length;
    expect(source.match(/publicProfile: openAtStart\(\)/g)).toHaveLength(made);
  });

  it("but never on the internet, and an old record is not opened by being saved", () => {
    expect(new Student({ publicProfile: openAtStart() }).publicProfile.visibility).toBe("PRAAVYO");
    expect(Student.hydrate({ _id: "507f1f77bcf86cd799439011", name: "Sita" }).publicProfile.visibility).toBe("PRIVATE");
  });

  it("the student is told once, and any choice ends that", () => {
    expect(seen(openAtStart()).chosen).toBe(false);
    expect(seen({ visibility: "PRAAVYO" }).chosen).toBe(true);
    for (const wanted of ["PRIVATE", "PRAAVYO", "PUBLIC"]) expect(planVisibility({ status: "ACTIVE", publicProfile: openAtStart() }, wanted).set["publicProfile.openByDefault"]).toBe(false);
  });

  it("says that it is open, or asks an older student first", () => {
    const card = (publicProfile, contactByParentPhone = false) => {
      useAnswer.mockReturnValue({ answer: { data: { publicProfile: seen(publicProfile), contactByParentPhone } }, again: jest.fn() });
      return draw(<FirstProfileCard name="Sita Rai" />);
    };
    expect(words(card(openAtStart()))).toContain("Your profile is open, Sita");
    expect(actions(card(openAtStart()))).toEqual(["OK", "Choose who can see it"]);
    expect(words(card(openAtStart(), true))).toContain("After your OK, approved organisers");
    expect(actions(card({ visibility: "PRIVATE" }))[0]).toBe("Good, open my profile");
    expect(words(card({ visibility: "PRIVATE", chosenAt: new Date() }))).toBe("");
  });

  it("a student who closed it stays closed in the school's new record", () => {
    const closed = { visibility: "PRIVATE", chosenAt: new Date("2027-01-02") };
    expect(wordsToKeep(closed, openAtStart())).toMatchObject({ "publicProfile.visibility": "PRIVATE", "publicProfile.openByDefault": false });
    expect(wordsToKeep({ visibility: "PUBLIC" }, openAtStart())).toEqual({});
    expect(wordsToKeep(closed, { visibility: "PRAAVYO" })).toEqual({});
  });
});

it("finds a student by a part of the ID", () => {
  const fits = (typed, id = "kiran-4821") => Boolean(profileIdPart(typed)?.test(id));
  for (const typed of ["4821", "482", "kiran-48", "Kiran 4821", "kiran48", "ID: 4821"]) expect([typed, fits(typed)]).toEqual([typed, true]);
  for (const typed of ["48", "821", "sita-4821", "kiran", "grade 9", "9841234567"]) expect([typed, fits(typed)]).toEqual([typed, false]);
});
