// Before signing in, a page that loads looks like the page that comes.
import { readFileSync } from "node:fs";
import { draw, words } from "../helpers/drawnScreen";

let mockPath = "/";
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("next/navigation", () => ({ usePathname: () => mockPath, useRouter: () => ({ push: jest.fn() }) }));

import PageLoading from "@/components/shared/PageLoading";

const loading = (path) => { mockPath = path; return draw(<PageLoading />); };
const DASHBOARD = "lg:grid-cols-4";
const HEADER = 'id="public-site-header"';

it("keeps the top bar of a public page, and never looks like a dashboard", () => {
  for (const path of ["/", "/schools", "/schools/a1", "/events", "/events/a1", "/trainings", "/winners", "/search", "/student-voices", "/writings/a1", "/magazines/a1", "/students/a1", "/teachers/a1", "/contact", "/privacy", "/verify"]) {
    const html = loading(path);
    expect([path, html.includes(HEADER), html.includes('class="skeleton'), html.includes('role="status"'), html.includes(DASHBOARD)]).toEqual([path, true, true, true, false]);
  }
});

it("shows the real title of a list at once", () => {
  for (const [path, title] of [["/schools", "Schools"], ["/events", "Events"], ["/student-voices", "Student Voices"]]) expect(words(/<h1>.*?<\/h1>/.exec(loading(path))[0])).toBe(title);
});

it("shows one card for signing in and registering", () => {
  for (const path of ["/login", "/register", "/register/school", "/student/login", "/student/register", "/organizer/apply", "/parent/login", "/forgot-password", "/reset-password/abc"]) {
    const html = loading(path);
    expect([path, html.includes("Back to home"), html.includes(DASHBOARD)]).toEqual([path, true, false]);
  }
});

it("leaves the dashboards as they were", () => {
  for (const path of ["/school/dashboard", "/student/dashboard", "/teacher/dashboard", "/admin/dashboard", "/parent", "/organizer/dashboard"]) {
    const html = loading(path);
    expect([path, html.includes(DASHBOARD), html.includes(HEADER)]).toEqual([path, true, false]);
  }
});

it.each(["app/loading.js", "app/(auth)/loading.js", "app/schools/loading.js", "app/events/loading.js", "app/trainings/loading.js"])("%s lets the address decide", (file) => {
  expect(readFileSync(file, "utf8")).toContain("PageLoading");
});
