// Reading what students wrote: the School Wall, the magazine and one piece of
// writing, for students, teachers and the public.
import WritingCard from "@/components/writing/WritingCard";
import { IssueCard, IssueContents } from "@/components/writing/MagazineIssue";
import SchoolWallFeed from "@/components/student/SchoolWallFeed";
import StudentMagazineLibrary from "@/components/student/StudentMagazineLibrary";
import MagazineArticleDetail from "@/components/student/MagazineArticleDetail";
import useStudentReadingSurface from "@/lib/client/useStudentReadingSurface";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("@/lib/client/useStudentReadingSurface", () => ({ __esModule: true, default: jest.fn() }));

const poem = (over) => ({
  id: "w1", title: "The Voice of Nature", content: "Education is a morning sun,\nThat wakes the dreams in everyone.", tags: [], coverImage: null,
  publishedAt: "2026-08-26T00:00:00Z", authorGrade: "", authorAcademicYear: "", authorStudent: { id: "s1", name: "Rohit Thapa", grade: "Grade 10" }, ...over,
});
const headings = (html) => [...html.matchAll(/<h([1-3])\b([^>]*)>(.*?)<\/h\1>/gs)].map(([, , attributes, inner]) => ({ text: words(inner), hidden: attributes.includes("sr-only") }));

describe("one piece of writing in a list", () => {
  it("opens from anywhere on the card, without a second link", () => {
    const html = draw(<WritingCard article={poem()} href="/student/school-wall/w1" />);
    expect(actions(html)).toHaveLength(1);
    expect(html).toContain('href="/student/school-wall/w1"');
    for (const text of ["The Voice of Nature", "Rohit Thapa", "Grade 10", "Education is a morning sun"]) expect(actions(html)[0]).toContain(text);
    expect(html).not.toMatch(/Read (full )?writing/);
  });

  it("starts the piece in one run of text, so no line is wasted", () => {
    expect(draw(<WritingCard article={poem()} href="/x" />)).toContain("Education is a morning sun, That wakes the dreams in everyone.");
  });

  it("opens the feed card as a single link and shows its cover", () => {
    const html = draw(<WritingCard feedLayout article={poem({ coverImage: { url: "/cover.jpg", altText: "A tree" } })} href="/student/school-wall/w1" />);
    expect(actions(html)).toHaveLength(1);
    expect(html).toContain('href="/student/school-wall/w1"');
    expect(html).toContain('alt="A tree"');
    expect(words(html)).toContain("The Voice of Nature");
  });

  it("makes a shortened feed preview clear while keeping the whole card as one link", () => {
    const html = draw(<WritingCard feedLayout article={poem({ content: "A long story ".repeat(40) })} href="/student/school-wall/w1" />);
    expect(words(html)).toContain("... Read more");
    expect(actions(html)).toHaveLength(1);
    expect(html).toContain('href="/student/school-wall/w1"');
    expect(html).not.toContain("line-clamp-4");
  });

  it("does not suggest more to read for short feed writing", () => {
    const html = draw(<WritingCard feedLayout article={poem({ content: "A short story." })} href="/student/school-wall/w1" />);
    expect(words(html)).toContain("A short story.");
    expect(words(html)).not.toContain("Read more");
  });

  it("recognizes a long preview already capped by the public feed", () => {
    const html = draw(<WritingCard feedLayout article={poem({ content: "A".repeat(260) })} href="/student/school-wall/w1" />);
    expect(words(html)).toContain("... Read more");
  });

  it("can open in place instead, as a teacher's magazine does", () => {
    const html = draw(<WritingCard article={poem()} onOpen={() => {}} />);
    expect(html).toMatch(/^<button/);
  });

  it("says the grade it was written in, and never a bare number", () => {
    expect(words(draw(<WritingCard article={poem({ authorGrade: "Grade 8" })} href="/x" />))).toContain("Grade 8");
    expect(words(draw(<WritingCard article={poem({ authorStudent: { name: "Sita Rai", grade: "4" } })} href="/x" />))).toContain("Grade 4");
    expect(words(draw(<WritingCard article={poem({ authorStudent: null })} href="/x" />))).toContain("Student");
  });

  it("shows the first three hashtags and counts the rest", () => {
    const text = words(draw(<WritingCard article={poem({ tags: ["one", "two", "three", "four", "five"] })} href="/x" />));
    expect(text).toContain("#one #two #three +2");
    expect(text).not.toContain("#four");
  });
});

