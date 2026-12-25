// The long lists a visitor sees: event results and training certificates.
import PublicResultsTable from "@/components/public/PublicResultsTable";
import PublicTrainingCertificates from "@/components/public/PublicTrainingCertificates";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));

const times = (count, make) => Array.from({ length: count }, (_, at) => make(at + 1));

describe("the results of an event", () => {
  const person = (at, patch) => ({ _id: `a${at}`, studentName: `Student ${at}`, schoolId: "s1", schoolName: "Test School", placement: "PARTICIPANT", certificateUrl: `/certificates/c${at}`, ...patch });
  const list = (achievements) => draw(<PublicResultsTable resultsPublished achievements={achievements} />);

  it("is one line each: the name, a prize, the school and the certificate", () => {
    const html = list([person(1, { placement: "WINNER" }), person(2)]);
    expect(words(html)).toBe("Results Student 1 Winner Test School Certificate Student 2 Test School Certificate");
    expect(linkTo(html, "Test School")).toBe("/schools/s1");
    expect(linkTo(html, "Certificate")).toBe("/certificates/c1");
  });

  it("leaves out what a person does not have", () => {
    expect(words(list([person(1, { schoolId: "", schoolName: "", certificateUrl: "" })]))).toBe("Results Student 1 No school on Praavyo");
  });

  it("can be searched and filtered when it is long, and opens in parts", () => {
    const html = list(times(30, (at) => person(at, at === 1 ? { placement: "WINNER" } : {})));
    expect(html).toContain('placeholder="Search name or school"');
    expect(words(html)).toContain("All placements Winner Participant");
    expect(html.match(/<li\b/g)).toHaveLength(20);
    expect(actions(html).at(-1)).toBe("Show 10 more");
  });

  it("says when there is nothing to show yet", () => {
    expect(words(draw(<PublicResultsTable achievements={[]} />))).toBe("Results Not published yet.");
  });
});

describe("the certificates of a training", () => {
  const person = (at, patch) => ({ id: `t${at}`, name: `Teacher ${at}`, schoolId: "s1", schoolName: "Test School", grade: "", url: `/certificates/t${at}`, code: `PRV-${at}`, ...patch });

  it("has the same lines, with the grade of a student", () => {
    expect(words(draw(<PublicTrainingCertificates certificates={[person(1), person(2, { schoolId: "s2", schoolName: "Hill School", grade: "Grade 5" })]} />)))
      .toBe("Certificates Teacher 1 Test School Certificate Teacher 2 Hill School · Grade 5 Certificate");
  });

  it("does not repeat the school on every line when only one took part", () => {
    const html = draw(<PublicTrainingCertificates certificates={times(12, (at) => person(at, at === 2 ? { grade: "Grade 5" } : {}))} />);
    expect(words(html)).toContain("Teacher 1 Certificate Teacher 2 Grade 5 Certificate");
    expect(words(html)).not.toContain("Test School");
    expect(html).toContain('placeholder="Search name"');
    expect(html).not.toMatch(/<span class="block text-sm text-muted"><\/span>/);
  });

  it("is not there before the first certificate", () => {
    expect(draw(<PublicTrainingCertificates certificates={[]} />)).toBe("");
  });

  it("offers only filters with something to choose", () => {
    const html = draw(<PublicTrainingCertificates certificates={times(12, (at) => person(at, { grade: at > 6 ? "Grade 6" : "Grade 5" }))} />);
    expect(words(html)).toContain("All grades Grade 5 Grade 6");
    expect(words(html)).not.toContain("All schools");
  });
});
