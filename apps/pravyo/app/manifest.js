export default function manifest() {
  return {
    name: "Praavyo",
    short_name: "Praavyo",
    description:
      "School events, results, magazines, certificates, notices, and student writing in one connected platform.",
    // A stable id keeps an already-installed app updating in place rather than
    // being treated as a new app if start_url ever changes.
    id: "/",
    start_url: "/",
    // Everything under the origin is in-app. Without an explicit scope a link
    // outside it opens in a browser window, which breaks the illusion mid-flow.
    scope: "/",
    display: "standalone",
    // Preference order, not a single choice: a browser that cannot do
    // standalone falls back to minimal-ui (a slim, still app-like chrome)
    // instead of dropping all the way to a normal tab.
    display_override: ["standalone", "minimal-ui"],
    lang: "en",
    dir: "ltr",
    categories: ["education"],
    // White splash background so the navy logo mark stays visible (on a navy
    // background the logo nearly vanished, leaving ghosted "traces").
    background_color: "#ffffff",
    theme_color: "#052a5e",
    icons: [
      // Every icon here is SOLID white behind the mark. Android paints black
      // behind a see-through one, on the start screen and on the home screen.
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android crops this one to its own shape (circle, rounded square), so
      // the mark sits further in and is never clipped.
      { src: "/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
