// Where someone is and how to reach them, on a narrow phone.
import OrganizerContact from "@/components/organizer/OrganizerContact";
import AudiencePicker, { audienceFields } from "@/components/location/AudiencePicker";
import { EmailLink, WebLink } from "@/components/shared/ContactLink";
import { shortPlace } from "@/lib/location/schoolPlace";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

it("breaks a long email after its @, not inside a word", () => {
  const html = draw(<EmailLink email="shreejanajyoti.school@gmail.com" />);
  expect(html).toContain("shreejanajyoti.school@<wbr/>gmail.com");
  expect(html).toContain('href="mailto:shreejanajyoti.school@gmail.com"');
  expect(html).not.toContain("break-all");
});

it("shows a website by its name, and still opens the whole address", () => {
  const html = draw(<WebLink url="https://www.sursangeet.org.np/" />);
  expect(linkTo(html, "www.sursangeet.org.np")).toBe("https://www.sursangeet.org.np/");
});

it("shows what is not a web address as text, never as a link", () => {
  expect(draw(<WebLink url="javascript:alert(1)" />)).toBe("javascript:alert(1)");
});

it("writes an organisation's email and website the same way", () => {
  const html = draw(<OrganizerContact organizer={{ email: "info@sursangeet.org.np", website: "https://sursangeet.org.np" }} />);
  expect(html).toContain("info@<wbr/>sursangeet.org.np");
  expect(linkTo(html, "sursangeet.org.np")).toBe("https://sursangeet.org.np");
});

it("says a place once when the municipality has the name of its district", () => {
  expect(shortPlace({ municipality: "Kathmandu", district: "Kathmandu" })).toBe("Kathmandu");
  expect(shortPlace({ municipality: "Suryabinayak", district: "Bhaktapur" })).toBe("Suryabinayak, Bhaktapur");
});

it("asks which schools should hear about it without saying each choice twice", () => {
  const html = draw(<AudiencePicker value={audienceFields()} onChange={() => {}} />);
  expect(words(html)).toMatch(/^Which schools should hear about it\?/);
  expect(actions(html)).toEqual(["All Nepal", "One province", "One district", "One municipality", "Chosen schools"]);
});

// An organisation reads its own details form: its name is already at the top
// of the screen, so the line under the heading only says who can change it.
describe("An organisation's own details form", () => {
  const OrganizationDetailsCard = require("@/components/organizer/OrganizationDetailsCard").default;

  test("says who changes the name, without repeating it or starting with a dot", () => {
    for (const profile of [{ organizationName: "Sur Sangeet", organizationType: "Music club" }, {}]) {
      const text = words(draw(<OrganizationDetailsCard profile={profile} onSaved={() => {}} />));
      expect(text).toMatch(/^About Save Speciality .* Contact Only schools see the contact person and phone\. Only Praavyo can change your organisation's name\. Contact person/);
    }
  });
});
