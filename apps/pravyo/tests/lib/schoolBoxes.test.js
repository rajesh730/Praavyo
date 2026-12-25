// The small boxes of the school's screens, drawn in the shared box.
import CredentialsModal from "@/components/auth/CredentialsModal";
import BulkCardsDialog from "@/components/school/BulkCardsDialog";
import MessageGuardianDialog from "@/components/school/MessageGuardianDialog";
import ParentCardDialog from "@/components/school/ParentCardDialog";
import { actions, draw, words } from "../helpers/drawnScreen";

const nothing = () => {};

describe("the login details of a new account", () => {
  const box = (credentials) => draw(<CredentialsModal isOpen credentials={credentials} onClose={nothing} />);

  it("shows each detail once, and only those there are", () => {
    const text = words(box({ username: "sita.rai", password: "blue-river-9" }));
    expect(text).toContain("Username sita.rai");
    expect(text).toContain("Password blue-river-9");
    expect(text).not.toContain("Email");
  });

  it("names every button, so nobody has to guess an icon", () => {
    const html = box({ username: "sita.rai", email: "sita@example.com", password: "blue-river-9" });
    ["Copy username", "Copy email", "Copy password", "Hide password"].forEach((name) => expect(html).toContain(`aria-label="${name}"`));
  });

  it("names the accounts when there are more than one", () => {
    const text = words(box([{ name: "Sita Rai", password: "a1" }, { name: "Ram Rai", password: "b2" }]));
    expect(text).toContain("Sita Rai");
    expect(text).toContain("Ram Rai");
  });

  it("is not drawn without an account", () => {
    expect(box(null)).toBe("");
  });
});

describe("the boxes about one family", () => {
  it("writes to one guardian, and says who will not see it", () => {
    const html = draw(<MessageGuardianDialog linkId="l1" guardianName="Hari Rai" studentName="Sita Rai" onClose={nothing} />);
    expect(words(html)).toContain("Only Hari Rai will see this. Other guardians of Sita Rai will not.");
    expect(actions(html)).toEqual(["", "Send"]);
  });

  it("shows a card with its ways to send it, and one way out", () => {
    const html = draw(<ParentCardDialog parentIdentifier="PRV-P-ABCDEF" linkId="l1" schoolName="Green School" studentName="Sita Rai" guardianName="Hari Rai" onClose={nothing} />);
    expect(actions(html).filter((name) => name === "Done")).toEqual([]);
    expect(words(html).match(/PRV-P-ABCDEF/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Download card as a picture"');
  });

  it("lets a long choice about cards wrap, instead of running out of the box", () => {
    const html = draw(<BulkCardsDialog grades={[]} selectedStudentIds={["s1", "s2"]} onClose={nothing} />);
    expect(words(html)).toContain("Also print for guardians who are already signed in");
    expect(html).not.toMatch(/<label[^>]*class="[^"]*\bbtn\b/);
  });
});
