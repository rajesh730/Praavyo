// The pages before signing in: short, one way back, nothing asked for nothing.
import { readFileSync } from "node:fs";
import { actions, buttonOf, draw, linkTo, words } from "../helpers/drawnScreen";

let mockQuery = {};
let mockSession = { status: "unauthenticated", data: null };
jest.mock("next/navigation", () => ({ useSearchParams: () => ({ get: (name) => mockQuery[name] || null }), useRouter: () => ({ push: jest.fn() }) }));
jest.mock("next-auth/react", () => ({ useSession: () => mockSession, signIn: jest.fn(), signOut: jest.fn() }));
jest.mock("@pravyo/ui/signOutDevice", () => ({ signOutAndForgetDevice: jest.fn() }));
jest.mock("@/components/parent/QrCardScanner", () => ({ __esModule: true, default: () => "scanner" }));

import LoginPage from "@/app/(auth)/login/page";
import StudentLogin from "@/app/student/login/page";
import OrganizerApplyPage from "@/app/organizer/apply/page";
import RegisterChooser from "@/app/(auth)/register/RegisterChooser";
import ContactPage from "@/app/contact/page";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import StudentSignUpForm from "@/components/student/StudentSignUpForm";
import SchoolRegistrationForm, { RegistrationStep } from "@/components/auth/SchoolRegistrationForm";
import { EMPTY_REGISTRATION, REGISTRATION_STEPS, registrationPayload, registrationProblems } from "@/lib/schools/schoolRegistration";

const login = (query = {}) => { mockQuery = query; return draw(<LoginPage />); };
beforeEach(() => { mockQuery = {}; mockSession = { status: "unauthenticated", data: null }; });

describe("the top of every sign-in page", () => {
  it("has one way back, not a second menu", () => {
    for (const html of [login(), login({ as: "school" }), draw(<StudentLogin />), draw(<ForgotPasswordForm />), draw(<SchoolRegistrationForm />)]) {
      expect(actions(html)[0]).toBe("← Back to home");
      expect(linkTo(html, "Events")).toBeUndefined();
      expect(linkTo(html, "Schools")).toBeUndefined();
    }
  });
});

describe("choosing who signs in", () => {
  it("says for each person only what they sign in with", () => {
    const html = login();
    expect(words(html)).not.toMatch(/Choose how you use|Your writing, events|opted-in/);
    expect(actions(html).slice(1, 6)).toEqual([
      "Parent अभिभावक Parent Card or Parent ID", "Student विद्यार्थी IEMIS number", "Teacher शिक्षक Login card, username or email",
      "School विद्यालय The school's email", "Club / organiser आयोजक Email",
    ]);
  });
});

describe("choosing who registers", () => {
  const html = draw(<RegisterChooser studentsCanJoin />);

  it("offers a school, a student and an organisation, each its own form", () => {
    const rows = [...html.matchAll(/<a [^>]*class="list-row"[^>]*>/g)].map(([tag]) => /href="([^"]*)"/.exec(tag)[1]);
    expect(rows).toEqual(["/register/school", "/student/register", "/organizer/apply"]);
    for (const name of ["Register as a school", "Register as a student", "Register as an organisation"]) expect(words(html)).toContain(name);
  });

  it("tells parents and teachers where their account comes from, and who has one where to sign in", () => {
    expect(words(html)).toMatch(/Parent or teacher\? Your school gives you your login/);
    expect(linkTo(html, "Sign in")).toBe("/login");
  });

  it("does not promise students an account while joining is closed", () => {
    expect(words(html)).toContain("With or without your school");
    expect(words(draw(<RegisterChooser studentsCanJoin={false} />))).not.toContain("With or without your school");
  });

  it("is where Register leads, and each form has the way back to it", () => {
    expect(linkTo(login(), "Register")).toBe("/register");
    for (const as of ["teacher", "school", "organizer"]) expect(linkTo(login({ as }), "Forgot your password?")).toBe(`/forgot-password?as=${as}`);
    expect(linkTo(login({ as: "school" }), "Register your school")).toBe("/register/school");
    expect(linkTo(draw(<ContactPage />), "Register your school")).toBe("/register/school");
    for (const form of [<SchoolRegistrationForm key="s" />, <StudentSignUpForm key="t" />, <OrganizerApplyPage key="o" />]) expect(draw(form)).toContain('href="/register"');
  });
});

describe("the student's sign-in", () => {
  it("has one link for each thing", () => {
    const html = draw(<StudentLogin />);
    expect([...html.matchAll(/href="\/login"/g)]).toHaveLength(1);
    expect(linkTo(html, "Forgot your password?")).toBe("/forgot-password?as=student");
    expect(words(html)).not.toMatch(/One sign-in for every student|its office can help/);
  });

  it("lets anyone who is already signed in go on to their own pages", () => {
    for (const [role, home] of [["PARENT", "/parent"], ["ORGANIZER", "/organizer/dashboard"], ["TEACHER", "/teacher/dashboard"]]) {
      mockSession = { status: "authenticated", data: { user: { role, name: "Mina" } } };
      // The form stays: a password from an email can still be typed.
      for (const html of [draw(<StudentLogin />), login({ as: "school" })]) {
        expect(linkTo(html, "Continue")).toBe(home);
        expect(html).toMatch(/type="password"/);
      }
      expect(linkTo(login(), "Continue with this account")).toBe(home);
    }
  });
});