describe("the School Wall", () => {
  const wall = (items) => {
    useStudentReadingSurface.mockReturnValue({ data: { items }, loading: false, error: "" });
    return draw(<SchoolWallFeed />);
  };

  it("lets the tab above say its name", () => {
    const html = wall([poem()]);
    expect(headings(html)[0]).toEqual({ text: "School Wall", hidden: true });
    expect(html).not.toContain("Live student writing");
  });

  it("shows ten, then the next ones on request", () => {
    const html = wall(Array.from({ length: 24 }, (_, index) => poem({ id: `w${index}`, title: `Poem ${index}` })));
    expect(actions(html).filter((text) => text.includes("Poem"))).toHaveLength(10);
    expect(actions(html).at(-1)).toBe("Show 10 more");
  });

  it("opens a teacher's copy inside the teacher's own area", () => {
    useStudentReadingSurface.mockReturnValue({ data: { items: [poem()] }, loading: false, error: "" });
    expect(draw(<SchoolWallFeed surface={null} endpoint="/api/teacher/school-wall" articleHrefPrefix="/teacher/school-wall/" />)).toContain('href="/teacher/school-wall/w1"');
  });
});

describe("the magazine", () => {
  const issue = (over) => ({ id: "i1", title: "December Magazine 1", monthLabel: "December 2026", publishedAt: "2026-12-10T00:00:00Z", articleCount: 6, coverArticle: { title: "The Voice of Nature", coverImage: null }, ...over });
  const library = (issues) => {
    useStudentReadingSurface.mockReturnValue({ data: { issues }, loading: false, error: "" });
    return draw(<StudentMagazineLibrary />);
  };

  it("draws each issue as one card that opens it", () => {
    const html = draw(<IssueCard issue={issue()} href="/student/magazine/issues/i1" />);
    expect(actions(html)).toHaveLength(1);
    expect(words(html)).toContain("December Magazine 1");
    expect(words(html)).toContain("6 writings");
    expect(html).not.toMatch(/curated collection|Featuring|Open (issue|magazine)/i);
    expect(words(draw(<IssueCard issue={issue({ articleCount: 1 })} href="/x" />))).toContain("1 writing");
  });

  it("asks for a month only when there is more than one", () => {
    expect(library([issue(), issue({ id: "i2", title: "December Magazine 2" })])).not.toContain("<select");
    const two = library([issue(), issue({ id: "i2", title: "November Magazine 1", monthLabel: "November 2026" })]);
    expect(two).toContain("All months");
    expect(two).not.toContain("Curated by your school");
  });

  it("lists what is inside once", () => {
    const html = draw(<IssueContents issue={issue()} articles={[poem(), poem({ id: "w2", title: "My School" })]} hrefFor={(article) => `/student/magazine/${article.id}`} />);
    expect(html.split("The Voice of Nature")).toHaveLength(2);
    expect(headings(html)[0].text).toBe("December Magazine 1");
    expect(words(html)).toContain("2 writings");
    expect(html).toContain('href="/student/magazine/w2"');
  });
});

describe("reading one piece", () => {
  it("starts with the title and the writer, then the text", () => {
    const html = draw(<MagazineArticleDetail article={poem({ tags: ["nature"], magazineIssue: { id: "i1", title: "December Magazine 1" } })} />);
    const text = words(html);
    for (const part of ["The Voice of Nature", "Rohit Thapa", "Grade 10", "1 min read", "December Magazine 1", "#nature", "Education is a morning sun"]) expect(text).toContain(part);
    expect(text).not.toContain("Reading as");
    // No picture was added, so there is no empty picture to scroll past.
    expect(html).not.toContain("min-h-72");
  });

  it("shows the whole picture when there is one", () => {
    expect(draw(<MagazineArticleDetail article={poem({ coverImage: { url: "/p.jpg", altText: "A tree" } })} />)).toContain('alt="A tree"');
    expect(linkTo(draw(<MagazineArticleDetail article={poem()} />), "none")).toBeUndefined();
  });
});
