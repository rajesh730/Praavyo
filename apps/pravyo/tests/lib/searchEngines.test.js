/** What search engines are told: each public page is its own, and only public facts. */
import fs from "fs";
import { schoolData } from "@/lib/public/structuredData";
import StructuredData from "@/components/public/StructuredData";
import robots from "@/app/robots";
import { draw } from "../helpers/drawnScreen";

it("no page inherits the address of the home page", () => {
  const code = fs.readFileSync("app/layout.js", "utf8").replace(/^\s*\/\/.*$/gm, "");
  expect(code).not.toMatch(/canonical|url: siteUrl/);
  for (const page of ["page.js", "schools/page.js", "schools/[id]/page.js", "events/page.js", "events/[id]/page.js", "winners/page.js", "student-voices/page.js", "trainings/page.js", "organisations/page.js"]) {
    expect([page, fs.readFileSync(`app/${page}`, "utf8").includes("canonical")]).toEqual([page, true]);
  }
});

it("logos may be read, accounts not", () => {
  expect(robots().rules).toMatchObject({ allow: expect.arrayContaining(["/api/media/"]), disallow: expect.arrayContaining(["/school/", "/api/"]) });
});

it("a school is told with what its page shows, and its name cannot end the script", () => {
  const school = { id: "s1", name: "Hill </script><b>", place: "Kaski", address: "", tagline: "", story: "", logoUrl: "/api/media/r2/1", bannerUrl: "", contact: { phone: "01-555", email: "", website: "javascript:x", pages: { facebook: "https://facebook.com/hill" } } };
  const [facts, trail] = schoolData(school)["@graph"];
  expect(facts).toMatchObject({ "@type": "School", logo: "https://www.praavyo.com/api/media/r2/1", telephone: "01-555", sameAs: ["https://facebook.com/hill"] });
  expect(trail.itemListElement).toHaveLength(2);
  expect(draw(<StructuredData data={schoolData(school)} />).match(/<\/script>/g)).toHaveLength(1);
});