describe("a school signs up", () => {
  const step = (index, form = {}) => draw(<RegistrationStep step={index} form={{ ...EMPTY_REGISTRATION, ...form }} set={() => {}} problems={{}} />);

  it("asks only for what is saved", () => {
    const all = REGISTRATION_STEPS.map((name, index) => words(step(index))).join(" ");
    expect(all).not.toMatch(/School type|Affiliation|in Nepali|\(Nepali\)|Alternate phone/i);
    for (const asked of ["School name", "IEMIS number", "Established year", "School phone", "School email", "Highest grade", "Province", "District", "Municipality", "Ward", "Principal", "Password"]) expect(all).toContain(asked);
  });

  it("shows where you are on the same row of steps as other forms", () => {
    const html = draw(<SchoolRegistrationForm />);
    expect(html).toMatch(/<ol class="steps/);
    expect(words(html)).not.toMatch(/Pending|Join our platform|Step 1 of 4/);
    expect(html.match(/Sign in/g)).toHaveLength(1);
    expect(buttonOf(html, "Next")).toBeTruthy();
    expect(buttonOf(html, "Back")).toBeUndefined();
  });

  it("says which email to sign in with, in readable colours", () => {
    const html = step(3, { schoolEmail: "info@school.edu.np" });
    expect(words(html)).toContain("info@school.edu.np");
    expect(html).not.toMatch(/bg-success[ "]/);
  });

  it("stops at what is missing, one step at a time", () => {
    expect(Object.keys(registrationProblems(0, EMPTY_REGISTRATION))).toEqual(["schoolName", "iemisNumber", "establishedYear", "schoolPhone", "schoolEmail"]);
    expect(Object.keys(registrationProblems(1, EMPTY_REGISTRATION))).toEqual(["province", "district", "municipality", "ward"]);
    expect(Object.keys(registrationProblems(2, EMPTY_REGISTRATION))).toEqual(["principalName", "principalPhone"]);
    expect(registrationProblems(3, { ...EMPTY_REGISTRATION, password: "short" })).toEqual({ password: "At least 8 characters, with a letter and a number." });
    expect(registrationProblems(3, { ...EMPTY_REGISTRATION, password: "school2083", confirmPassword: "school2082" })).toEqual({ confirmPassword: "The two passwords are not the same." });
    expect(registrationProblems(3, { ...EMPTY_REGISTRATION, password: "school2083", confirmPassword: "school2083" })).toEqual({});
  });

  it("checks the year in the calendar it was given in", () => {
    const year = (establishedYear, establishedYearCalendar) => registrationProblems(0, { ...EMPTY_REGISTRATION, establishedYear, establishedYearCalendar }).establishedYear;
    expect(year("2057", "BS")).toBeUndefined();
    expect(year("2057", "AD")).toMatch(/AD/);
    expect(year("20", "AD")).toBeTruthy();
  });

  it("sends the same details as before", () => {
    const body = registrationPayload({ ...EMPTY_REGISTRATION, schoolName: " Hamro School ", schoolEmail: "info@hamro.edu.np", establishedYear: "2057", establishedYearCalendar: "BS", province: "Bagmati Province", district: "Bhaktapur", municipality: " Suryabinayak ", ward: "5", tole: "Kaushaltar", maxGrade: 8, password: "school2083" });
    expect(body).toMatchObject({
      email: "info@hamro.edu.np", establishedYear: 2057, establishedYearCalendar: "BS", municipality: "Suryabinayak", ward: "5",
      schoolLocation: "Kaushaltar, Suryabinayak, Ward 5, Bhaktapur, Bagmati Province", schoolConfig: { schoolLevel: { minGrade: 1, maxGrade: 8 } }, educationLevels: { school: true },
    });
  });
});

describe("a club applies", () => {
  const html = draw(<OrganizerApplyPage />);

  it("asks what kind of organisation it is, instead of calling everybody a club", () => {
    expect(html).toMatch(/<input[^>]*id="organizationType"[^>]*placeholder="Music club, school, company…"[^>]*value=""/);
  });

  it("starts with the form, not with what is optional", () => {
    expect(words(html)).not.toMatch(/Talent Discovery|are optional\./);
    expect(words(html)).toMatch(/Website \(optional\)/);
  });

  it("can always be sent, and then says what is missing", () => {
    expect(buttonOf(html, "Send application")).toMatchObject({ disabled: false });
  });
});

it("writes what is typed in normal letters, also inside a bold label", () => {
  expect(readFileSync("app/globals.css", "utf8")).toMatch(/:is\(input:not\([^)]*\)[^{]*\{[^}]*font-weight: 400;/);
});

it("tells everyone the way to a new password that works today", () => {
  const html = draw(<ContactPage />);
  expect(linkTo(html, "Get a new password")).toBe("/forgot-password");
  expect(words(html)).not.toMatch(/Students should contact their school\. School admins|Whether you are/);
});
