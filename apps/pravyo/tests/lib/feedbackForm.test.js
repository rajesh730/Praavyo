// Sending feedback: the same form for students, parents, teachers and schools.
import FeedbackForm, { RatingStars, SentFeedback } from "@/components/feedback/FeedbackForm";
import { translate } from "@/lib/parents/parentI18n";
import { actions, draw, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));

const t = (key, params) => translate("en", key, params);
const nepali = Object.assign((key, params) => translate("ne", key, params), { locale: "ne" });
const stars = (html) => [...html.matchAll(/<button\b[^>]*aria-label="([^"]*)"[^>]*>/g)].map(([tag, label]) => ({ label, on: tag.includes('aria-pressed="true"') }));

describe("the form", () => {
  it("leaves the title to the page", () => {
    for (const audience of ["student", "teacher", "parent", "school"]) {
      expect(draw(<FeedbackForm audience={audience} schoolName="Green School" />)).not.toMatch(/<h[1-3]/);
    }
  });

  it("says nothing about old feedback when none was sent", () => {
    const text = words(draw(<FeedbackForm audience="student" />));
    expect(text).not.toContain("My Feedback");
    expect(text).not.toContain("No feedback");
    expect(text).toContain("Send to my school");
    expect(text).not.toContain("Title");
  });
});

describe("the rating", () => {
  it("is five stars to tap, and says which one is chosen", () => {
    const html = draw(<RatingStars value={4} onChange={() => {}} t={t} />);
    expect(stars(html).map(({ label }) => label)).toEqual(["1 star", "2 stars", "3 stars", "4 stars", "5 stars"]);
    expect(stars(html).filter(({ on }) => on).map(({ label }) => label)).toEqual(["4 stars"]);
    expect(html).not.toContain("<select");
  });

  it("speaks Nepali to a parent who reads Nepali", () => {
    expect(stars(draw(<RatingStars value={null} onChange={() => {}} t={nepali} />))[0].label).toContain("तारा");
  });

  it("clears when the same star is tapped again", () => {
    const chosen = [];
    const { props } = RatingStars({ value: 4, onChange: (value) => chosen.push(value), t });
    const buttons = props.children.flat().filter((child) => child?.type === "button");
    buttons[3].props.onClick();
    buttons[1].props.onClick();
    expect(chosen).toEqual([null, 2]);
  });
});

describe("what was sent", () => {
  const item = { id: "f1", title: "More books", message: "Please add story books.", type: "SUGGESTION", rating: 4, status: "REVIEWED", createdAt: "2026-12-20T05:00:00Z" };

  it("shows each one with what happened to it", () => {
    const text = words(draw(<SentFeedback items={[item]} t={t} />));
    for (const part of ["My Feedback", "More books", "Please add story books.", "Suggestion", "4", "Read by the school"]) expect(text).toContain(part);
  });

  it("is hidden while there is none, and shows a long list in parts", () => {
    expect(draw(<SentFeedback items={[]} t={t} />)).toBe("");
    const many = draw(<SentFeedback items={Array.from({ length: 12 }, (_, index) => ({ ...item, id: `f${index}` }))} t={t} />);
    expect(actions(many).at(-1)).toBe("Show 2 more");
    const inNepali = draw(<SentFeedback items={Array.from({ length: 12 }, (_, index) => ({ ...item, id: `f${index}` }))} t={nepali} />);
    expect(actions(inNepali).at(-1)).not.toMatch(/[a-z]/i);
  });
});
