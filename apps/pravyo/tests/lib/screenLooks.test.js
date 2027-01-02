/** A student sees on every screen where they are: its own picture, colour and one short line. */
import ScreenHead from "@/components/student/ScreenHead";
import { getRoleNavigationLinks } from "@/components/navigation/appNavigation";
import { isYoungStudent, SCREEN_LOOKS } from "@/lib/students/screenLooks";
import { draw, words } from "../helpers/drawnScreen";

const school = getRoleNavigationLinks("STUDENT", { messages: true });
const alone = getRoleNavigationLinks("STUDENT", { independent: true, messages: true });
const head = (path, links = school) => draw(<ScreenHead pathname={path} link={links.find((link) => link.href === path)} hasSearch={links === school} />);

it("has a look for every screen in the menu", () => {
  for (const link of [...school, ...alone]) expect([link.name, Boolean(SCREEN_LOOKS[link.href])]).toEqual([link.name, true]);
});

it("says the name once and what the screen is for", () => {
  expect(words(head("/student/messages"))).toBe("Messages Write to your friends");
  expect(words(head("/student/connections", alone))).toMatch(/^Connections /);
  // These have a clear top of their own.
  for (const path of ["/student/journey", "/student/learn", "/student/khoj"]) expect(head(path)).toBe("");
  expect(draw(<ScreenHead pathname="/student/notices" link={undefined} />)).toBe("");
});

it("has search on the Wall, only for a student who has that screen", () => {
  const search = (html) => /href="\/student\/search"/.test(html);
  expect([search(head("/student/school-wall")), search(head("/student/school-wall", alone))]).toEqual([true, false]);
});

it("knows a student of up to about 14 years", () => {
  expect(["Grade 1", "Grade 9", "Grade 10", "Grade 12", "", undefined].map(isYoungStudent)).toEqual([true, true, false, false, false, false]);
});
