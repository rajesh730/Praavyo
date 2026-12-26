/** @jest-environment node */
// The animated opening: only in the installed app, once each start.
import vm from "node:vm";
import { LAUNCH_SCRIPT } from "@/components/pwa/LaunchScreen";

function open({ mode = "standalone", ios = false, calm = false, framed = false, stored = {} } = {}) {
  const attributes = new Set();
  const listeners = new Set();
  const window = {};
  window.top = framed ? {} : window;
  vm.runInNewContext(LAUNCH_SCRIPT, {
    window,
    navigator: { standalone: ios },
    matchMedia: (query) => ({ matches: query.includes("reduced-motion") ? calm : query.includes(`: ${mode})`) }),
    sessionStorage: { getItem: (key) => stored[key] ?? null, setItem: (key, value) => { stored[key] = value; } },
    document: {
      documentElement: { setAttribute: (name) => attributes.add(name), removeAttribute: (name) => attributes.delete(name) },
      addEventListener: (_, listener) => listeners.add(listener),
      removeEventListener: (_, listener) => listeners.delete(listener),
    },
  });
  return { shown: () => attributes.has("data-launch"), end: (animationName) => listeners.forEach((listener) => listener({ animationName })) };
}

describe("opening of the installed app", () => {
  it("plays once per start, on Android and iPhone", () => {
    const stored = {};
    expect(open({ stored }).shown()).toBe(true);
    expect(open({ stored }).shown()).toBe(false);
    expect(open({ mode: "browser", ios: true }).shown()).toBe(true);
  });

  it("stays away from browser tabs, framed pages and reduced motion", () => {
    expect(open({ mode: "browser" }).shown()).toBe(false);
    expect(open({ framed: true }).shown()).toBe(false);
    expect(open({ calm: true }).shown()).toBe(false);
  });

  it("goes away only when the last movement ends", () => {
    const app = open();
    app.end("launch-wing");
    expect(app.shown()).toBe(true);
    app.end("launch-lift");
    expect(app.shown()).toBe(false);
  });
});
