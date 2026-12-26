/** Super Admin → School Spotlight, and the school's own card on Home. */
import { SpotlightRow } from "@/components/admin/SchoolSpotlightManager";
import { ScoreCard } from "@/components/school/SchoolScoreCard";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));

const parts = [{ key: "teachers", label: "Teachers", points: 20, most: 25 }, { key: "writing", label: "Student writing", points: 8, most: 20 }];

it("a school in Spotlight has its place, its points, why, and one button", () => {
  const html = draw(<ul><SpotlightRow school={{ id: "s1", name: "Hill School", place: "Kaski", points: 28, parts }} rank={1} button="Hide" onPress={() => {}} /></ul>);
  expect(words(html)).toMatch(/1 Hill School Kaski Teachers 20\/25\s?· Student writing 8\/20 28 points Hide/);
  expect(actions(html)).toHaveLength(1);
});

describe("the card on a school's Home", () => {
  const step = (label, gain) => ({ label, gain, href: `/x/${gain}` });
  const card = (patch) => draw(<ScoreCard score={{ points: 28, parts, isPublic: true, steps: [step("Publish your latest results", 25), step("B", 12), step("C", 5), step("D", 3)], ...patch }} />);

  it("says the points and the three things that bring most", () => {
    const html = card();
    expect(words(html)).toContain("28 of 100");
    expect(words(html)).toContain("Publish your latest results +25 B +12 C +5 Where");
    expect(linkTo(html, "Publish your latest results +25")).toBe("/x/25");
    expect(words(html)).not.toMatch(/public page to be/);
  });

  it("first asks for a public page where there is none", () => {
    expect(linkTo(card({ isPublic: false }), "Publish your public page to be on the home page")).toBe("/school/dashboard?tab=showcase");
  });
});
