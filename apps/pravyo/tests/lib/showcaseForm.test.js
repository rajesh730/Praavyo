// School Profile > Public page: what visitors read, in one short form.
import ShowcaseForm from "@/components/school/ShowcaseForm";
import ImageUploadField from "@/components/media/ImageUploadField";
import { actions, draw, words } from "../helpers/drawnScreen";

const profile = {
  school: "s1", schoolName: "Sagarmatha School", tagline: "", summary: "", motto: "", logoUrl: "", bannerImageUrl: "",
  websiteUrl: "", contactEmail: "", contactPhone: "", socialLinks: {}, visibility: "PRIVATE",
};
const form = (props = {}, changes = {}) => draw(
  <ShowcaseForm profile={{ ...profile, ...changes }} onChange={() => {}} onLogo={() => {}} onCover={() => {}} onSubmit={() => {}} {...props} />,
);

describe("the public page form", () => {
  it("gives the link only while the saved page is public", () => {
    expect(words(form())).not.toContain("Copy public link");
    // Chosen, but not saved yet: the link would open nothing new.
    expect(words(form({ published: false }, { visibility: "PUBLIC" }))).not.toContain("Copy public link");
    expect(words(form({ published: true }, { visibility: "PUBLIC" }))).toContain("Copy public link");
  });

  it("asks who can see it with the same two buttons as every profile", () => {
    const html = form({}, { visibility: "PUBLIC" });
    expect(html).toMatch(/aria-pressed="false"[^>]*>(?:(?!<\/button>).)*Only us/);
    expect(html).toMatch(/aria-pressed="true"[^>]*>(?:(?!<\/button>).)*Everyone/);
  });

  it("does not show a copy of itself, or numbers and dates nobody edits here", () => {
    const text = words(form({ published: true }, { visibility: "PUBLIC", highlightMetrics: { eventsHosted: 4 }, updatedAt: "2026-12-20" }));
    expect(text).not.toMatch(/Preview|Metrics|Participation Rate|Last updated|words \//);
    expect(text.match(/Copy public link/g)).toHaveLength(1);
  });

  it("keeps the six social links folded away, with how many are filled in", () => {
    const html = form({}, { socialLinks: { facebook: "https://facebook.com/x", youtube: "https://youtube.com/@x" } });
    expect(html).toMatch(/<details(?![^>]* open)/);
    expect(words(html)).toMatch(/Social links\s+2 added/);
    expect(words(form())).not.toMatch(/0 added/);
  });

  it("has one Save button, with the answer beside it", () => {
    expect(actions(form()).filter((name) => /save/i.test(name))).toEqual(["Save"]);
    expect(words(form({ savedMessage: "Saved." }))).toContain("Saved.");
    expect(form({ error: "Website must be a full address." })).toMatch(/role="alert"[^>]*>[^<]*Website must be/);
  });
});

describe("choosing a picture", () => {
  it("does not explain how the picture is stored", () => {
    expect(words(draw(<ImageUploadField purpose="SCHOOL_COVER" label="Add a cover" onChange={() => {}} />))).toBe("Add a cover");
  });

  it("shows a whole logo, not the middle of it", () => {
    const shown = (purpose) => draw(<ImageUploadField purpose={purpose} value={{ url: "/a.webp" }} onChange={() => {}} />);
    expect(shown("REPORT_CARD_IMAGE")).toContain("object-contain");
    expect(shown("SCHOOL_COVER")).toContain("object-cover");
  });
});
