/** Super Admin's lists of schools and organisers: where each stands, who to call, and what can be done. */
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { calendarPreference: "AD" } } }) }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));

import AccountManager from "@/components/admin/AccountManager";
import EditAccountDialog from "@/components/admin/EditAccountDialog";
import { ORGANIZERS, SCHOOLS, askAbout, changedFields } from "@/lib/admin/accounts";
import { placeOf, shortPlace } from "@/lib/location/schoolPlace";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

const school = (patch) => ({
  _id: "s1", schoolName: "Himal Academy", principalName: "Asha Rai", email: "office@himal.example", schoolPhone: "01-555 0001",
  schoolLocation: "Suryabinayak, Bhaktapur, Bagmati Province", province: "Bagmati Province", district: "Bhaktapur", municipality: "Suryabinayak",
  website: "", status: "APPROVED", ...patch,
});
const organiser = (patch) => ({
  id: "o1", name: "Deepa Karki", organizationName: "Everest Dance Studio", organizationType: "Dance school", email: "deepa@everest.example", phone: "9800000099",
  province: "Gandaki Province", district: "Kaski", municipality: "Pokhara", website: "", status: "APPROVED", ...patch,
});
const list = (kind, rows) => draw(<AccountManager kind={kind} rows={rows} onSaved={() => {}} onDeleted={() => {}} />);
const FOUR = ["Reset password", "Edit details", "Deactivate", "Activate", "Delete"];

describe("where a school is", () => {
  it("uses what is saved, and the address text of an older school for the rest", () => {
    const older = { schoolLocation: "Suryabinayak, Ward 4, Katunje, Bhaktapur, Bagmati Province, Postal Code 44800" };
    expect(placeOf(older)).toEqual({ province: "Bagmati Province", district: "Bhaktapur", municipality: "Suryabinayak" });
    expect(placeOf(school({ municipality: "Changunarayan" })).municipality).toBe("Changunarayan");
  });

  it("is said in two words, or as its whole address when that is all there is", () => {
    expect(shortPlace(school())).toBe("Suryabinayak, Bhaktapur");
    expect(shortPlace({ schoolLocation: "Dhulikhel" })).toBe("Dhulikhel");
    expect(shortPlace({})).toBe("");
  });
});

describe("a list of accounts", () => {
  it("says in words whether they can sign in, never as a code", () => {
    const html = list(SCHOOLS, [school(), school({ _id: "s2", status: "SUBSCRIBED" }), school({ _id: "s3", status: "UNSUBSCRIBED" }), school({ _id: "s4", status: "REJECTED" })]);
    expect(html).not.toMatch(/SUBSCRIBED|APPROVED|REJECTED/);
    expect(words(html)).toContain("Not active");
    expect(words(html)).toContain("Rejected");
  });

  it("calls and writes to the school from its row", () => {
    const html = list(SCHOOLS, [school()]);
    expect(words(html)).toContain("Asha Rai");
    expect(linkTo(html, "01-555 0001")).toBe("tel:015550001");
    expect(linkTo(html, "office@himal.example")).toBe("mailto:office@himal.example");
  });

  it("warns that a phone number is missing, because the account cannot be activated without one", () => {
    expect(words(list(SCHOOLS, [school({ schoolPhone: "" })]))).toContain("Phone missing");
    expect(words(list(ORGANIZERS, [organiser({ phone: "" })]))).toContain("Phone missing");
  });

  it("offers the same four buttons in every row; only Delete is red", () => {
    for (const [kind, row] of [[SCHOOLS, school], [ORGANIZERS, organiser]]) {
      const active = list(kind, [row()]);
      expect(actions(active).filter((name) => FOUR.includes(name))).toEqual(["Reset password", "Edit details", "Deactivate", "Delete"]);
      expect(active.match(/btn-danger/g)).toHaveLength(1);
      expect(actions(list(kind, [row({ status: "UNSUBSCRIBED" })]))).toContain("Activate");
    }
  });

  it("offers a search only when there are too many to look through", () => {
    const many = Array.from({ length: 12 }, (_, i) => school({ _id: `s${i}`, schoolName: `School ${i}` }));
    expect(list(SCHOOLS, [school()])).not.toContain('type="search"');
    expect(list(SCHOOLS, many)).toContain('placeholder="Search schools"');
  });

  it("shows each school's IEMIS number or that it is not set", () => {
    expect(words(list(SCHOOLS, [school({ iemisNumber: "123456789" })]))).toContain("IEMIS: 123456789");
    expect(words(list(SCHOOLS, [school()]))).toContain("IEMIS: Not set");
    expect(words(list(ORGANIZERS, [organiser()]))).not.toContain("IEMIS:");
  });

  it("names the kind of organisation under its name", () => {
    expect(words(list(ORGANIZERS, [organiser()]))).toContain("Everest Dance Studio Dance school");
  });
});

describe("editing an account", () => {
  it("opens with everything that is saved, the municipality too", () => {
    const html = draw(<EditAccountDialog kind={SCHOOLS} row={school()} onClose={() => {}} onSaved={() => {}} />);
    expect(html).toContain('value="Himal Academy"');
    expect(html).toContain('value="Suryabinayak"');
    expect(html).toMatch(/<option[^>]*selected[^>]*>Bhaktapur</);
    expect(html).toMatch(/<option[^>]*selected[^>]*>Bagmati Province</);
  });

  it("sends only what was changed, so nothing else can be wiped", () => {
    const saved = SCHOOLS.form(school());
    expect(changedFields(saved, saved)).toEqual({});
    expect(changedFields(saved, { ...saved, schoolPhone: "01-5550002" })).toEqual({ schoolPhone: "01-5550002" });
    expect(changedFields(saved, { ...saved, website: "", municipality: "" })).toEqual({ municipality: "" });
  });

  it("asks for the contact person and the organisation of an organiser", () => {
    const html = words(draw(<EditAccountDialog kind={ORGANIZERS} row={organiser()} onClose={() => {}} onSaved={() => {}} />));
    expect(html).toContain("Organisation name");
    expect(html).toContain("Contact person");
    expect(html).not.toContain("Principal");
  });
});

describe("the question before a change", () => {
  it("says what happens to the account in plain words", () => {
    const ask = (action, kind = SCHOOLS, row = school()) => askAbout(action, kind, kind.read(row));
    expect(ask("APPROVE")).toMatchObject({ title: "Approve Himal Academy?", confirmLabel: "Approve" });
    expect(ask("APPROVE").message).toMatch(/email/);
    expect(ask("REJECT").message).toMatch(/cannot sign in/);
    expect(ask("DEACTIVATE").message).toMatch(/cannot sign in/);
    expect(ask("DELETE").message).toMatch(/cannot be undone/);
    // An organiser gets no email when the account is switched on again.
    expect(ask("ACTIVATE").message).toMatch(/email/);
    expect(ask("ACTIVATE", ORGANIZERS, organiser()).message).not.toMatch(/email/);
    for (const action of ["APPROVE", "REJECT", "ACTIVATE", "DEACTIVATE", "RESET", "DELETE"]) {
      expect(JSON.stringify(ask(action))).not.toMatch(/APPROVED|SUBSCRIBED|REJECTED/);
    }
  });
});
