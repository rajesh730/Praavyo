import { headers } from "next/headers";
import { appIconsFor } from "@/lib/shared/appIcons";
import { LAUNCH_BACKGROUND } from "@/components/brand/launchMark";

export default async function manifest() {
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
    // The phone's own start picture is an icon on this colour. The animated
    // opening (components/pwa/LaunchScreen.js) starts on the same navy.
    background_color: LAUNCH_BACKGROUND,
    theme_color: LAUNCH_BACKGROUND,
    icons: appIconsFor((await headers()).get("user-agent") || ""),
  };
}
