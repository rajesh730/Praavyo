// One school's public page, and the frame around every public page.
function mockRows(rows) { const q = {}; for (const m of ["select", "populate", "sort", "limit"]) q[m] = () => q; q.lean = async () => rows; return q; }
function mockModel() { return { __esModule: true, default: { find: jest.fn(() => mockRows([])), findOne: jest.fn(() => mockRows(null)), countDocuments: jest.fn(async () => 0) } }; }
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Achievement", () => mockModel());
jest.mock("@/models/MagazineIssue", () => mockModel());
jest.mock("@/models/SchoolMagazineArticle", () => mockModel());
jest.mock("@/models/SchoolShowcaseProfile", () => mockModel());
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/User", () => mockModel());
jest.mock("@pravyo/db/models/TeacherMembership", () => mockModel());
jest.mock("@/lib/admissions/schoolAdmission", () => ({ getAdmissionSeason: jest.fn() }));
jest.mock("@/lib/client/useHash", () => ({ __esModule: true, default: jest.fn(() => "") }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("next/cache", () => ({ unstable_cache: (load) => load }));
jest.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));

import Achievement from "@/models/Achievement";
import MagazineIssue from "@/models/MagazineIssue";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import User from "@/models/User";
import SchoolPage, { generateMetadata } from "@/app/schools/[id]/page";
import PublicPage from "@/components/public/PublicPage";
import SchoolForms from "@/components/public/SchoolForms";
import { getAdmissionSeason } from "@/lib/admissions/schoolAdmission";
import useHash from "@/lib/client/useHash";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

const ID = "65f000000000000000000001";
const GRADES = ["Nursery", "LKG", "UKG", "Grade 1", "Grade 2"];
const prize = (at, patch) => ({
  _id: `c${at}`, title: `Prize ${at}`, placement: "WINNER", certificateRecipientName: `Child ${at}`, student: { _id: `a${at}`, name: `Child ${at}`, grade: "Grade 2" },
  event: { _id: "e1", title: "Song contest", eventScope: "PLATFORM", publicResultsEnabled: true, resultsPublished: true }, certificateUrl: `/certificates/c${at}`, ...patch,
});

const page = async ({ user, profile = {}, prizes = [], magazines = [], students = 0, teachers = 0, season = { isOpen: true, academicYear: "2084", grades: GRADES, deadline: null, note: "" } } = {}) => {
  User.findOne.mockImplementation(() => mockRows({ _id: ID, schoolName: "Green Villege", schoolLocation: "Sirutar, Suryabinayak, Ward 2, Bhaktapur, Bagmati Province", ...user }));
  SchoolShowcaseProfile.findOne.mockImplementation(() => mockRows(profile));
  Achievement.find.mockImplementation(() => mockRows(prizes));
  MagazineIssue.find.mockImplementation(() => mockRows(magazines));
  SchoolMagazineArticle.find.mockImplementation(() => mockRows(magazines.map(({ _id }) => ({ magazineIssue: _id }))));
  Student.countDocuments.mockResolvedValue(students);
  TeacherMembership.countDocuments.mockResolvedValue(teachers);
  getAdmissionSeason.mockResolvedValue({ season, schoolGrades: GRADES });
  return draw(await SchoolPage({ params: Promise.resolve({ id: ID }) }));
};
const text = async (options) => words(await page(options));

beforeEach(() => useHash.mockReturnValue(""));

describe("the page of a school that wrote nothing yet", () => {
  it("has its name, its place and the two ways to reach it, and invents nothing", async () => {
    const html = await page();
    expect(words(html)).toContain("Green Villege Suryabinayak, Bhaktapur Apply for admission Send inquiry");
    expect([linkTo(html, "Apply for admission"), linkTo(html, "Send inquiry")]).toEqual(["#admission", "#inquiry"]);
    expect(words(html)).not.toMatch(/\b0\b|identity through|has not added|No public|will appear|Showcase your school|Recognized|not available|Explore/);
    expect(words(html)).not.toMatch(/About|Achievements|School magazine/);
  });

  it("stays inside the screen", async () => {
    expect(await page({ profile: { bannerImageUrl: "https://x.example/b.jpg" } })).not.toMatch(/w-screen|<textarea/);
  });
});

