// Likes and comments under student writing: what may be said, and who sees what.
import { READY_SENTENCES, checkOwnWords, likeLine, mayUseOwnWords } from "@/lib/writing/kindWords";
import { CommentRow } from "@/components/social/Comments";
import Comments from "@/components/social/Comments";
import LikeBar from "@/components/social/LikeBar";
import { WriterBoard } from "@/components/social/WriterView";
import { shareAddress } from "@/components/social/ShareSheet";
import { buttonOf, draw, linkTo, words } from "../helpers/drawnScreen";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/", useSearchParams: () => ({ get: () => null }) }));

describe("own words", () => {
  it("pass only inside one school, from Grade 6 up", () => {
    const sita = { role: "STUDENT", grade: "Grade 8", school: "s1" };
    expect(mayUseOwnWords(sita, "s1")).toBe(true);
    expect(mayUseOwnWords(sita, "s2")).toBe(false);
    expect(mayUseOwnWords({ ...sita, grade: "Grade 5" }, "s1")).toBe(false);
    expect(mayUseOwnWords({ ...sita, school: "" }, null)).toBe(false);
    expect(mayUseOwnWords({ role: "TEACHER", school: "s1" }, "s1")).toBe(true);
  });

  it("have no number, link or bad word in them", () => {
    expect(checkOwnWords("  I like   the river ")).toEqual({ value: "I like the river" });
    for (const bad of ["", "call me 9841234567", "see www.example.com", "you are a bitch", "x".repeat(301)]) expect(checkOwnWords(bad).error).toBeTruthy();
  });
});

describe("who likes it", () => {
  it.each([
    [{}, ""],
    [{ liked: true, likes: 1 }, "1 like: You"],
    [{ names: ["Asmita"], likes: 1 }, "1 like: Asmita"],
    [{ names: ["Asmita", "Bikash"], likes: 2 }, "2 likes: Asmita and Bikash"],
    [{ liked: true, names: ["Asmita"], likes: 2 }, "2 likes: You and Asmita"],
    [{ liked: true, names: ["Asmita", "Bikash"], likes: 3 }, "3 likes: You, Asmita and others"],
    [{ names: ["Asmita", "Bikash"], likes: 12 }, "12 likes: Asmita, Bikash and others"],
  ])("%j is %j", (given, text) => expect(likeLine(given)).toBe(text));
});

const comment = { id: "c1", name: "Asmita KC", about: "Grade 8", text: "I felt the same", shown: true };
const social = { id: "w1", title: "The River", writerName: "Bikash", comments: [comment], canComment: true, ownWords: true, names: [], waiting: [] };

describe("under a piece of writing", () => {
  it("offers the ready sentences, without one already said", () => {
    const html = draw(<Comments social={{ ...social, comments: [{ ...comment, mine: true }] }} act={() => {}} />);
    expect(buttonOf(html, READY_SENTENCES[0])).toBeTruthy();
    expect(buttonOf(html, "I felt the same")).toBeFalsy();
    expect(buttonOf(html, "Write your own words")).toBeTruthy();
    expect(buttonOf(draw(<Comments social={{ ...social, ownWords: false }} act={() => {}} />), "Write your own words")).toBeFalsy();
  });

  it("tells the sender only that the writer reads it first", () => {
    expect(words(draw(<CommentRow comment={{ ...comment, mine: true, shown: false }} writerName="Bikash" />))).toMatch(/Bikash reads it first/);
  });

  it("shows everyone how many likes it has, and gives the writer their own page", () => {
    const bar = (own) => draw(<LikeBar id="w1" title="The River" writerName="Bikash" social={{ names: ["Asmita"], likes: 5, own, everyone: true }} commentsHref="/x#comments" />);
    expect(words(bar(false))).toContain("5 likes: Asmita and others");
    expect(buttonOf(bar(false), "Like")).toBeTruthy();
    expect(linkTo(bar(true), "Likes")).toBe("/student/writing/w1/readers");
  });

  it("gives the writer the numbers and the decision", () => {
    const html = draw(<WriterBoard social={{ ...social, likes: 18, readers: 64, waiting: [{ ...comment, id: "c2", shown: false }] }} act={() => {}} onReport={() => {}} />);
    expect(words(html)).toMatch(/18/);
    expect(buttonOf(html, "Show it")).toBeTruthy();
    expect(buttonOf(html, "Do not show")).toBeTruthy();
  });
});

it("gives away a public address only for public writing", () => {
  expect(shareAddress("w1", true)).toBe("/writings/w1");
  expect(shareAddress("w1", false)).toBe("/student/school-wall/w1");
});
