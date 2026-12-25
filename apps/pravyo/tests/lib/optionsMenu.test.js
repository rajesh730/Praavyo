// The options of one thing (a piece of writing, a round, a notice): every
// option must be reachable wherever that thing stands on the screen.
import { OptionsList, menuPlace } from "@pravyo/ui/optionsMenu";
import { actions, buttonOf, draw, words } from "../helpers/drawnScreen";

const screen = { width: 1280, height: 800 };
const button = (top) => ({ top, bottom: top + 40, right: 1200 });

describe("where the menu opens on a computer", () => {
  it("opens under its button when there is room", () => {
    expect(menuPlace(button(100), 300, screen)).toMatchObject({ top: 144, right: 80 });
  });

  it("opens upwards at the bottom of the screen, so no option is hidden", () => {
    const place = menuPlace(button(700), 300, screen);
    expect(place.top).toBeUndefined();
    expect(place.bottom).toBe(104);
    expect(place.maxHeight).toBeGreaterThanOrEqual(300);
  });

  it("scrolls inside itself when it is taller than the screen", () => {
    expect(menuPlace(button(380), 2000, screen).maxHeight).toBeLessThan(400);
  });

  it("stays on the screen when its button is at the very edge", () => {
    expect(menuPlace({ top: 100, bottom: 140, right: 1290 }, 300, screen).right).toBe(8);
  });
});

describe("the options", () => {
  const options = [
    { label: "Read", onSelect: () => {} },
    null,
    false,
    { label: "Edit", onSelect: () => {}, disabled: true },
    { label: "Delete", onSelect: () => {}, danger: true },
  ];

  it("shows each option once and leaves out the ones that do not apply", () => {
    expect(actions(draw(<OptionsList options={options} />))).toEqual(["Read", "Edit", "Delete"]);
  });

  it("marks what cannot be used now and what deletes", () => {
    const html = draw(<OptionsList options={options} />);
    expect(buttonOf(html, "Edit").disabled).toBe(true);
    expect(html).toMatch(/is-danger[^>]*>[^]*Delete/);
  });

  it("explains itself in one line when it must", () => {
    expect(words(draw(<OptionsList options={options} note="Make it private to edit it." />))).toContain("Make it private to edit it.");
  });
});
