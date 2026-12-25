// "Turn off" in Settings has to last: the browser's permission stays granted,
// so the next screen would register the device again.
import { readFileSync } from "node:fs";
import { isTurnedOff, rememberTurnedOff } from "@/lib/client/alertsTurnedOff";

beforeEach(() => {
  const kept = new Map();
  global.window = { localStorage: { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) } };
});
afterEach(() => { delete global.window; });

it("remembers it for that account type only, until alerts are turned on again", () => {
  rememberTurnedOff("PARENT", true);
  expect(isTurnedOff("PARENT")).toBe(true);
  expect(isTurnedOff("TEACHER")).toBe(false);
  rememberTurnedOff("PARENT", false);
  expect(isTurnedOff("PARENT")).toBe(false);
});

it("is remembered by the parent's own switch too", () => {
  const source = readFileSync("components/parent/ParentPushNotifications.js", "utf8");
  expect(source).toContain('rememberTurnedOff("PARENT", true)');
  expect(source).toContain('rememberTurnedOff("PARENT", false)');
});
