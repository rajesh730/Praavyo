// Writing opened to read: one box for the school, teachers and students, and
// the shared box it is drawn in.
import Modal from "@/components/shared/Modal";
import WritingReader, { writerLine } from "@/components/writing/WritingReader";
import { actions, draw, words } from "../helpers/drawnScreen";

const nothing = () => {};
const poem = {
  id: "w1", title: "My village", content: "The river is **blue** today.", tags: ["nature"],
  coverImage: { url: "https://example.com/river.jpg", caption: "Our river" },
  authorStudent: { name: "Sita Rai", grade: "Grade 4", rollNumber: "7" },
};
const reader = (props) => draw(<WritingReader writing={poem} onClose={nothing} {...props} />);

describe("a piece of writing opened to read", () => {
  it("shows the title, the cover, the text and the tags, each once", () => {
    const text = words(reader({ about: writerLine(poem) }));
    expect(text).toBe("My village Sita Rai · Grade 4 · Roll 7 Our river The river is blue today. #nature");
  });

  it("leaves out what is missing instead of a dash", () => {
    const plain = { ...poem, tags: [], coverImage: null, authorStudent: { name: "Sita Rai", grade: "Grade 4", rollNumber: "" } };
    expect(writerLine(plain)).toBe("Sita Rai\u00a0· Grade 4");
    expect(writerLine({})).toBe("");
    expect(words(reader({ writing: plain }))).toBe("My village The river is blue today.");
  });

  it("shows the whole cover, so the one who checks it sees all of the picture", () => {
    expect(reader()).toContain("object-contain");
  });

  it("keeps what can be done with it below the text", () => {
    const html = reader({ footer: <button type="button">Edit</button> });
    // The first is the X that closes it.
    expect(actions(html)).toEqual(["", "Edit"]);
    expect(words(html).endsWith("#nature Edit")).toBe(true);
  });

  it("shows the edit form in place of the text", () => {
    const text = words(reader({ editor: <p>Edit form</p> }));
    expect(text).toContain("Edit form");
    expect(text).not.toContain("The river is");
  });
});

describe("the shared box", () => {
  it("is not drawn while it is closed", () => {
    expect(draw(<Modal isOpen={false} title="Edit" onClose={nothing}>Text</Modal>)).toBe("");
  });

  it("shows the whole of a long title", () => {
    const html = draw(<Modal title="A very long title of a very long piece of writing" onClose={nothing}>Text</Modal>);
    expect(html).not.toMatch(/<h2[^>]*truncate/);
  });

  it("leaves the heading and the way out to a form that has its own", () => {
    const html = draw(<Modal bare title="Edit event" onClose={nothing}><form><h2>Edit event</h2></form></Modal>);
    expect(actions(html)).toEqual([]);
    expect(html).toContain('aria-label="Edit event"');
    expect(html.match(/<h2/g)).toHaveLength(1);
  });
});