describe("the page of a school", () => {
  it("tells at a glance what is known, each thing once", async () => {
    const html = await page({ user: { principalName: "Hari Rai", establishedYear: 2055 }, students: 148, teachers: 16 });
    const seen = words(html);
    expect(seen).toContain("Grades Nursery–Grade 2");
    expect(seen).toContain("Students 148");
    expect(seen).toContain("Teachers 16");
    expect(seen.split("Hari Rai")).toHaveLength(2);
    expect(seen).toContain("Established 2055");
  });

  it("shows what the school wrote about itself", async () => {
    const seen = await text({ profile: { tagline: "Learning by doing", motto: "Light", summary: "We teach in the open air." } });
    expect(seen).toContain("Learning by doing");
    expect(seen).toContain("“Light”");
    expect(seen).toContain("About We teach in the open air.");
  });

  it("gives its phone, email, website and pages, each one tap away", async () => {
    const html = await page({ profile: { contactPhone: "01 555 1234", contactEmail: "a@b.example", websiteUrl: "gv.example", socialLinks: { facebook: "facebook.com/gv", tiktok: "" } } });
    expect(linkTo(html, "01 555 1234")).toBe("tel:015551234");
    expect(linkTo(html, "a@b.example")).toBe("mailto:a@b.example");
    expect(linkTo(html, "gv.example")).toBe("https://gv.example");
    expect(html).toMatch(/href="https:\/\/facebook\.com\/gv"[^>]*aria-label="Facebook"|aria-label="Facebook"[^>]*href="https:\/\/facebook\.com\/gv"/);
    expect(html).not.toContain("TikTok");
  });

  it("shows its map with the way there", async () => {
    const html = await page({ user: { schoolMapEmbedUrl: "https://www.google.com/maps/embed?pb=!1m18!2d85.3!3d27.6" } });
    expect(html).toContain("<iframe");
    expect(actions(html)).toContain("Get directions");
  });

  it("lists prizes only, one line each, without a dead link to a child's private page", async () => {
    const html = await page({ prizes: [prize(1), prize(2, { placement: "PARTICIPANT" }), prize(3, { event: { eventScope: "SCHOOL", publicResultsEnabled: true, resultsPublished: true } })] });
    const seen = words(html).slice(words(html).indexOf("Achievements"));
    expect(seen).toContain("Child 1 Winner Grade 2 Song contest Certificate");
    expect(seen).not.toMatch(/Child 2|Child 3|No school|Green Villege/);
    expect(html).not.toContain("/students/");
  });

  it("shows its magazines where old links look for them", async () => {
    const html = await page({ magazines: [{ _id: "m1", title: "Winter", titleEdited: true, publishedAt: "2026-12-01T00:00:00Z" }] });
    expect(html).toContain('id="writings"');
    expect(words(html)).toMatch(/School magazine Winter .*1 writing/);
    expect(html).toContain('href="/magazines/m1"');
  });

  it("is not found for a school that is not there", async () => {
    await expect(SchoolPage({ params: Promise.resolve({ id: "nothing" }) })).rejects.toThrow("404");
    User.findOne.mockImplementation(() => mockRows(null));
    await expect(SchoolPage({ params: Promise.resolve({ id: "65f000000000000000000009" }) })).rejects.toThrow("404");
  });

  it("gives its name to a link that is shared", async () => {
    await page({ profile: { tagline: "Learning by doing" } });
    expect(await generateMetadata({ params: Promise.resolve({ id: ID }) })).toMatchObject({ title: "Green Villege, Suryabinayak, Bhaktapur", description: expect.stringMatching(/^Learning by doing\. Green Villege, Suryabinayak, Bhaktapur, Nepal: /), alternates: { canonical: `/schools/${ID}` } });
  });
});

describe("the two forms of a school", () => {
  const school = { id: ID, name: "Green Villege" };
  const forms = (hash, season) => { useHash.mockReturnValue(hash); return draw(<SchoolForms school={school} grades={GRADES} admission={{ isOpen: true, academicYear: "2084", grades: ["Grade 1", "Grade 2"], deadline: "2027-04-10T00:00:00Z", note: "Bring a photo.", ...season }} />); };

  it("open only when asked for, by a tap or by a link", () => {
    expect(forms("")).not.toContain("<form");
    expect(forms("admission").match(/<form/g)).toHaveLength(1);
    expect(forms("admission")).toContain('id="admission"');
    expect(forms("inquiry").match(/<form/g)).toHaveLength(1);
    expect(forms("inquiry")).toContain('id="inquiry"');
  });

  it("tell what a family must know before they start, and how to close", () => {
    const html = forms("admission");
    expect(words(html)).toMatch(/Admission for 2084 .*Grades 1–2 · Last day .*Bring a photo\./);
    expect(html).toMatch(/<a href="#top"[^>]*aria-label="Close"/);
  });

  it("take applications for next year once the season is over", () => {
    expect(actions(forms("", { isOpen: false }))[0]).toBe("Apply for next year");
    expect(words(forms("admission", { isOpen: false }))).toMatch(/Admission is closed for this year\. .*next year/);
  });

  it("offer the inquiry alone to a visitor of a school without an admission form", () => {
    useHash.mockReturnValue("admission");
    const html = draw(<SchoolForms school={school} grades={[]} admission={null} />);
    expect(actions(html)).toEqual(["Send inquiry"]);
    expect(html).not.toContain("<form");
  });
});

describe("the frame of every public page", () => {
  const html = draw(<PublicPage active="schools"><p>Inside</p></PublicPage>);

  it("gives a phone a search button that can be tapped anywhere", () => {
    expect(html).toMatch(/<a [^>]*aria-label="Search"[^>]*href="\/search"|<a [^>]*href="\/search"[^>]*aria-label="Search"/);
    expect(html.match(/<a [^>]*aria-label="Search"[^>]*>|<a [^>]*href="\/search"[^>]*>/)[0]).toMatch(/btn-icon/);
  });

  it("ends with the small print on a phone, where no menu stands beside it", () => {
    const end = html.slice(html.indexOf("Inside"));
    expect(actions(end).slice(0, 3)).toEqual(["Privacy", "Terms", "Contact"]);
    expect(end).toContain("xl:hidden");
  });
});
